'use client';
import { AfxField } from '@/components/cms/AfxField';
import { AfxMediaPicker, type MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { AfxUploader } from '@/components/cms/AfxUploader';
import { cmsCopy } from '@/components/cms/copy';
import { formatBytes, type UploadKind } from '@/config/budgets';
import type { MediaType } from '@/generated/prisma/enums';
import { createUpload, finalizeUpload, searchMedia } from '../actions';
import { mediaCopy } from '../copy';
import type { FinalizedMedia } from '../service';

type Props = {
  id: string;
  label: string;
  value: string | null;
  selected: MediaPickerItem | null;
  onChange: (item: MediaPickerItem | null) => void;
  /** Types acceptés par le champ (US-127 CA1 : sélecteur filtré sur le type attendu). */
  types: MediaType[];
  /** Import direct depuis le champ (US-082 CA2) ; absent = sélection seule (ex. vidéo, qui demande deux fichiers). */
  uploadKind?: UploadKind | UploadKind[];
  uploadHint?: string;
  required?: boolean;
  clearable?: boolean;
  error?: string;
  hint?: string;
  disabled?: boolean;
};

const toItem = (m: FinalizedMedia): MediaPickerItem => ({ id: m.id, type: m.type, name: m.name, alt: m.alt, thumbUrl: m.thumbUrl, usageCount: 0 });

/**
 * Champ média des formulaires CMS : vignette, nom, poids et nombre de blocs utilisateurs (US-082 CA1),
 * « Remplacer » ouvre la médiathèque filtrée, avec import d'un nouveau fichier (US-082 CA2, US-127).
 */
export function MediaField({ id, label, value, selected, onChange, types, uploadKind, uploadHint, required, clearable, error, hint, disabled }: Props) {
  return (
    <AfxField id={id} label={label} error={error} hint={hint} required={required}>
      <AfxMediaPicker
        id={id}
        value={value}
        selected={selected}
        onChange={onChange}
        fetchMedia={searchMedia}
        types={types}
        clearable={clearable ?? !required}
        disabled={disabled}
        details={
          selected && selected.bytes !== undefined ? (
            <span className="font-mono text-[11px] text-muted-foreground">{cmsCopy.mediaInfo(formatBytes(selected.bytes), selected.usageCount ?? 0)}</span>
          ) : null
        }
        renderUpload={
          uploadKind
            ? (select) => (
                <AfxUploader
                  kind={uploadKind}
                  requestUpload={createUpload}
                  finalize={finalizeUpload}
                  hint={uploadHint}
                  badTypeMessage={types.includes('MODEL3D') ? mediaCopy.model3dOnly : undefined}
                  onUploaded={(m: FinalizedMedia) => select(toItem(m))}
                />
              )
            : undefined
        }
      />
    </AfxField>
  );
}
