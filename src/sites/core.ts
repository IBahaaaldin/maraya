/** Types and rules shared by every site. */
export type Lang = 'en' | 'ar';
export type Dir = 'ltr' | 'rtl';
export interface Condition {
  lang: Lang;
  dir: Dir;
}
export type Text = Record<Lang, string>;
export type SiteId = 'shop' | 'clinic' | 'gov' | 'bank';

export const CONDITIONS: readonly Condition[] = [
  { lang: 'en', dir: 'ltr' },
  { lang: 'en', dir: 'rtl' },
  { lang: 'ar', dir: 'ltr' },
  { lang: 'ar', dir: 'rtl' },
];

export const conditionId = (c: Condition) => `${c.lang}-${c.dir}`;

/** The size of the window every agent sees. */
export const VIEWPORT = { width: 1280, height: 800 } as const;

/** The date inside every site, so that runs never depend on the real one. */
export const TODAY = '2026-11-01';

export interface Action {
  type: string;
}

export interface SiteLogic<S, A extends Action> {
  id: SiteId;
  initial(): S;
  reduce(state: S, action: A): S;
}

/** State every site has: which dropdown is open. Kept here so that a replay shows it too. */
export interface Shell<S> {
  data: S;
  open: string | null;
}

export type ShellAction<A> = A | { type: 'ui/open'; id: string | null };

/**
 * All changes to a site go through here. The page is drawn from the state alone, so a list of
 * actions is enough to rebuild any moment of a run.
 */
export function step<S, A extends Action>(
  site: SiteLogic<S, A>,
  shell: Shell<S>,
  action: ShellAction<A>,
): Shell<S> {
  if (action.type === 'ui/open') {
    return { ...shell, open: (action as { id: string | null }).id };
  }
  return { data: site.reduce(shell.data, action as A), open: null };
}

export function start<S, A extends Action>(site: SiteLogic<S, A>): Shell<S> {
  return { data: site.initial(), open: null };
}

export function money(amount: number, lang: Lang): string {
  const n = amount.toLocaleString('en-US');
  return lang === 'en' ? `AED ${n}` : `${n} درهم`;
}

const MONTHS: Record<Lang, string[]> = {
  en: 'January February March April May June July August September October November December'.split(
    ' ',
  ),
  ar: 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' '),
};

export const WEEKDAYS: Record<Lang, string[]> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  ar: ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'],
};

/** `month` is written 2026-11. */
export function monthName(month: string, lang: Lang): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${MONTHS[lang][m - 1]} ${y}`;
}

/** `date` is written 2026-11-18. */
export function dateName(date: string, lang: Lang): string {
  return `${Number(date.slice(8))} ${monthName(date.slice(0, 7), lang)}`;
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The days of a month in rows of seven that start on Monday. Empty cells are null. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** Monday is 0, Sunday is 6. */
export function weekday(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Turns Arabic-Indic digits into 0-9, so that either kind can be typed anywhere. */
export const westernDigits = (text: string) =>
  text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** Reads a typed amount. Accepts commas. */
export function toNumber(text: string): number {
  const clean = westernDigits(text).replace(/[,٬\s]/g, '');
  return /^\d+$/.test(clean) ? Number(clean) : Number.NaN;
}
