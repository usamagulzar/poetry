// Turns a first line written in Roman Urdu into a clean link,
// e.g. "Jo tum se bichhre to yaad-e-maazi" → "jo-tum-se-bichhre-to-yaad-e-maazi".

const RESERVED = new Set(['admin', 'api', '_next', 'favicon.ico', 'fonts']);
const MAX_LENGTH = 70;

export function slugify(text: string): string {
  let slug = text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents (ā → a)
    .toLowerCase()
    .replace(/['’`]/g, '') // "ka'aba" → "kaaba"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length > MAX_LENGTH) {
    slug = slug.slice(0, MAX_LENGTH);
    const cut = slug.lastIndexOf('-');
    if (cut > 20) slug = slug.slice(0, cut);
  }
  return RESERVED.has(slug) ? `${slug}-1` : slug;
}

/** Back from a slug to editable words, for pre-filling the admin form. */
export const slugToWords = (slug: string | null | undefined) => (slug ? slug.replace(/-/g, ' ') : '');
