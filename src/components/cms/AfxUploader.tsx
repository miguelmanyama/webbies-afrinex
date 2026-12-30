'use client';
import { CheckCircle2, UploadCloud } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { formatBytes, uploadLimits, type UploadKind } from '@/config/budgets';
import type { ActionResult } from '@/core/action-result';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

/** Demande d'URL présignée (une pour le fichier, une pour le poster d'une vidéo). */
/** `mobile` : version 540p d'une vidéo (US-122), demandée avec `kind: 'VIDEO_DESKTOP'`. */
export type UploadRequest = { kind: UploadKind; role: 'file' | 'poster' | 'mobile'; name: string; type: string; size: number };
export type UploadTicket = { uploadId: string; url: string };
/** Métadonnées mesurées dans le navigateur ; le serveur les revérifie (inspect.ts). */
export type FinalizeInput = {
  kind: UploadKind;
  uploadId: string;
  name: string;
  posterUploadId?: string;
  /** Vidéo : fichier mobile 540p déposé à part (US-122 CA1). */
  mobileUploadId?: string;
  durationMs?: number;
  width?: number;
  height?: number;
};

type Props<TResult> = {
  /** Type d'upload ; plusieurs = le premier qui accepte le fichier (ex. aperçu de secours image ou vidéo, US-112). */
  kind: UploadKind | UploadKind[];
  requestUpload: (req: UploadRequest) => Promise<ActionResult<UploadTicket>>;
  finalize: (input: FinalizeInput) => Promise<ActionResult<TResult>>;
  onUploaded?: (result: TResult) => void;
  label?: string;
  hint?: string;
  /** Message affiché pour un format refusé (ex. « Format 3D non pris en charge… », US-126 CA1). */
  badTypeMessage?: string;
  disabled?: boolean;
  className?: string;
};

/** Type d'upload correspondant au fichier, parmi ceux acceptés par le champ. */
export function pickKind(file: { name: string; type: string }, kinds: UploadKind[]): { kind: UploadKind; mime: string } | null {
  for (const kind of kinds) {
    const mime = resolveMime(file, kind);
    if (mime) return { kind, mime };
  }
  return null;
}

type Phase = { step: 'idle' } | { step: 'uploading'; pct: number } | { step: 'processing' } | { step: 'done' } | { step: 'error'; message: string };

/** Extensions acceptées en plus des MIME (les navigateurs donnent souvent un type vide pour .glb / .lottie). */
const EXTENSIONS: Partial<Record<UploadKind, Record<string, string>>> = {
  MODEL3D: { glb: 'model/gltf-binary' },
  ANIMATION: { lottie: 'application/zip', json: 'application/json' },
  ICON: { svg: 'image/svg+xml' },
};

export function resolveMime(file: { name: string; type: string }, kind: UploadKind): string | null {
  const mimes = uploadLimits[kind].mimes as readonly string[];
  if (file.type && mimes.includes(file.type)) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const byExt = EXTENSIONS[kind]?.[ext];
  return byExt && mimes.includes(byExt) ? byExt : null;
}

/** PUT direct vers S3 avec progression (fetch ne remonte pas la progression d'envoi). */
export function putWithProgress(url: string, body: Blob, contentType: string, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(body);
  });
}

/** Durée, dimensions et image poster d'une vidéo, extraites dans le navigateur (US-122). */
export async function probeVideo(file: File): Promise<{ durationMs: number; width: number; height: number; poster: Blob | null }> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('video'));
    });
    const durationMs = Math.round(video.duration * 1000);
    video.currentTime = Math.min(1, video.duration / 2);
    await new Promise<void>((resolve) => (video.onseeked = () => resolve()));
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const poster = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    return { durationMs, width: video.videoWidth, height: video.videoHeight, poster };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Upload présigné S3 : le fichier part directement du navigateur vers le bucket (jamais par le serveur),
 * avec progression ; pour une vidéo, le poster est extrait ici puis envoyé à part. Le serveur
 * (`finalize`) inspecte, convertit et range le média ; les actions sont fournies par la médiathèque.
 */
export function AfxUploader<TResult>({
  kind: kindProp,
  requestUpload,
  finalize,
  onUploaded,
  label,
  hint,
  badTypeMessage,
  disabled,
  className,
}: Props<TResult>) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ step: 'idle' });
  const [over, setOver] = useState(false);
  const kinds = Array.isArray(kindProp) ? kindProp : [kindProp];
  const busy = phase.step === 'uploading' || phase.step === 'processing';
  const accept = kinds.flatMap((k) => [...uploadLimits[k].mimes, ...Object.keys(EXTENSIONS[k] ?? {}).map((e) => `.${e}`)]).join(',');
  const maxBytes = Math.max(...kinds.map((k) => uploadLimits[k].maxBytes));

  async function handle(file: File) {
    const picked = pickKind(file, kinds);
    if (!picked) return setPhase({ step: 'error', message: badTypeMessage ?? cmsCopy.badType });
    const { kind, mime } = picked;
    const limits = uploadLimits[kind];
    if (file.size > limits.maxBytes) return setPhase({ step: 'error', message: cmsCopy.tooLarge(formatBytes(limits.maxBytes)) });

    try {
      setPhase({ step: 'uploading', pct: 0 });
      const extra: Partial<FinalizeInput> = {};

      if (mime.startsWith('video/')) {
        const probe = await probeVideo(file);
        const maxMs = 'maxDurationMs' in limits ? limits.maxDurationMs : undefined;
        if (maxMs && probe.durationMs > maxMs) {
          return setPhase({ step: 'error', message: `Vidéo trop longue (maximum ${Math.round(maxMs / 1000)} s)` });
        }
        Object.assign(extra, { durationMs: probe.durationMs, width: probe.width, height: probe.height });
        if (probe.poster) {
          const ticket = await requestUpload({ kind, role: 'poster', name: 'poster.webp', type: 'image/webp', size: probe.poster.size });
          if (!ticket.ok) return setPhase({ step: 'error', message: ticket.error.message });
          await putWithProgress(ticket.data.url, probe.poster, 'image/webp', () => undefined);
          extra.posterUploadId = ticket.data.uploadId;
        }
      }

      const ticket = await requestUpload({ kind, role: 'file', name: file.name, type: mime, size: file.size });
      if (!ticket.ok) return setPhase({ step: 'error', message: ticket.error.message });
      await putWithProgress(ticket.data.url, file, mime, (pct) => setPhase({ step: 'uploading', pct }));

      setPhase({ step: 'processing' });
      const result = await finalize({ kind, uploadId: ticket.data.uploadId, name: file.name, ...extra });
      if (!result.ok) return setPhase({ step: 'error', message: result.error.message });
      setPhase({ step: 'done' });
      onUploaded?.(result.data);
    } catch {
      setPhase({ step: 'error', message: cmsCopy.uploadFailed });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file && !busy && !disabled) void handle(file);
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong px-6 py-8 text-center transition-colors',
          over && 'border-primary bg-primary/5',
          disabled && 'opacity-50',
        )}
      >
        {phase.step === 'done' ? (
          <CheckCircle2 className="size-6 text-success" aria-hidden />
        ) : (
          <UploadCloud className="size-6 text-muted-foreground" aria-hidden />
        )}
        <p className="text-sm text-muted-foreground">
          {label ?? cmsCopy.dropHere}{' '}
          <label htmlFor={id} className="cursor-pointer text-accent-text underline underline-offset-4">
            {cmsCopy.browse}
          </label>
        </p>
        <p className="text-xs text-subtle-foreground">{hint ?? `Maximum ${formatBytes(maxBytes)}`}</p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          disabled={disabled || busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handle(file);
          }}
        />
      </div>

      <div aria-live="polite" className="min-h-5 text-xs">
        {phase.step === 'uploading' && (
          <div className="flex items-center gap-3">
            <div
              className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3"
              role="progressbar"
              aria-valuenow={phase.pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full bg-primary transition-[width]" style={{ width: `${phase.pct}%` }} />
            </div>
            <span className="text-muted-foreground">{cmsCopy.uploading(phase.pct)}</span>
          </div>
        )}
        {phase.step === 'processing' && <span className="text-muted-foreground">{cmsCopy.processing}</span>}
        {phase.step === 'done' && <span className="text-success">{cmsCopy.uploadDone}</span>}
        {phase.step === 'error' && (
          <span role="alert" className="text-destructive">
            {phase.message}
          </span>
        )}
      </div>
    </div>
  );
}
