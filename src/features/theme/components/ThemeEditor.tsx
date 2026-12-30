'use client';
import { CalendarClock, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxPublishBar } from '@/components/cms/AfxPublishBar';
import { AfxSchedulePicker, type ScheduleState } from '@/components/cms/AfxSchedulePicker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiRoutes } from '@/config/routes';
import type { LogoSlot } from '@/config/theme/default-theme';
import { formatDateTime } from '@/core/utils/dates';
import { publishOne, scheduleSelection } from '@/features/preview/actions';
import { reportPublish } from '@/features/preview/feedback';
import { discardThemeDraft, saveThemeDraft, unscheduleTheme } from '../actions';
import { themeCopy as t } from '../copy';
import type { ThemeEditorData } from '../queries';
import { failingCount } from '../rules';
import { useThemeStore } from '../store';
import { ContrastPanel } from './ContrastPanel';
import { IconSet } from './IconSet';
import { LogoSet } from './LogoSet';
import { PaletteEditor } from './PaletteEditor';
import { ThemePreview } from './ThemePreview';
import { TypographyPanel } from './TypographyPanel';

type Props = { data: ThemeEditorData; defaults: Record<LogoSlot, string | null> };

/**
 * Éditeur de thème (page CMS #12, wireframe 05) : réglages à gauche, contrastes, aperçu en direct à droite.
 * Publier et programmer sont désactivés tant qu'un contraste échoue (US-196 CA3) ou que le brouillon
 * n'est pas enregistré ; le serveur revérifie (R7).
 */
export function ThemeEditor({ data, defaults }: Props) {
  const init = useThemeStore((s) => s.init);
  const values = useThemeStore((s) => s.values);
  const dirty = useThemeStore((s) => s.dirty);
  const markSaved = useThemeStore((s) => s.markSaved);
  const [savedAt, setSavedAt] = useState<Date | null>(data.draft ? new Date(data.draft.updatedAt) : null);
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleState>({ start: null, end: null, valid: false, error: null });

  useEffect(() => init(data.values, data.media, data.icons), [data, init]);

  const failures = useMemo(() => failingCount(values.palette), [values.palette]);
  const draftId = data.draft?.id ?? null;
  const blocked = failures > 0 ? t.contrastBlocking : dirty || !draftId ? t.saveFirst : null;

  const save = () =>
    startSave(async () => {
      const result = await saveThemeDraft(values);
      if (!result.ok) return void toast.error(result.error.message);
      markSaved();
      setSavedAt(new Date());
      toast.success(t.saved);
      if (result.data.contrastFailures) toast.warning(t.contrastBlocking);
    });

  const publish = () =>
    draftId &&
    startPublish(async () => {
      reportPublish(await publishOne({ type: 'Theme', id: draftId }));
    });

  const scheduleNow = () =>
    draftId &&
    schedule.start &&
    startPublish(async () => {
      const result = await scheduleSelection({ targets: [{ type: 'Theme', id: draftId }], publishAt: schedule.start!.toISOString() });
      if (!result.ok) return void toast.error(result.error.message);
      toast.success(t.scheduledFor(result.data.label));
      setScheduleOpen(false);
    });

  return (
    <div className="flex flex-col">
      <div className="grid gap-6 xl:grid-cols-[minmax(340px,420px)_1fr]">
        <div className="flex flex-col gap-6">
          <Tabs defaultValue="palette">
            <TabsList className="w-full">
              {(Object.keys(t.tabs) as Array<keyof typeof t.tabs>).map((k) => (
                <TabsTrigger key={k} value={k}>
                  {t.tabs[k]}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="palette" className="pt-4">
              <PaletteEditor />
            </TabsContent>
            <TabsContent value="type" className="pt-4">
              <TypographyPanel />
            </TabsContent>
            <TabsContent value="logos" className="pt-4">
              <LogoSet defaults={defaults} />
            </TabsContent>
            <TabsContent value="icons" className="pt-4">
              <IconSet />
            </TabsContent>
          </Tabs>
          <ContrastPanel />
          {data.draft?.status === 'SCHEDULED' && data.draft.publishAt && (
            <p className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground">
              <CalendarClock className="size-4 text-accent-text" aria-hidden />
              {t.scheduledFor(formatDateTime(data.draft.publishAt))}
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="ml-auto"
                onClick={() => startPublish(async () => void (await unscheduleTheme({ id: data.draft!.id })))}
              >
                {t.discard}
              </Button>
            </p>
          )}
        </div>
        <ThemePreview />
      </div>

      <AfxPublishBar
        className="mt-6"
        status={data.draft ? (data.draft.status === 'SCHEDULED' ? 'SCHEDULED' : 'DRAFT') : 'PUBLISHED'}
        savedAt={savedAt}
        saving={saving}
        dirty={dirty}
        onSave={save}
        previewHref={apiRoutes.previewEnable}
        onPublish={publish}
        publishing={publishing}
        publishDisabledReason={blocked}
        extra={
          <>
            <Button type="button" variant="outline" size="sm" disabled={Boolean(blocked) || publishing} onClick={() => setScheduleOpen(true)}>
              <CalendarClock aria-hidden />
              {t.schedule}
            </Button>
            {draftId && (
              <AfxConfirmDialog
                title={t.discard}
                description={t.discardConfirm}
                tone="destructive"
                confirmLabel={t.discard}
                onConfirm={async () => {
                  const r = await discardThemeDraft({ id: draftId });
                  if (r.ok) toast.success(t.discarded);
                  else toast.error(r.error.message);
                  return r.ok;
                }}
                trigger={
                  <Button type="button" variant="ghost" size="sm">
                    <Trash2 aria-hidden />
                    {t.discard}
                  </Button>
                }
              />
            )}
          </>
        }
      />

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.scheduleTitle}</DialogTitle>
            <DialogDescription>{t.scheduleIntro}</DialogDescription>
          </DialogHeader>
          <AfxSchedulePicker value={{ start: null, end: null }} onChange={setSchedule} startLabel={t.scheduleAt} requireStart />
          <DialogFooter>
            <Button type="button" onClick={scheduleNow} disabled={!schedule.valid || !schedule.start || publishing || Boolean(blocked)}>
              {t.schedule}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
