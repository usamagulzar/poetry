// Shared types used by both server-side D1 layer and client-side admin UI

export interface Poem {
  id: string;
  /** Link name made from the first line in Roman Urdu, e.g. "jo-tum-se-bichhre". */
  slug: string | null;
  title: string;
  type: 'GHAZAL' | 'NAZM' | 'QITA';
  stanzaSize: number;
  sort_order: number;
  date: string | null;
  lines: string[];
}

export type PoemType = 'GHAZAL' | 'NAZM' | 'QITA';

export const POEM_TYPES: PoemType[] = ['GHAZAL', 'NAZM', 'QITA'];

export const URDU_TYPE_LABELS: Record<PoemType, string> = {
  GHAZAL: 'غزل',
  NAZM: 'نظم',
  QITA: 'قطعہ',
};
