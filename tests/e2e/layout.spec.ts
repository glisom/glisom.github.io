import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { isConsolePath, openConsole } from './console-helpers';
import { expect, test } from './fixtures';

const fixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/public-routes.json', import.meta.url),
    'utf8',
  ),
) as { routes: Array<{ canonicalPath: string; outputPath: string }> };
const paths = fixture.routes
  .filter((route) => route.outputPath.endsWith('.html'))
  .map((route) => route.canonicalPath);

function fitsWidth(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );
}

for (const path of paths.filter(isConsolePath)) {
  test(`the console and its shelf fit the viewport on ${path}`, async ({
    page,
  }) => {
    await openConsole(page, path);
    const viewport = page.viewportSize()!;

    for (const selector of ['[data-gba]', '[data-screen]', '.shelf']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.x, `${selector} left edge`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${selector} right edge`).toBeLessThanOrEqual(
        viewport.width,
      );
    }
    // The screen is what the page is for, so it never starts below the fold.
    const screen = (await page.locator('[data-screen]').boundingBox())!;
    expect(screen.y).toBeGreaterThanOrEqual(0);
    expect(screen.y + screen.height).toBeLessThanOrEqual(viewport.height);
    // The LCD is drawn at 240 by 160 and scaled to its bezel.
    expect(screen.width / screen.height).toBeCloseTo(240 / 160, 1);

    await expect(page.locator('[data-site-bar]')).toHaveCount(0);
    await expect(page.locator('details[data-booklet] > summary')).toBeVisible();
    expect(await fitsWidth(page)).toBe(true);
  });
}

for (const path of paths.filter((path) => !isConsolePath(path))) {
  test(`centered reading geometry and utility typography hold on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    const content = page.locator('.article-page, .detail-page, .utility-page');
    expect((await content.boundingBox())!.width).toBeLessThanOrEqual(720);
    expect(
      await page
        .locator('h1')
        .evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
    ).toBeLessThanOrEqual(36);

    const header = page.locator('header[data-site-bar]');
    await expect(header).toBeVisible();
    const box = (await header.boundingBox())!;
    const frame = (await page.locator('.site-frame').boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(1120);
    expect(Math.abs(box.x - frame.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - frame.width)).toBeLessThanOrEqual(1);
    expect(frame.y).toBeGreaterThanOrEqual(box.y + box.height);

    expect(await fitsWidth(page)).toBe(true);
    expect(
      await page.locator('[data-utility-label]').evaluateAll((nodes) =>
        nodes
          .filter((node) => node.getBoundingClientRect().width > 0)
          .every((node) => {
            const size = Number.parseFloat(getComputedStyle(node).fontSize);
            return size >= 10 && size <= 12;
          }),
      ),
    ).toBe(true);
  });
}

test('phone primary action takes keyboard focus and the article TOC expands', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone');
  await page.goto('/listwithme/');
  const primary = page.locator('[data-action-role="primary"]');
  await primary.focus();
  await expect(primary).toBeFocused();
  await page.goto('/2026/02/24/listwithme-returns.html');
  const toc = page.locator('details[data-toc-state="disclosure"]');
  await toc.locator('summary').click();
  await expect(toc).toHaveAttribute('open', '');
});

for (const [family, path] of [
  ['Article', '/2026/02/24/listwithme-returns.html'],
  ['Detail', '/listwithme/'],
] as const) {
  test(`900px ${family} uses compact semantic flow`, async ({ page }) => {
    test.skip(test.info().project.name !== 'mid-layout');
    await page.goto(path);
    await expect(page.locator('header[data-site-bar]')).toBeVisible();
    expect(
      await page
        .locator('header[data-site-bar]')
        .evaluate((node) => node.getBoundingClientRect().width),
    ).toBe(852);
    const mastheadSelector = {
      Article: '.article-masthead',
      Detail: '.dossier-head',
    }[family];
    const mastheadGrid = await page
      .locator(mastheadSelector)
      .evaluate((node) => ({
        display: getComputedStyle(node).display,
        columns: getComputedStyle(node).gridTemplateColumns,
      }));
    expect(mastheadGrid.display).toBe('grid');
    expect(mastheadGrid.columns).not.toBe('none');
    expect(mastheadGrid.columns.split(' ')).toHaveLength(1);
    if (family === 'Article') {
      expect(
        await page
          .locator('.article-facts')
          .evaluate((node) => getComputedStyle(node).position),
      ).toBe('static');
      const tocBottom = await page
        .locator('[data-toc-state="disclosure"]')
        .evaluate((node) => node.getBoundingClientRect().bottom);
      const proseTop = await page
        .locator('[data-article-prose]')
        .evaluate((node) => node.getBoundingClientRect().top);
      expect(tocBottom).toBeLessThanOrEqual(proseTop);
    }
    if (family === 'Detail') {
      expect(
        await page
          .locator('.fact-ledger')
          .evaluate((node) => getComputedStyle(node).position),
      ).toBe('static');
      expect(
        await page
          .locator('[data-context-ledger]')
          .evaluate((node) => getComputedStyle(node).position),
      ).not.toBe('sticky');
    }
    expect(await fitsWidth(page)).toBe(true);
  });
}
