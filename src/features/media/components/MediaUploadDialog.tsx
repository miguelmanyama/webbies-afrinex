'use client';
import { Box, FileVideo, ImageIcon, Shapes, Sparkles, UploadCloud, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AfxUploader } from '@/components/cms/AfxUploader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatBytes } from '@/config/budgets';
import { cn } from '@/core/utils/cn';
import type { MediaType } from '@/generated/prisma/enums';
import { createUpload, finalizeUpload } from '../actions';
import { mediaCopy } from '../copy';
import { libraryKindOf } from '../rules';
import { mediaTypes } from '../schema';
import type { FinalizedMedia } from '../service';
import { VideoUploader } from './VideoUploader';

const icons: Record<MediaType, LucideIcon> = { IMAGE: ImageIcon, VIDEO: FileVideo, ICON: Shapes, ANIMATION: Sparkles, MODEL3D: Box };

/** Message affiché après un import ; pour une image, le gain d'optimisation (US-121 CA3 : « 3,1 → 0,4 Mo »). */
export function uploadedMessage(media: FinalizedMedia): string {
  const o = media.optimization;
  return o ? mediaCopy.optimized(formatBytes(o.beforeBytes), formatBytes(o.afterBytes), o.savedPercent) : mediaCopy.uploaded(media.name);
}

/** US-120 : « Importer » — choix du type puis envoi (glisser-déposer ou parcourir). */
export function MediaUploadDialog() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<MediaType>('IMAGE');
  const [last, setLast] = useState<string | null>(null);

  function done(media: FinalizedMedia) {
    const message = uploadedMessage(media);
    setLast(message);
    toast.success(message);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setLast(null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <UploadCloud aria-hidden /> {mediaCopy.import}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mediaCopy.importTitle}</DialogTitle>
          <DialogDescription>{mediaCopy.importIntro}</DialogDescription>
        </DialogHeader>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{mediaCopy.chooseType}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {mediaTypes.map((t) => {
              const Icon = icons[t];
              return (
                <label
                  key={t}
                  className={cn(
                    'flex cursor-pointer flex-col items-center gap-1.5 rounded-md border p-3 text-center text-xs transition-colors has-focus-visible:outline-2 has-focus-visible:outline-focus',
                    type === t ? 'border-primary bg-primary/5 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong',
                  )}
                >
                  <input
                    type="radio"
                    name="media-type"
                    value={t}
                    className="sr-only"
                    checked={type === t}
                    onChange={() => {
                      setType(t);
                      setLast(null);
                    }}
                  />
                  <Icon className="size-5" aria-hidden />
                  {mediaCopy.typeLabels[t]}
                </label>
              );
            })}
          </div>
        </fieldset>

        <p className="text-xs text-muted-foreground">{mediaCopy.typeHints[type]}</p>

        {type === 'VIDEO' ? (
          <VideoUploader key="video" onUploaded={done} />
        ) : (
          <AfxUploader
            key={type}
            kind={libraryKindOf[type]}
            requestUpload={createUpload}
            finalize={finalizeUpload}
            onUploaded={done}
            badTypeMessage={type === 'MODEL3D' ? mediaCopy.model3dOnly : undefined}
          />
        )}

        {last && (
          <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
            {last}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
