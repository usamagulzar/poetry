import { getAllPoems, isD1Configured } from './d1';

export type PublicPoem = {
  id: string;
  slug: string | null;
  title: string;
  type: string;
  stanzaSize?: number;
  date?: string | null;
  lines: string[];
};

/** All poems for the public site: live from D1, or the bundled JSON locally. */
export async function loadPoems(): Promise<PublicPoem[]> {
  if (isD1Configured()) return getAllPoems();
  const { default: jsonData } = await import('../data/poetry.json');
  return jsonData as PublicPoem[];
}

/** The link name for a poem: its Roman Urdu slug, or its id until one is set. */
export const linkOf = (poem: { id: string; slug?: string | null }) => poem.slug || poem.id;

export const tagsOf = (poems: PublicPoem[]) => Array.from(new Set(poems.map((p) => p.type))).filter(Boolean);
