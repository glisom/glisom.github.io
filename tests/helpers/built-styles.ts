import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CheerioAPI } from 'cheerio';

/**
 * Every rule a built page ships: its linked local stylesheets followed by its
 * inline style elements. Astro inlines small shared chunks (the design tokens
 * among them), so the linked files alone are not the whole cascade.
 */
export async function readPageCss(
  distRoot: string,
  $: CheerioAPI,
): Promise<string> {
  const linked = $('link[rel="stylesheet"]')
    .map((_, node) => $(node).attr('href'))
    .get()
    .filter((href): href is string => Boolean(href?.startsWith('/')));
  const sheets = await Promise.all(
    linked.map((href) => readFile(join(distRoot, href.slice(1)), 'utf8')),
  );
  const inline = $('style')
    .map((_, node) => $(node).text())
    .get();
  return [...sheets, ...inline].join('\n');
}
