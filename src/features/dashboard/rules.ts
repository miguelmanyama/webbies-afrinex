import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { inDouala } from '@/core/utils/dates';

/** Règles pures du tableau de bord (testées). */

const WEEK_MS = 7 * 86_400_000;

/**
 * Demandes par semaine glissante (US-070 CA1) : `weeks` cases, la plus ancienne d'abord,
 * la dernière couvrant les 7 jours précédant `now`.
 */
export function weeklyBuckets(dates: Date[], now: Date, weeks: number): number[] {
  const buckets = new Array<number>(weeks).fill(0);
  for (const d of dates) {
    const age = now.getTime() - d.getTime();
    if (age < 0) continue;
    const index = weeks - 1 - Math.floor(age / WEEK_MS);
    if (index >= 0) buckets[index] += 1;
  }
  return buckets;
}

/** Hauteur relative de chaque barre de l'histogramme (0 → 100 %), avec un minimum visible pour les semaines non nulles. */
export function barHeights(values: number[]): number[] {
  const max = Math.max(0, ...values);
  if (max === 0) return values.map(() => 0);
  return values.map((v) => (v === 0 ? 0 : Math.max(8, Math.round((v / max) * 100))));
}

/** « Jeudi 14 janvier 2027 » (heure de Douala). */
export function longDay(now: Date): string {
  const label = format(inDouala(now), 'EEEE d MMMM yyyy', { locale: fr });
  return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1);
}
