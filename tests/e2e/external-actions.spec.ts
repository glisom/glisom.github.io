import type { Page } from '@playwright/test';
import { openConsole } from './console-helpers';
import { expect, test } from './fixtures';

async function exercise(
  page: Page,
  path: string,
  name: string,
  role: 'primary' | 'quiet',
  expectedUrl: string,
  keyboard = false,
) {
  let attempted = '';
  await page.context().route(expectedUrl, async (route) => {
    attempted = route.request().url();
    await route.fulfill({ status: 204, body: '' });
  });
  await page.goto(path);
  const action = page.locator(`[data-action-role="${role}"]`, {
    hasText: name,
  });
  await expect(action).toHaveAccessibleName(name);
  await expect(action).toHaveAttribute('href', expectedUrl);
  await expect(action).toHaveAttribute('target', '_blank');
  await expect(action).toHaveAttribute('rel', /\bnoopener\b/);
  await expect(action).toHaveAttribute('rel', /\bnoreferrer\b/);
  if (keyboard) {
    await action.focus();
    await page.keyboard.press('Enter');
  } else {
    await action.click();
  }
  await expect
    .poll(() => attempted && new URL(attempted).href)
    .toBe(new URL(expectedUrl).href);
}

test('authored external actions expose exact, safe destinations', async ({
  page,
}) => {
  await exercise(
    page,
    '/listwithme/',
    'Download on the App Store',
    'primary',
    'https://apps.apple.com/us/app/listwithme/id1224284271',
  );
  await exercise(
    page,
    '/listwithme/',
    'View source',
    'quiet',
    'https://github.com/glisom/ListWithMe',
    true,
  );
});

test('the console and its booklet link straight to products and public sources', async ({
  page,
}) => {
  const external = async (selector: string) => {
    const link = page.locator(selector);
    await expect(link, selector).toHaveCount(1);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    return link;
  };

  await openConsole(page, '/projects/');
  await page.locator('.arcade-tile[aria-label="HealthQL"]').click();
  await expect(page.locator('.arcade-name')).toHaveText('HealthQL');
  await expect(
    await external(
      '.screen-arcade a.arcade-link[href="https://github.com/glisom/HealthQL"]',
    ),
  ).toBeVisible();
  await external(
    'details[data-booklet] a[href="https://github.com/glisom/HealthQL"]',
  );

  await openConsole(page, '/skills/');
  await expect(
    await external(
      '.screen-skills a.skill-node[href="https://github.com/glisom/skill-thief"]',
    ),
  ).toBeVisible();
  await external(
    'details[data-booklet] a[href="https://github.com/glisom/skill-thief"]',
  );
  // A private skill is listed but has nowhere public to go.
  await expect(
    page.locator('.skill-node[aria-label^="write-like-grant"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('a.skill-node[aria-label^="write-like-grant"]'),
  ).toHaveCount(0);
  await expect(
    page
      .locator('details[data-booklet] li')
      .filter({ hasText: 'write-like-grant' })
      .locator('a'),
  ).toHaveCount(0);

  // Apps and skills have no detail pages of their own.
  await expect(
    page.locator(
      'a[href^="/skills/"]:not([href="/skills/"]), a[href^="/projects/"]:not([href="/projects/"])',
    ),
  ).toHaveCount(0);
});
