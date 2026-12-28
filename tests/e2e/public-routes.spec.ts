import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const routeFixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/public-routes.json', import.meta.url),
    'utf8',
  ),
) as { routes: Array<{ canonicalPath: string; kind: string }> };
const routes = routeFixture.routes.filter(
  ({ canonicalPath }) => canonicalPath !== '/404.html',
);
const MISSING_RESOURCE =
  /^console\.error: Failed to load resource: the server responded with a status of 404 \((?:Not Found)?\)$/;

test('all 34 non-error public artifacts return their independently expected media type', async ({
  request,
}) => {
  expect(routes).toHaveLength(34);
  for (const route of routes) {
    const response = await request.get(route.canonicalPath);
    expect(response.status(), route.canonicalPath).toBe(200);
    const expected = ['/feed.xml', '/sitemap.xml'].includes(route.canonicalPath)
      ? /xml/
      : route.canonicalPath === '/robots.txt'
        ? /text\/plain/
        : /text\/html/;
    expect(response.headers()['content-type'], route.canonicalPath).toMatch(
      expected,
    );
  }
});

test('every icon a page links to is served as a picture', async ({
  page,
  request,
}) => {
  for (const path of ['/', '/2026/09/01/vampire.html']) {
    await page.goto(path);
    const icons = await page
      .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) =>
        links.map((link) => (link as HTMLLinkElement).href),
      );
    expect(
      icons.map((href) => new URL(href).pathname),
      path,
    ).toEqual(['/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png']);
    for (const href of icons) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      expect(response.headers()['content-type'], href).toMatch(/^image\//);
    }
  }
});

test("Math Run's own pages open outside the console and link to each other", async ({
  page,
  diagnostics,
}) => {
  const pages = [
    ['/math-run/', 'Math Run: mental math while you run', 'Math Run'],
    ['/math-run/privacy/', 'Math Run Privacy Policy', 'Privacy'],
    ['/math-run/support/', 'Math Run Support', 'Support'],
  ] as const;
  for (const [path, title, heading] of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toHaveText(heading);
    // Its own page and stylesheet, not a cartridge on the Grant Boy.
    await expect(page.locator('[data-grant-boy]')).toHaveCount(0);
    const { rules, broken } = await page.evaluate(() => ({
      rules: [...document.styleSheets].reduce(
        (count, sheet) => count + sheet.cssRules.length,
        0,
      ),
      broken: [...document.images]
        .filter((image) => image.complete && !image.naturalWidth)
        .map((image) => image.getAttribute('src')),
    }));
    expect(rules, path).toBeGreaterThan(50);
    expect(broken, path).toEqual([]);
  }

  // The landing page's links are relative, and the other two point back.
  await page.goto('/math-run/');
  await expect(
    page.locator('a[href*="apps.apple.com/app/apple-store/id6844613183"]'),
  ).not.toHaveCount(0);
  await page.locator('footer a[href="support/"]').click();
  await expect(page).toHaveURL(/\/math-run\/support\/$/);
  await expect(page).toHaveTitle('Math Run Support');
  await page.locator('a[href="/math-run/privacy/"]').first().click();
  await expect(page).toHaveURL(/\/math-run\/privacy\/$/);
  await expect(page).toHaveTitle('Math Run Privacy Policy');
  await page.locator('a[href="/math-run/"]').first().click();
  await expect(page).toHaveURL(/\/math-run\/$/);
  await expect(page).toHaveTitle('Math Run: mental math while you run');

  expect(diagnostics).toEqual([]);
});

async function expectGameOver(page: Page): Promise<void> {
  await expect(page).toHaveTitle('Game Over: page not found | Grant Isom');
  await expect(
    page.locator('main[data-grant-boy][data-game-over]'),
  ).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Grant Isom: page not found');
  await expect(page.locator('.screen-gameover .gameover-title')).toHaveText(
    'Game Over',
  );
  await expect(page.locator('meta[name=robots]')).toHaveAttribute(
    'content',
    /noindex/,
  );
  await expect(page.locator('[data-slot] [data-cart]')).toHaveCount(0);
  await expect(page.locator('li[data-bay] > [data-cart]')).toHaveCount(7);
}

test('direct, missing and retired paths all render the Game Over console', async ({
  page,
  diagnostics,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let response = await page.goto('/404.html');
  expect([200, 404]).toContain(response?.status());
  await expectGameOver(page);

  const notFoundPaths = [
    '/definitely-missing',
    '/app-library/',
    '/skill-library/',
  ];
  for (const path of notFoundPaths) {
    response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expectGameOver(page);
  }

  // Start continues to the cartridge menu without leaving the missing address.
  await page.locator('.gameover-continue').click();
  await expect(page.locator('.screen-system button.system-row')).toHaveCount(7);
  expect(new URL(page.url()).pathname).toBe('/skill-library/');

  // The browser reports each 404 document once; nothing else may be logged.
  expect(diagnostics).toHaveLength(notFoundPaths.length);
  for (const entry of diagnostics) expect(entry).toMatch(MISSING_RESOURCE);
  diagnostics.length = 0;
});
