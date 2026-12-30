'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { PendingChange } from '../pending';
import { PendingChanges } from './PendingChanges';
import { PreviewFrame } from './PreviewFrame';

/** Aperçu du site + panneau des modifications en attente (wireframe 03, écran 9). */
export function PreviewWorkspace({ changes }: { changes: PendingChange[] }) {
  const router = useRouter();
  const [version, setVersion] = useState(0);
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <PreviewFrame version={version} />
      <PendingChanges
        changes={changes}
        onChanged={() => {
          setVersion((v) => v + 1);
          router.refresh();
        }}
      />
    </div>
  );
}
