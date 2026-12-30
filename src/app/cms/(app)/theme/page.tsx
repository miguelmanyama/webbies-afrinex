import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { ThemeEditor } from '@/features/theme/components/ThemeEditor';
import { themeCopy } from '@/features/theme/copy';
import { defaultLogoUrls, getThemeEditor } from '@/features/theme/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Thème' };

/** Page CMS #12 — Éditeur de thème (US-190 → US-196). */
export default async function ThemePage() {
  await assertCanOrRedirect('theme');
  const data = await getThemeEditor();
  return (
    <div className="flex flex-col">
      <AfxPageHeader
        eyebrow="Design"
        title={themeCopy.title}
        description={data.draft ? themeCopy.draftOf(data.activeName) : themeCopy.description}
      />
      <ThemeEditor key={data.draft?.updatedAt ?? 'live'} data={data} defaults={defaultLogoUrls} />
    </div>
  );
}
