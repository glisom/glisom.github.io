type Child = Node | string | null | undefined | false;

/** Tiny element builder so cartridges can lay out a screen without a framework. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined) continue;
    if (name === 'class') element.className = value;
    else if (name === 'html') element.innerHTML = value;
    else element.setAttribute(name, value);
  }
  for (const child of children) if (child) element.append(child);
  return element;
}

/** Links that leave the site open in a new tab so the game is still there on return. */
export function linkAttributes(href: string): Record<string, string> {
  const external = /^https?:\/\//.test(href);
  return external ? { href, target: '_blank', rel: 'noopener' } : { href };
}

const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

/** "2026-09-01" becomes "SEP 01"; the year is shown as a group heading instead. */
export function shortDate(iso: string): string {
  const [, month = '01', day = '01'] = iso.split('-');
  return `${MONTHS[Number(month) - 1]} ${day}`;
}
