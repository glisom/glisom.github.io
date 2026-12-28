import { address, openConsole } from './console-helpers';
import { expect, test } from './fixtures';

const POST = '/2026/02/24/listwithme-returns.html';

test('the console leads to a post and the site bar leads back', async ({
  page,
}) => {
  await openConsole(page, '/blog/');
  const rows = page.locator('a.devlog-row');
  await expect(rows).toHaveCount(23);
  const first = await rows.first().getAttribute('href');

  // X is the A button: it opens the selected row.
  await page.keyboard.press('KeyX');
  await expect(page).toHaveURL(new RegExp(`${first!.replace(/\./g, '\\.')}$`));
  await expect(page.locator('main[data-grant-boy]')).toHaveCount(0);

  const siteBar = page.locator('header[data-site-bar]');
  await expect(siteBar).toBeVisible();
  await siteBar.getByRole('link', { name: 'Blog', exact: true }).click();
  await expect(page.locator('main.scene.is-ready')).toBeVisible();
  expect(address(page)).toBe('/blog/');
  await expect(page.locator('[data-slot] [data-cart="devlog"]')).toHaveCount(1);

  await page.goto(first!);
  await page.locator('a[data-back-to-console]').click();
  await expect(page.locator('main.scene.is-ready')).toBeVisible();
  expect(address(page)).toBe('/');
  await expect(page.locator('[data-slot] [data-cart]')).toHaveCount(0);
});

test('the booklet reaches a post without playing', async ({ page }) => {
  await openConsole(page, '/');
  await page.locator('details[data-booklet] > summary').click();
  const link = page.locator(`details[data-booklet] a[href="${POST}"]`);
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/2026\/02\/24\/listwithme-returns\.html$/);
  await expect(page.locator('h1')).toHaveText(
    'Bringing ListWithMe Back to Life',
  );
});

for (const { path, current } of [
  { path: POST, current: 'Blog' },
  { path: '/listwithme/', current: 'Apps' },
  { path: '/listwithme/support/', current: undefined },
]) {
  test(`the site bar on ${path} shows every section and marks ${current ?? 'none'} as current`, async ({
    page,
  }) => {
    await page.goto(path);
    const siteBar = page.locator('header[data-site-bar]');
    const links = siteBar.locator('nav[aria-label="Site"] a');

    await expect(links).toHaveText(['Blog', 'Apps', 'AI skills', 'About']);
    expect(
      await links.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('href')),
      ),
    ).toEqual(['/blog/', '/projects/', '/skills/', '/about/']);
    for (const link of await links.all()) await expect(link).toBeVisible();
    await expect(siteBar.locator('a[data-back-to-console]')).toBeVisible();
    await expect(siteBar.locator('a[data-back-to-console]')).toHaveAttribute(
      'href',
      '/',
    );

    expect(
      await links.evaluateAll((nodes) =>
        nodes
          .filter((node) => node.getAttribute('aria-current') === 'page')
          .map((node) => node.textContent?.trim()),
      ),
    ).toEqual(current ? [current] : []);
  });
}

test('article previous/next and feed destinations resolve', async ({
  page,
  request,
}) => {
  await page.goto('/2019/05/30/listwithme.html');
  const cards = page.locator('[data-post-navigation] a');
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) {
    const href = await card.getAttribute('href');
    expect((await request.get(href!)).status()).toBe(200);
  }
  const rss = await request.get('/feed.xml');
  expect(rss.status()).toBe(200);
  expect(rss.headers()['content-type']).toMatch(/xml/);
});

test('ListWithMe utility links resolve to Support and Privacy', async ({
  page,
}) => {
  await page.goto('/listwithme/');
  const utility = page.locator('[data-utility-navigation]');
  await expect(utility.getByRole('link', { name: 'Support' })).toHaveAttribute(
    'href',
    '/listwithme/support/',
  );
  await expect(utility.getByRole('link', { name: 'Privacy' })).toHaveAttribute(
    'href',
    '/listwithme/privacy/',
  );
});
