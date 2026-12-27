export const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

export const url = (p = '') => `${BASE}/${String(p).replace(/^\//, '')}`;

export const SITE = {
  title: 'ദീവാൻ',
  titleLatin: 'Deewan',
  tagline: 'അജ്മൽ ഫൗസാൻ അൽഹികമിയുടെ എഴുത്തുകൾ',
  author: 'അജ്മൽ ഫൗസാൻ അൽഹികമി',
  authorLatin: 'Ajmal Fouzan Alhikami',
  description:
    'അജ്മൽ ഫൗസാൻ അൽഹികമിയുടെ മലയാളം ബ്ലോഗ്: ചരിത്രം, വായന, യാത്ര, ആത്മസംസ്കരണം. 2021 മുതലുള്ള ലേഖനങ്ങൾ.',
  blogger: 'https://deewanbyfouzan.blogspot.com',
  locale: 'ml_IN',
  portfolio: 'https://ajmalfouzanalhikami.github.io/',
};

const ML_MONTHS = [
  'ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മേയ്', 'ജൂൺ',
  'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ',
];

export function mlDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${ML_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function year(iso: string): number {
  return new Date(iso).getFullYear();
}

export function readingTime(words: number): number {
  return Math.max(1, Math.round(words / 150));
}

export function labelSlug(label: string): string {
  // '/' cannot live inside a single URL segment; U+2215 keeps it readable.
  return label.replace(/\//g, '\u2215');
}

export function postHref(slug: string): string {
  return url(`${slug}/`);
}

export function plain(html: string, n = 160): string {
  const t = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).trimEnd().replace(/[,.;:·—-]$/, '') + '…';
}

export const NO_TITLE = 'തലക്കെട്ടില്ലാത്ത കുറിപ്പ്';

export function displayTitle(title: string, dateIso: string): string {
  const t = (title || '').trim();
  if (t) return t;
  return `${NO_TITLE} · ${mlDate(dateIso)}`;
}
