import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

/** Fuseau de référence de toutes les dates saisies et affichées (Cameroun, UTC+1, sans heure d'été). */
export const TIME_ZONE = 'Africa/Douala';

/** Date vue dans le fuseau de Douala (les getters renvoient l'heure locale de Douala). */
export const inDouala = (date: Date | number | string): TZDate => new TZDate(new Date(date), TIME_ZONE);

/** « 25/01/2027 » */
export const formatDate = (date: Date | number | string) => format(inDouala(date), 'dd/MM/yyyy', { locale: fr });

/** « 08:00 » */
export const formatTime = (date: Date | number | string) => format(inDouala(date), 'HH:mm', { locale: fr });

/** « 25/01/2027 à 08:00 » */
export const formatDateTime = (date: Date | number | string) =>
  format(inDouala(date), "dd/MM/yyyy 'à' HH:mm", { locale: fr });

/** « 25 janv. » — puces de calendrier et listes compactes. */
export const formatShortDay = (date: Date | number | string) => format(inDouala(date), 'd MMM', { locale: fr });

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/**
 * Convertit une valeur `<input type="datetime-local">` (« 2027-01-25T08:00 »), interprétée
 * comme heure de Douala, en instant UTC. Renvoie `null` si la saisie est invalide.
 */
export function parseDoualaLocal(value: string): Date | null {
  const m = LOCAL_RE.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new TZDate(y, mo - 1, d, h, mi, TIME_ZONE);
  // Rejette les dates impossibles (31/02…) que Date « corrigerait » silencieusement.
  if (date.getMonth() !== mo - 1 || date.getDate() !== d || date.getHours() !== h) return null;
  return new Date(date.getTime());
}

/** Inverse de `parseDoualaLocal` : valeur prête pour un `<input type="datetime-local">`. */
export const toDoualaLocalInput = (date: Date | number | string) => format(inDouala(date), "yyyy-MM-dd'T'HH:mm");

/** R6 : la fin doit être strictement postérieure au début. */
export const isValidRange = (start: Date, end: Date): boolean => end.getTime() > start.getTime();

/** « 31 janvier 2027 » — encart de campagne (US-044). */
export const formatLongDate = (date: Date | number | string) => format(inDouala(date), 'd MMMM yyyy', { locale: fr });

/** « 31/01 » — bandeau de campagne (US-043). */
export const formatDayMonth = (date: Date | number | string) => format(inDouala(date), 'dd/MM', { locale: fr });
