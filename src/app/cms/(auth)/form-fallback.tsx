/** Squelette affiché pendant la lecture des paramètres d'URL (Cache Components). */
export function FormFallback() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label="Chargement">
      <div className="h-10 w-2/3 rounded-md bg-surface-2" />
      <div className="h-4 w-full rounded bg-surface-2" />
      <div className="mt-4 h-[46px] rounded-md bg-surface-2" />
      <div className="h-[46px] rounded-md bg-surface-2" />
      <div className="h-11 rounded-full bg-surface-2" />
    </div>
  );
}
