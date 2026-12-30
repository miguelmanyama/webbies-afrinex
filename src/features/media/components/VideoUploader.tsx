'use client';
import { FileVideo, UploadCloud } from 'lucide-react';
import { useId, useState } from 'react';
import { probeVideo, putWithProgress, resolveMime } from '@/components/cms/AfxUploader';
import { cmsCopy } from '@/components/cms/copy';
import { Button } from '@/components/ui/button';
import { formatBytes, uploadLimits } from '@/config/budgets';
import { createUpload, finalizeUpload } from '../actions';
import { mediaCopy } from '../copy';
import type { FinalizedMedia } from '../service';

type Picked = { file: File; mime: string; durationMs: number; width: number; height: number; poster: Blob | null };
type Phase = { step: 'idle' } | { step: 'uploading'; pct: number } | { step: 'processing' } | { step: 'error'; message: string };

/** Hauteur maximale tolérée pour la version « 540p » (marge pour les formats non 16:9). */
const MOBILE_MAX_HEIGHT = 576;

/**
 * US-122 : une vidéo = deux fichiers (desktop ≤ 8 Mo, mobile 540p ≤ 4 Mo, 30 s max). Durée,
 * dimensions et poster (première seconde) sont lus dans le navigateur ; le serveur revérifie
 * format, codec, poids et durée de chaque fichier.
 */
export function VideoUploader({ onUploaded }: { onUploaded: (media: FinalizedMedia) => void }) {
  const id = useId();
  const [desktop, setDesktop] = useState<Picked | null>(null);
  const [mobile, setMobile] = useState<Picked | null>(null);
  const [errors, setErrors] = useState<{ desktop?: string; mobile?: string }>({});
  const [phase, setPhase] = useState<Phase>({ step: 'idle' });
  const busy = phase.step === 'uploading' || phase.step === 'processing';

  async function pick(which: 'desktop' | 'mobile', file: File | undefined) {
    if (!file) return;
    const kind = which === 'desktop' ? 'VIDEO_DESKTOP' : 'VIDEO_MOBILE';
    const limits = uploadLimits[kind];
    const set = which === 'desktop' ? setDesktop : setMobile;
    const fail = (message: string) => {
      set(null);
      setErrors((e) => ({ ...e, [which]: message }));
    };
    const mime = resolveMime(file, kind);
    if (!mime) return fail(cmsCopy.badType);
    if (file.size > limits.maxBytes) return fail(cmsCopy.tooLarge(formatBytes(limits.maxBytes)));
    try {
      const probe = await probeVideo(file);
      if (probe.durationMs > limits.maxDurationMs) return fail(mediaCopy.videoTooLong(limits.maxDurationMs / 1000));
      if (which === 'mobile' && probe.height > MOBILE_MAX_HEIGHT) return fail(mediaCopy.mobileTooTall);
      setErrors((e) => ({ ...e, [which]: undefined }));
      set({ file, mime, ...probe });
    } catch {
      fail(mediaCopy.videoUnreadable);
    }
  }

  async function upload() {
    if (!desktop || !mobile) return;
    const total = desktop.file.size + mobile.file.size + (desktop.poster?.size ?? 0);
    let done = 0;
    const progress = (size: number) => (pct: number) => setPhase({ step: 'uploading', pct: Math.min(100, Math.round(((done + (size * pct) / 100) / total) * 100)) });

    try {
      setPhase({ step: 'uploading', pct: 0 });
      const send = async (role: 'file' | 'mobile' | 'poster', body: Blob, type: string, name: string) => {
        const ticket = await createUpload({ kind: 'VIDEO_DESKTOP', role, name, type, size: body.size });
        if (!ticket.ok) throw new Error(ticket.error.message);
        await putWithProgress(ticket.data.url, body, type, progress(body.size));
        done += body.size;
        return ticket.data.uploadId;
      };
      const posterUploadId = desktop.poster ? await send('poster', desktop.poster, 'image/webp', 'poster.webp') : undefined;
      const mobileUploadId = await send('mobile', mobile.file, mobile.mime, mobile.file.name);
      const uploadId = await send('file', desktop.file, desktop.mime, desktop.file.name);

      setPhase({ step: 'processing' });
      const result = await finalizeUpload({
        kind: 'VIDEO_DESKTOP',
        uploadId,
        mobileUploadId,
        posterUploadId,
        name: desktop.file.name,
        durationMs: desktop.durationMs,
        width: desktop.width,
        height: desktop.height,
      });
      if (!result.ok) return setPhase({ step: 'error', message: result.error.message });
      setPhase({ step: 'idle' });
      setDesktop(null);
      setMobile(null);
      onUploaded(result.data);
    } catch (error) {
      setPhase({ step: 'error', message: error instanceof Error && error.message !== 'network' && !error.message.startsWith('HTTP') ? error.message : cmsCopy.uploadFailed });
    }
  }

  const slot = (which: 'desktop' | 'mobile', label: string, value: Picked | null) => (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-border-strong p-4">
      <p className="text-sm font-semibold text-foreground">{label}</p>
      <p className="text-xs text-subtle-foreground">
        {which === 'desktop' ? `MP4 H.264 ou WebM · ${formatBytes(uploadLimits.VIDEO_DESKTOP.maxBytes)} · 30 s` : `540p · ${formatBytes(uploadLimits.VIDEO_MOBILE.maxBytes)} · 30 s`}
      </p>
      {value ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileVideo className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{value.file.name}</span>
          <span className="font-mono text-xs whitespace-nowrap">
            {formatBytes(value.file.size)} · {Math.round(value.durationMs / 1000)} s · {value.width}×{value.height}
          </span>
        </p>
      ) : null}
      <label htmlFor={`${id}-${which}`} className="w-fit cursor-pointer text-sm text-accent-text underline underline-offset-4">
        {mediaCopy.chooseFile}
      </label>
      <input
        id={`${id}-${which}`}
        type="file"
        accept="video/mp4,video/webm"
        className="sr-only"
        disabled={busy}
        aria-describedby={errors[which] ? `${id}-${which}-error` : undefined}
        onChange={(e) => void pick(which, e.target.files?.[0])}
      />
      {errors[which] && (
        <p id={`${id}-${which}-error`} role="alert" className="text-xs text-destructive">
          {errors[which]}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {slot('desktop', mediaCopy.desktopFile, desktop)}
        {slot('mobile', mediaCopy.mobileFile, mobile)}
      </div>
      <div aria-live="polite" className="min-h-5 text-xs">
        {phase.step === 'uploading' && (
          <div className="flex items-center gap-3">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={phase.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-primary transition-[width]" style={{ width: `${phase.pct}%` }} />
            </div>
            <span className="text-muted-foreground">{cmsCopy.uploading(phase.pct)}</span>
          </div>
        )}
        {phase.step === 'processing' && <span className="text-muted-foreground">{cmsCopy.processing}</span>}
        {phase.step === 'error' && (
          <span role="alert" className="text-destructive">
            {phase.message}
          </span>
        )}
      </div>
      <Button type="button" size="sm" className="self-end" disabled={!desktop || !mobile || busy} onClick={() => void upload()}>
        <UploadCloud aria-hidden />
        {mediaCopy.startUpload}
      </Button>
    </div>
  );
}
