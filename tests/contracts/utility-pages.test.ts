import { execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { load, type CheerioAPI } from 'cheerio';
import postcss, { type Root } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';
import { extractLegalHtml } from '../../scripts/lib/legal-semantic';
import { readPageCss } from '../helpers/built-styles';

const execFileAsync = promisify(execFile);
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const distRoot = join(repositoryRoot, 'dist');

const OUTPUTS = new Map([
  ['/listwithme/support/', 'listwithme/support/index.html'],
  ['/listwithme/privacy/', 'listwithme/privacy/index.html'],
]);

let legalFixture: {
  support: ReturnType<typeof extractLegalHtml>;
  privacy: ReturnType<typeof extractLegalHtml>;
};
let pages: Map<string, CheerioAPI>;
let utilityStyles: Root;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function page(pathname: string): CheerioAPI {
  const document = pages.get(pathname);
  if (!document) throw new Error(`Utility fixture was not loaded: ${pathname}`);
  return document;
}

function normalize(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeSelector(selector: string): string {
  return selector.replace(/\s+/g, ' ').replace(/,\s*/g, ',').trim();
}

/** Declarations for a selector outside any media query. */
function declarations(selector: string): Record<string, string> {
  const result: Record<string, string> = {};

  utilityStyles.walkRules((rule) => {
    if (rule.parent?.type === 'atrule') return;
    if (
      !rule.selectors.some(
        (candidate) =>
          normalizeSelector(candidate) === normalizeSelector(selector),
      )
    )
      return;
    rule.walkDecls((declaration) => {
      result[declaration.prop] = declaration.value;
    });
  });
  return result;
}

beforeAll(async () => {
  await execFileAsync('npm', ['run', 'build'], {
    cwd: repositoryRoot,
    maxBuffer: 20 * 1024 * 1024,
  });

  legalFixture = JSON.parse(
    await readFile(
      join(repositoryRoot, 'tests/fixtures/listwithme-legal.json'),
      'utf8',
    ),
  );

  pages = new Map();
  for (const [pathname, output] of OUTPUTS) {
    let html = '';
    try {
      html = await readFile(join(distRoot, output), 'utf8');
    } catch {
      // Missing pages become empty documents so RED names the route gap.
    }
    pages.set(pathname, load(html));
  }

  utilityStyles = postcss.parse(
    await readPageCss(distRoot, page('/listwithme/support/')),
  );
}, 60_000);

describe('ListWithMe legal utility pages', () => {
  it('emits both legal outputs with one H1, no placeholder links, and no artwork', async () => {
    expect(
      await Promise.all(
        [...OUTPUTS.values()].map((output) => exists(join(distRoot, output))),
      ),
    ).toEqual([true, true]);

    for (const pathname of OUTPUTS.keys()) {
      expect(page(pathname)('h1'), `${pathname}: one H1`).toHaveLength(1);
      expect(
        page(pathname)('a[href="#"]'),
        `${pathname}: no placeholders`,
      ).toHaveLength(0);
      expect(
        page(pathname)('main picture, main [data-halftone-image]'),
        `${pathname}: no artwork`,
      ).toHaveLength(0);
    }
  });

  it.each([
    {
      pathname: '/listwithme/support/',
      fixture: 'support' as const,
      h2: 5,
      h3: 7,
      paragraphs: 13,
      orderedLists: 2,
      unorderedLists: 0,
      links: 2,
    },
    {
      pathname: '/listwithme/privacy/',
      fixture: 'privacy' as const,
      h2: 8,
      h3: 0,
      paragraphs: 11,
      orderedLists: 0,
      unorderedLists: 2,
      links: 1,
    },
  ])(
    'preserves the frozen legal semantics and direct block order for $pathname',
    (fixture) => {
      const document = page(fixture.pathname);
      const title = document('[data-legal-title]');
      const content = document('[data-legal-content]');
      const actions = document('[data-utility-actions]');

      expect(extractLegalHtml(document.html())).toEqual(
        legalFixture[fixture.fixture],
      );
      expect(title.next().is('section[data-legal-content]')).toBe(true);
      expect(content.next().is('nav[data-utility-actions]')).toBe(true);
      expect(content.children()).toHaveLength(
        legalFixture[fixture.fixture].blocks.length,
      );
      expect(content.children('h2')).toHaveLength(fixture.h2);
      expect(content.children('h3')).toHaveLength(fixture.h3);
      expect(content.children('p')).toHaveLength(fixture.paragraphs);
      expect(content.children('ol')).toHaveLength(fixture.orderedLists);
      expect(content.children('ul')).toHaveLength(fixture.unorderedLists);
      expect(content.find('a[href]')).toHaveLength(fixture.links);

      const h2Ids = content
        .children('h2[id]')
        .map((_, heading) => document(heading).attr('id'))
        .get();
      const allHeadingIds = content
        .children('h2[id], h3[id]')
        .map((_, heading) => document(heading).attr('id'))
        .get();
      const tocTargets = actions
        .find('[data-utility-toc] a[href^="#"]')
        .map((_, link) => document(link).attr('href')?.slice(1))
        .get();

      expect(new Set(allHeadingIds).size).toBe(allHeadingIds.length);
      expect(tocTargets).toEqual(h2Ids);
      for (const target of tocTargets) {
        expect(
          content.children(`#${target}`),
          `${target}: anchor resolves`,
        ).toHaveLength(1);
      }
      expect(
        actions.find('a[href="mailto:grant.isom@gmail.com"]'),
      ).toHaveLength(1);
      expect(actions.find('a[href="/listwithme/"]')).toHaveLength(1);
    },
  );

  it('does not duplicate Privacy’s frozen last-updated paragraph', () => {
    const privacy = page('/listwithme/privacy/');
    const matches = privacy('[data-legal-content] p').filter((_, paragraph) =>
      normalize(privacy(paragraph).text()).startsWith('Last updated:'),
    );
    expect(matches).toHaveLength(1);
    expect(normalize(matches.text())).toBe('Last updated: February 24, 2026');
  });

  it('keeps legal prose readable and page actions touch-sized', () => {
    expect(declarations('.utility-prose')['max-width']).toBe('70ch');
    expect(declarations('.utility-actions a')['min-height']).toBe('44px');
  });
});
