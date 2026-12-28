import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CONSOLE_PATHS, isConsolePath, openConsole } from './console-helpers';
import { expect, interceptThirdParties, test } from './fixtures';

const ARTICLE = '/2026/02/24/listwithme-returns.html';
// The second post carries a table wider than a phone screen.
const readingPages = [
  ARTICLE,
  '/2026/09/01/vampire.html',
  '/listwithme/',
  '/listwithme/support/',
];
const routeFixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/public-routes.json', import.meta.url),
    'utf8',
  ),
) as {
  routes: Array<{ canonicalPath: string; kind: string; outputPath: string }>;
};

async function violations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return result.violations;
}

// Every console screen: the six pages plus the three cartridges reached by hash.
for (const path of [...CONSOLE_PATHS, '/#tennis', '/#reading', '/#contact']) {
  test(`axe finds no A/AA or best-practice violations on the console at ${path}`, async ({
    page,
  }) => {
    await openConsole(page, path);
    const closed = await violations(page);
    expect(closed, JSON.stringify(closed, null, 2)).toEqual([]);

    await page.locator('details[data-booklet] > summary').click();
    await expect(
      page.getByRole('heading', { name: 'Instruction booklet' }),
    ).toBeVisible();
    const open = await violations(page);
    expect(open, JSON.stringify(open, null, 2)).toEqual([]);
  });
}

for (const path of readingPages) {
  test(`axe finds no A/AA or best-practice violations on ${path}`, async ({
    page,
  }) => {
    await interceptThirdParties(page);
    await page.goto(path);
    const found = await violations(page);
    expect(found, JSON.stringify(found, null, 2)).toEqual([]);
  });
}

test('console keyboard order runs skip link, cartridges, one screen stop, power, booklet', async ({
  page,
}) => {
  await openConsole(page, '/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to the plain list of everything' }),
  ).toBeFocused();

  const focusedKind = () =>
    page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element) return 'nothing';
      if (element.dataset.cart) return `cartridge:${element.dataset.cart}`;
      if (element.matches('.system-row')) return 'screen';
      if (element.matches('[data-power]')) return 'power';
      if (element.matches('[data-booklet] > summary')) return 'booklet';
      return 'tool';
    });
  const order: string[] = [];
  for (let presses = 0; presses < 24; presses += 1) {
    await page.keyboard.press('Tab');
    const kind = await focusedKind();
    if (kind !== 'tool') order.push(kind);
    if (kind === 'booklet') break;
  }
  expect(order).toEqual([
    'cartridge:quest',
    'cartridge:devlog',
    'cartridge:arcade',
    'cartridge:skills',
    'cartridge:tennis',
    'cartridge:stars',
    'cartridge:link',
    'screen',
    'power',
    'booklet',
  ]);

  // The skip link opens the plain list and puts focus at its top.
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const booklet = page.locator('details[data-booklet]');
  await expect(booklet).toHaveAttribute('open', '');
  await expect(booklet.locator('summary')).toBeFocused();
  await page.keyboard.press('Tab');
  expect(
    await booklet
      .locator('.booklet-pages')
      .evaluate((pages) => pages.contains(document.activeElement)),
  ).toBe(true);
});

test('axe finds no A/AA or best-practice violations at any zoom', async ({
  page,
}) => {
  test.skip(
    test.info().project.name === 'phone',
    'Zoom is for a mouse and a keyboard.',
  );
  await openConsole(page, '/');
  for (const level of ['1', '2', '3']) {
    await page.keyboard.press('+');
    await expect(page.locator('main.scene')).toHaveAttribute(
      'data-zoom',
      level,
    );
    const found = await violations(page);
    expect(found, `zoom ${level} ${JSON.stringify(found, null, 2)}`).toEqual(
      [],
    );
  }
});

test('reading-page keyboard order reaches skip link, identity, and primary content in document order', async ({
  page,
}) => {
  await page.goto(ARTICLE);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page
      .locator(
        '#main-content a[href], #main-content button, #main-content summary, #main-content input, #main-content select, #main-content textarea, #main-content [tabindex]:not([tabindex="-1"])',
      )
      .first(),
  ).toBeFocused();
  expect(
    await page.evaluate(() => {
      const main = document.querySelector('#main-content');
      return Boolean(
        main &&
        document.activeElement !== main &&
        main.contains(document.activeElement),
      );
    }),
  ).toBe(true);
  await page.goto(ARTICLE);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focusedName = await page.locator(':focus').getAttribute('aria-label');
  const focusedText = (await page.locator(':focus').innerText()).trim();
  expect(`${focusedName ?? ''} ${focusedText}`).toContain('Grant Isom');
});

test('the site bar, primary actions and console controls keep a visible focus ring', async ({
  page,
}) => {
  const cases = [
    [ARTICLE, '[data-site-bar] a[href="/blog/"]'],
    [ARTICLE, 'a[data-back-to-console]'],
    ['/listwithme/', '[data-action-role="primary"]'],
    ['/listwithme/', '[data-back-to-collection]'],
    ['/', '[data-cart="devlog"]'],
    ['/', '[data-sound]'],
    ['/', 'details[data-booklet] > summary'],
  ] as const;
  for (const [path, selector] of cases) {
    await page.goto(path);
    const target = page.locator(selector).first();
    await target.focus();
    const indicator = await target.evaluate((node) => {
      const parseRgb = (value: string) => {
        const channels = value.match(/[\d.]+/g)?.map(Number) ?? [];
        return channels.length >= 3 ? channels.slice(0, 3) : null;
      };
      const luminance = (channels: number[]) => {
        const linear = channels.map((channel) => {
          const value = channel / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
      };
      const style = getComputedStyle(node);
      let surface: Element | null = node;
      let background = 'rgba(0, 0, 0, 0)';
      while (surface) {
        background = getComputedStyle(surface).backgroundColor;
        if (!background.endsWith(', 0)')) break;
        surface = surface.parentElement;
      }
      const foregroundRgb = parseRgb(style.outlineColor);
      const backgroundRgb = parseRgb(background);
      const foreground = foregroundRgb ? luminance(foregroundRgb) : 0;
      const backdrop = backgroundRgb ? luminance(backgroundRgb) : 0;
      return {
        width: Number.parseFloat(style.outlineWidth),
        style: style.outlineStyle,
        color: style.outlineColor,
        background,
        contrast:
          (Math.max(foreground, backdrop) + 0.05) /
          (Math.min(foreground, backdrop) + 0.05),
      };
    });
    expect(indicator.width, `${path} ${selector}`).toBeGreaterThanOrEqual(2);
    expect(indicator.style).not.toBe('none');
    expect(indicator.color).not.toBe('rgba(0, 0, 0, 0)');
    expect(
      indicator.contrast,
      `${path} ${selector}: ${indicator.color} on ${indicator.background}`,
    ).toBeGreaterThanOrEqual(3);
  }
});

test('the power switch keeps a visible focus ring on every shell colour', async ({
  page,
}) => {
  await page.goto('/');
  const picks = page.locator('[data-shell-pick]:not([hidden])');
  const count = await picks.count();
  expect(count).toBeGreaterThanOrEqual(5);
  for (let index = 0; index < count; index += 1) {
    // Chosen from the keyboard, so the focus that follows shows its ring.
    await picks.nth(index).focus();
    await page.keyboard.press('Enter');
    const power = page.locator('[data-power]');
    await power.focus();
    const ring = await power.evaluate((node) => {
      const luminance = (channels: number[]) => {
        const linear = channels.map((channel) => {
          const value = channel / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
      };
      const fromRgb = (value: string) =>
        (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const fromHex = (value: string) => {
        const hex = value.trim().replace('#', '');
        return [0, 2, 4].map((at) =>
          Number.parseInt(hex.slice(at, at + 2), 16),
        );
      };
      const style = getComputedStyle(node);
      // The ring is the outline plus the last, non-inset box shadow.
      const shadows = style.boxShadow.match(/rgba?\([^)]+\)/g) ?? [];
      const tones = [style.outlineColor, shadows.at(-1) ?? '']
        .map(fromRgb)
        .filter((channels) => channels.length === 3)
        .map(luminance);
      const scene = getComputedStyle(node.closest('[data-shell]') as Element);
      const surfaces = ['--shell', '--shell-lo'].map((name) =>
        luminance(fromHex(scene.getPropertyValue(name))),
      );
      const contrast = (a: number, b: number) =>
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return {
        shell: (node.closest('[data-shell]') as HTMLElement).dataset.shell,
        tones: tones.length,
        outline: style.outlineStyle,
        worst: Math.min(
          ...surfaces.map((surface) =>
            Math.max(...tones.map((tone) => contrast(tone, surface))),
          ),
        ),
      };
    });
    expect(ring.outline, `${ring.shell} shell`).toBe('solid');
    expect(ring.tones, `${ring.shell} shell`).toBe(2);
    expect(ring.worst, `${ring.shell} shell`).toBeGreaterThanOrEqual(3);
  }
});

test('every emitted caption is semantically associated with its figure', async ({
  page,
}) => {
  let total = 0;
  for (const path of ['/2020/02/10/2019-playlists.html', '/listwithme/']) {
    await interceptThirdParties(page);
    await page.goto(path);
    const associations = await page
      .locator('figcaption')
      .evaluateAll((captions) =>
        captions.map((caption) => ({
          parent: caption.parentElement?.tagName,
          figures: caption.closest('figure') ? 1 : 0,
        })),
      );
    total += associations.length;
    expect(associations.length, path).toBeGreaterThan(0);
    expect(
      associations.every(
        ({ parent, figures }) => parent === 'FIGURE' && figures === 1,
      ),
      path,
    ).toBe(true);
  }
  expect(total).toBeGreaterThan(0);
});

test('touch-width controls are named without hover', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone');
  for (const path of ['/', '/blog/', '/projects/', '/listwithme/', ARTICLE]) {
    if (isConsolePath(path)) await openConsole(page, path);
    else await page.goto(path);
    const controls = await page
      .locator('a:visible, button:visible, summary:visible')
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          text: (node as HTMLElement).innerText.trim(),
          label: node.getAttribute('aria-label')?.trim() ?? '',
        })),
      );
    expect(controls.length, path).toBeGreaterThan(0);
    // Console hardware (d-pad, shell swatches, app tiles) is drawn, not
    // written, so it is named by aria-label; reading pages show every name.
    const unnamed = controls.filter(({ text, label }) =>
      isConsolePath(path) ? !text && !label : !text,
    );
    expect(unnamed, `${path}: ${JSON.stringify(controls)}`).toEqual([]);
  }
});

function undersizedControls(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        rect.width === 0 ||
        rect.height === 0
      )
        return [];
      return rect.width + 0.01 >= 44 && rect.height + 0.01 >= 44
        ? []
        : [
            `${node.tagName.toLowerCase()}[${node.getAttribute('href') ?? node.textContent?.trim().slice(0, 30) ?? ''}] ${rect.width.toFixed(1)}×${rect.height.toFixed(1)}`,
          ];
    }),
  );
}

test('every phone control on a reading page, including prose links, renders a 44px hit rectangle', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone');
  const paths = routeFixture.routes
    .filter(
      ({ canonicalPath, outputPath }) =>
        outputPath.endsWith('.html') && !isConsolePath(canonicalPath),
    )
    .map(({ canonicalPath }) => canonicalPath);
  expect(paths).toHaveLength(26);
  const failures: string[] = [];
  for (const path of paths) {
    await interceptThirdParties(page);
    await page.goto(path);
    const undersized = await undersizedControls(
      page,
      'a, button, summary, input, select, textarea',
    );
    failures.push(...undersized.map((failure) => `${path} ${failure}`));
  }
  expect(failures, failures.join('\n')).toEqual([]);
});

test('every phone cartridge and the booklet toggle render a 44px hit rectangle', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone');
  const failures: string[] = [];
  for (const path of CONSOLE_PATHS) {
    await openConsole(page, path);
    await expect(page.locator('button[data-cart]')).toHaveCount(7);
    const undersized = await undersizedControls(
      page,
      'button[data-cart], details[data-booklet] > summary',
    );
    failures.push(...undersized.map((failure) => `${path} ${failure}`));
  }
  expect(failures, failures.join('\n')).toEqual([]);
});

test('reduced motion computes zero durations and disables smooth scrolling', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/blog/', '/2019/05/30/listwithme.html']) {
    await page.goto(path);
    if (isConsolePath(path))
      await expect(page.locator('main.scene.is-ready')).toBeVisible();
    const failures = await page.locator('*').evaluateAll((nodes) => {
      const nonzero = (value: string) =>
        value.split(',').some((part) => Number.parseFloat(part) !== 0);
      return nodes.flatMap((node) => {
        const style = getComputedStyle(node);
        return nonzero(style.animationDuration) ||
          nonzero(style.transitionDuration)
          ? [
              `${node.tagName}.${node.className}: animation ${style.animationDuration}, transition ${style.transitionDuration}`,
            ]
          : [];
      });
    });
    expect(failures, failures.join('\n')).toEqual([]);
    expect(
      await page
        .locator('html')
        .evaluate((node) => getComputedStyle(node).scrollBehavior),
    ).not.toBe('smooth');
  }
});

test('comments request is lazy and occurs exactly once near the comments region', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route('https://utteranc.es/**', async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      body: '',
    });
  });
  await page.goto('/2019/05/30/listwithme.html');
  await expect(page.locator('[data-comments]')).toHaveCount(1);
  expect(requests).toEqual([]);
  await expect(
    page.locator(
      '[data-utterances-mount] script[src="https://utteranc.es/client.js"]',
    ),
  ).toHaveCount(0);
  await page.locator('[data-comments]').scrollIntoViewIfNeeded();
  await expect.poll(() => requests.length).toBe(1);
  await expect(
    page.locator(
      '[data-utterances-mount] script[src="https://utteranc.es/client.js"]',
    ),
  ).toHaveCount(1);
  await page.locator('[data-comments]').scrollIntoViewIfNeeded();
  expect(requests).toHaveLength(1);
});

test('every authored migrated iframe is lazy and has a source-equal linked fallback', async ({
  page,
}) => {
  await interceptThirdParties(page);
  await page.goto('/2020/02/10/2019-playlists.html');
  const embeds = page.locator('figure[data-migrated-embed]');
  await expect(embeds).toHaveCount(4);
  for (const embed of await embeds.all()) {
    const iframe = embed.locator('iframe');
    await expect(iframe).toHaveAttribute('loading', 'lazy');
    const source = await iframe.getAttribute('src');
    await expect(embed.locator('[data-embed-fallback] a')).toHaveAttribute(
      'href',
      source!,
    );
  }
});
