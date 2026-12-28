import { readdir, readFile } from 'node:fs/promises';
import { load } from 'cheerio';
import postcss, { type AtRule, type Node, type Root, type Rule } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

const styles = new URL('../../src/styles/', import.meta.url);
const dist = new URL('../../dist/', import.meta.url);
const NIGHT = '(prefers-color-scheme:dark)';
const PHONE = '(max-width:760px)and(orientation:portrait)';

let tokens: Root;
let scene: Root;
let lcd: Root;
let shell: Root;

async function sheet(path: string): Promise<Root> {
  return postcss.parse(await readFile(new URL(path, styles), 'utf8'));
}

/** The media queries a rule sits in, outermost first, without their spaces. */
function mediaOf(rule: Rule): string[] {
  const queries: string[] = [];
  let node: Node | undefined = rule.parent;
  while (node) {
    if (node.type === 'atrule' && (node as AtRule).name === 'media')
      queries.unshift((node as AtRule).params.replace(/\s+/g, ''));
    node = node.parent;
  }
  return queries;
}

/**
 * A selector's declarations from the rules that sit in exactly these media
 * queries: none for the day, the dark one for the night.
 */
function declarations(
  root: Root,
  selector: string,
  when: 'day' | 'night' | string[],
): Record<string, string> {
  const wanted = when === 'day' ? [] : when === 'night' ? [NIGHT] : when;
  const found: Record<string, string> = {};
  root.walkRules((rule) => {
    if (mediaOf(rule).join('|') !== wanted.join('|')) return;
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls((declaration) => {
      found[declaration.prop] = declaration.value;
    });
  });
  return found;
}

function luminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16) / 255);
  if (!channels || channels.length !== 3)
    throw new Error(`Expected a six-digit hex color, received ${hex}.`);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort(
    (left, right) => right - left,
  );
  return (light + 0.05) / (dark + 0.05);
}

beforeAll(async () => {
  [tokens, scene, lcd, shell] = await Promise.all([
    sheet('tokens.css'),
    sheet('gba/scene.css'),
    sheet('gba/lcd.css'),
    sheet('shell.css'),
  ]);
});

describe('the two sets of colors', () => {
  it('is a light page by day and a dark one when the browser asks for dark', () => {
    expect(declarations(tokens, ':root', 'day')['color-scheme']).toBe('light');
    expect(declarations(tokens, ':root', 'night')['color-scheme']).toBe('dark');
  });

  it('keeps the yellow desk by day and turns it dark at night', () => {
    const day = declarations(tokens, ':root', 'day');
    const night = declarations(tokens, ':root', 'night');
    expect(day['--desk']).toBe(day['--sun']);
    expect(luminance(night['--desk'])).toBeLessThan(0.02);
    expect(luminance(night['--paper'])).toBeLessThan(0.03);
    // The desk sits a step darker than the paper laid on it.
    expect(luminance(night['--desk'])).toBeLessThan(
      luminance(night['--paper']),
    );
  });

  it('gives night its own value for every color the paper and ink use', () => {
    const night = declarations(tokens, ':root', 'night');
    for (const token of [
      '--paper',
      '--paper-bright',
      '--ink',
      '--muted',
      '--line',
      '--line-dark',
      '--blue',
      '--blue-dark',
      '--indigo',
      '--desk',
      '--desk-dot',
      '--desk-glow',
      '--shadow',
      '--scrim',
    ])
      expect(night[token], token).toBeTruthy();
  });

  it.each(['day', 'night'] as const)('reads clearly by %s', (when) => {
    const day = declarations(tokens, ':root', 'day');
    const set = { ...day, ...declarations(tokens, ':root', when) };

    // Body text, on the paper and straight on the desk.
    expect(contrast(set['--ink'], set['--paper'])).toBeGreaterThanOrEqual(7);
    expect(contrast(set['--ink'], set['--desk'])).toBeGreaterThanOrEqual(7);
    // Quiet text and links.
    for (const token of ['--muted', '--blue', '--blue-dark', '--indigo'])
      expect(
        contrast(set[token], set['--paper']),
        `${token} on paper by ${when}`,
      ).toBeGreaterThanOrEqual(4.5);
    // The yellow buttons keep dark ink whatever the page's ink is.
    expect(contrast(set['--on-sun'], set['--sun'])).toBeGreaterThanOrEqual(7);
  });
});

describe('the page round the console', () => {
  it('draws the desk and its dots from the desk colors', () => {
    for (const [root, selector] of [
      [scene, '.gba-body'],
      [shell, 'body'],
    ] as const) {
      const rule = declarations(root, selector, 'day');
      expect(rule['background-color'], selector).toBe('var(--desk)');
      expect(rule['background-image'], selector).toContain('var(--desk-dot)');
    }
  });

  it('casts every hard shadow in the shadow color, not the ink', () => {
    for (const root of [scene, shell])
      root.walkDecls('box-shadow', (declaration) => {
        if (!/^\d+px \d+px 0 /.test(declaration.value)) return;
        expect(declaration.value).toMatch(/var\(--shadow\)$/);
      });
  });

  it('puts dark ink on the buttons that stay yellow', () => {
    expect(declarations(scene, '.sound-toggle', 'day').color).toBe(
      'var(--on-sun)',
    );
  });
});

describe('the console at night', () => {
  it('keeps the day ink on the screen while the page round it goes dark', () => {
    const day = declarations(tokens, ':root', 'day');
    const screen = declarations(lcd, '.gba-screen', 'day');
    expect(screen['--ink']).toBe(day['--ink']);
    expect(screen['--indigo']).toBe(day['--indigo']);

    // Those are the only shared colors the screen uses that night changes.
    const night = Object.keys(declarations(tokens, ':root', 'night'));
    const used = new Set<string>();
    lcd.walkDecls((declaration) => {
      for (const match of declaration.value.matchAll(/var\((--[a-z-]+)/g))
        used.add(match[1]);
    });
    expect(night.filter((token) => used.has(token)).sort()).toEqual([
      '--indigo',
      '--ink',
    ]);
  });

  it('lights the screen’s glow only at night, and only while the screen is on', () => {
    expect(declarations(scene, '.gba-lens::before', 'day')).toEqual({});

    const glow = declarations(scene, '.gba-lens::before', 'night');
    expect(glow['mix-blend-mode']).toBe('screen');
    expect(glow['pointer-events']).toBe('none');
    expect(glow.opacity).toBe('0');
    // It sits exactly under the screen, so it never covers the picture.
    const screen = declarations(scene, '.gba-screen', 'day');
    for (const side of ['top', 'left', 'width', 'aspect-ratio'])
      expect(glow[side], side).toBe(screen[side]);
    // The folding console's screen sits elsewhere in its lens.
    const folded = declarations(scene, '.gba-screen', [PHONE]);
    expect(declarations(scene, '.gba-lens::before', [NIGHT, PHONE])).toEqual({
      top: folded.top,
      left: folded.left,
      width: folded.width,
    });

    expect(
      declarations(
        scene,
        '.scene.is-ready .gba:not(.is-off) .gba-lens::before',
        'night',
      ).opacity,
    ).toBe('1');
  });

  it('puts out the pool of light on the desk when the console is off', () => {
    expect(
      declarations(scene, '.gba-body:has(.gba.is-off)', 'night')['--desk-glow'],
    ).toBe('transparent');
  });
});

describe('the built pages', () => {
  it('color the browser’s bar for both day and night', async () => {
    const day = declarations(tokens, ':root', 'day');
    const night = declarations(tokens, ':root', 'night');
    const pages = (await readdir(dist, { recursive: true })).filter(
      (path) => path.endsWith('.html') && !path.startsWith('math-run/'),
    );
    expect(pages.length).toBeGreaterThan(30);

    for (const path of pages) {
      const $ = load(await readFile(new URL(path, dist), 'utf8'));
      const bars = $('meta[name="theme-color"]')
        .map((_, node) => [[$(node).attr('media'), $(node).attr('content')]])
        .get();
      expect(bars, path).toEqual([
        ['(prefers-color-scheme: light)', day['--desk']],
        ['(prefers-color-scheme: dark)', night['--desk']],
      ]);
    }
  });
});
