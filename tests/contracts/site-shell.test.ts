import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { load, type CheerioAPI } from 'cheerio';
import postcss, { type Root } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';
import { ABOUT_LINK, NAVIGATION } from '../../src/data/navigation';
import { resolveLocalImage } from '../../src/lib/media';
import { readPageCss } from '../helpers/built-styles';

const execFileAsync = promisify(execFile);
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

// One page from each reading layout: article, detail and utility.
const READING_PAGES = [
  { output: '2026/09/01/vampire.html', current: 'Blog' },
  { output: 'listwithme/index.html', current: 'Apps' },
  { output: 'listwithme/support/index.html', current: undefined },
] as const;

const pages = new Map<string, { html: string; $: CheerioAPI }>();
let builtStyles: Root;

function page(output: string) {
  const loaded = pages.get(output);
  if (!loaded) throw new Error(`Reading page was not loaded: ${output}`);
  return loaded;
}

/** A selector's declarations outside any media query: the day's look. */
function declarationsFor(selector: string): Record<string, string> {
  const declarations: Record<string, string> = {};
  builtStyles.walkRules((rule) => {
    if (rule.parent?.type !== 'root') return;
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls((declaration) => {
      declarations[declaration.prop] = declaration.value;
    });
  });
  return declarations;
}

beforeAll(async () => {
  await execFileAsync('npm', ['run', 'build'], {
    cwd: repositoryRoot,
  });
  for (const { output } of READING_PAGES) {
    const html = await readFile(join(repositoryRoot, 'dist', output), 'utf8');
    pages.set(output, { html, $: load(html) });
  }
  builtStyles = postcss.parse(
    await readPageCss(
      join(repositoryRoot, 'dist'),
      page('listwithme/support/index.html').$,
    ),
  );
}, 60_000);

describe('built reading-page shell', () => {
  it('renders the shared accessible document on every reading layout', () => {
    for (const { output } of READING_PAGES) {
      const { html, $ } = page(output);
      expect($('html').attr('lang'), output).toBe('en');
      expect($('a[href="#main-content"]').text().trim(), output).toBe(
        'Skip to content',
      );
      expect($('.site-frame > main#main-content'), output).toHaveLength(1);
      expect($('.site-frame > footer.site-footer'), output).toHaveLength(1);
      expect(
        $('link[rel="alternate"][type="application/rss+xml"]').attr('href'),
        output,
      ).toBe('https://grantisom.com/feed.xml');
      expect($('link[rel~="icon"][href="/favicon.svg"]'), output).toHaveLength(
        1,
      );
      expect(html, output).not.toContain('/favicon.ico');
      expect(html, output).not.toContain('/assets/js/darkmode.js');
      expect(html, output).not.toContain('/css/main.css');
    }
  });

  it('leads back to the console from a site bar that names each cartridge address', () => {
    for (const { output, current } of READING_PAGES) {
      const { $ } = page(output);
      const bar = $('header[data-site-bar]');
      expect(bar, output).toHaveLength(1);
      expect(bar.find('a.site-bar-brand').attr('href'), output).toBe('/');
      expect(
        bar
          .find('nav[aria-label="Site"] a')
          .map((_, element) => ({
            label: $(element).text().trim(),
            href: $(element).attr('href'),
          }))
          .get(),
        output,
      ).toEqual(
        [...NAVIGATION, ABOUT_LINK].map(({ label, href }) => ({ label, href })),
      );
      expect(
        bar
          .find('nav a[aria-current="page"]')
          .map((_, element) => $(element).text().trim())
          .get(),
        output,
      ).toEqual(current ? [current] : []);
      const back = bar.find('a[data-back-to-console]');
      expect(back, output).toHaveLength(1);
      expect(back.attr('href'), output).toBe('/');
      expect(back.text().trim(), output).toBe('Back to the console');
    }
  });

  it('names the four console addresses in the navigation data', () => {
    expect(
      [...NAVIGATION, ABOUT_LINK].map(({ label, href }) => ({ label, href })),
    ).toEqual([
      { label: 'Blog', href: '/blog/' },
      { label: 'Apps', href: '/projects/' },
      { label: 'AI skills', href: '/skills/' },
      { label: 'About', href: '/about/' },
    ]);
  });

  it('resolves the approved evidence-map art through the local media contract', () => {
    const evidenceMap = resolveLocalImage('evidence/evidence-map.png');

    expect({ width: evidenceMap.width, height: evidenceMap.height }).toEqual({
      width: 1200,
      height: 600,
    });
  });

  it('uses a light document by day, the desk colour as browser chrome, and footer social links', () => {
    const tokens = declarationsFor(':root');
    expect(tokens['color-scheme']).toBe('light');
    for (const { output } of READING_PAGES) {
      const { $ } = page(output);
      expect(
        $(
          'meta[name="theme-color"][media="(prefers-color-scheme: light)"]',
        ).attr('content'),
        output,
      ).toBe(tokens['--desk']);
      expect(
        $('.site-footer nav[aria-label="Social links"] a'),
        output,
      ).toHaveLength(5);
    }
  });
});
