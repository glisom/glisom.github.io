import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { address, openConsole } from './console-helpers';
import { expect, test } from './fixtures';

type Listed = { id: string; title: string };
const reading = JSON.parse(
  readFileSync(new URL('../../src/data/reading.json', import.meta.url), 'utf8'),
) as { books: Listed[]; reading: Listed[] };

const POST_PATH = /^\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9_-]+\.html$/;

test('the system menu offers all seven cartridges with nothing in the slot', async ({
  page,
}) => {
  await openConsole(page, '/');

  await expect(page.locator('.screen-system button.system-row')).toHaveCount(7);
  await expect(page.locator('.system-row .system-title')).toHaveText([
    'Grant Quest',
    'Dev Log',
    'App Arcade',
    'Skill Tree',
    'Grant Slam Tennis',
    'Star Shelf',
    'Link Cable',
  ]);
  await expect(page.locator('[data-slot] [data-cart]')).toHaveCount(0);
  await expect(page.locator('li[data-bay] > [data-cart]')).toHaveCount(7);
});

test('clicking the Dev Log cartridge boots the blog, the d-pad moves through it, and Escape ejects', async ({
  page,
}) => {
  await openConsole(page, '/');

  await page.locator('[data-cart="devlog"]').click();
  const rows = page.locator('.screen-devlog a.devlog-row');
  await expect(rows).toHaveCount(23);
  expect(address(page)).toBe('/blog/');
  await expect(page).toHaveTitle('Dev Log: Blog | Grant Isom');
  await expect(
    page.locator('[data-slot] [data-cart="devlog"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(await rows.first().getAttribute('href')).toMatch(POST_PATH);

  await expect(rows.first()).toHaveClass(/\bis-selected\b/);
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toHaveClass(/\bis-selected\b/);
  await expect(rows.first()).not.toHaveClass(/\bis-selected\b/);

  await page.keyboard.press('Escape');
  await expect(page.locator('.screen-system button.system-row')).toHaveCount(7);
  expect(address(page)).toBe('/');
  await expect(
    page.locator('li[data-bay="devlog"] > [data-cart="devlog"]'),
  ).toHaveAttribute('aria-pressed', 'false');
});

test('a keyboard insert hands focus to the screen, each list is one tab stop, and Escape hands focus back', async ({
  page,
}) => {
  await openConsole(page, '/');
  const cartridge = page.locator('[data-cart="devlog"]');
  const rows = page.locator('a.devlog-row');
  const tabStops = page.locator('a.devlog-row[tabindex="0"]');

  await cartridge.focus();
  await page.keyboard.press('Enter');
  await expect(rows).toHaveCount(23);
  await expect(page.locator('[data-screen]')).toBeFocused();
  await expect(tabStops).toHaveCount(1);

  await page.keyboard.press('Tab');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await expect(rows.nth(1)).toHaveClass(/\bis-selected\b/);
  await expect(tabStops).toHaveCount(1);

  await page.keyboard.press('Escape');
  await expect(cartridge).toBeFocused();
  expect(address(page)).toBe('/');

  // Choosing Dev Log from the on-screen menu is a keyboard insert too.
  const menuRows = page.locator('button.system-row');
  await menuRows.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(menuRows.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rows).toHaveCount(23);
  await expect(page.locator('[data-screen]')).toBeFocused();
});

for (const { path, cart, screen, title } of [
  {
    path: '/projects/',
    cart: 'arcade',
    screen: '.screen-arcade',
    title: 'App Arcade: My apps | Grant Isom',
  },
  {
    path: '/#reading',
    cart: 'stars',
    screen: '.screen-stars',
    title: 'Star Shelf: Reading | Grant Isom',
  },
  {
    path: '/#contact',
    cart: 'link',
    screen: '.screen-link',
    title: 'Link Cable: Contact | Grant Isom',
  },
]) {
  test(`loading ${path} directly starts with its cartridge already in the slot`, async ({
    page,
  }) => {
    await openConsole(page, path);

    await expect(page.locator(`[data-ui]${screen}`)).toBeVisible();
    await expect(
      page.locator(`[data-slot] [data-cart="${cart}"]`),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator(`li[data-bay="${cart}"] > [data-cart]`),
    ).toHaveCount(0);
    await expect(page.locator('li[data-bay] > [data-cart]')).toHaveCount(6);
    await expect(page).toHaveTitle(title);
    expect(address(page)).toBe(path);
  });
}

test('the instruction booklet lists every post, and Escape closes it before it ejects', async ({
  page,
}) => {
  await openConsole(page, '/blog/');
  const booklet = page.locator('details[data-booklet]');

  await booklet.locator('summary').click();
  await expect(
    page.getByRole('heading', { name: 'Instruction booklet' }),
  ).toBeVisible();
  const postLinks = await booklet
    .locator('a[href]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
  expect(
    new Set(postLinks.filter((href) => POST_PATH.test(href))).size,
  ).toBeGreaterThanOrEqual(23);
  await expect(booklet.locator('a[href]').first()).toBeVisible();

  // The d-pad belongs to the page while the booklet is open.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('a.devlog-row').first()).toHaveClass(
    /\bis-selected\b/,
  );

  await page.keyboard.press('Escape');
  await expect(booklet).not.toHaveAttribute('open', '');
  await expect(page.locator('[data-slot] [data-cart="devlog"]')).toHaveCount(1);
  expect(address(page)).toBe('/blog/');

  await page.keyboard.press('Escape');
  await expect(page.locator('.screen-system button.system-row')).toHaveCount(7);
  expect(address(page)).toBe('/');
});

test('Star Shelf opens on a book being read now, and the booklet lists it first', async ({
  page,
}) => {
  await openConsole(page, '/#reading');
  const { books, reading: now } = reading;
  const newest = now.at(-1)!;

  // The rings come after every finished star, so the newest one is picked.
  await expect(page.locator('.stars-title')).toHaveText(newest.title);
  await expect(page.locator('.stars-when')).toHaveText('Reading now');
  await expect(page.locator('.stars-title')).toHaveAttribute(
    'href',
    `https://www.goodreads.com/book/show/${newest.id}`,
  );
  await expect(page.locator('.screen-stars [role=status]')).toHaveText(
    /Reading now\./,
  );
  // Only finished books are counted.
  await expect(page.locator('.stars-count')).toContainText(
    `${books.length} books`,
  );

  // Left steps back through the rings to the last book that was finished.
  await page.locator('[data-screen]').focus();
  for (let step = 0; step < now.length; step++)
    await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.stars-title')).toHaveText(books.at(-1)!.title);
  await expect(page.locator('.stars-when')).not.toHaveText('Reading now');

  const section = page.locator('details[data-booklet]');
  await section.locator('summary').click();
  const heading = section.getByRole('heading', { name: 'Reading now' });
  await expect(heading).toBeVisible();
  await expect(
    heading.locator('xpath=following-sibling::ul[1]/li'),
  ).toHaveCount(now.length);
  await expect(
    heading.locator('xpath=following-sibling::ul[1]/li[1]/a'),
  ).toHaveText(newest.title);
});

test.describe('zoom', () => {
  const zoomOf = (page: Page) =>
    page.locator('main.scene').getAttribute('data-zoom');

  test('zooming in grows the screen until it fills the window, and Escape backs out', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name === 'phone',
      'Zoom is for a mouse and a keyboard.',
    );
    await openConsole(page, '/');
    const scene = page.locator('main.scene');
    const zoomIn = page.getByRole('button', { name: 'Zoom in' });
    const zoomOut = page.getByRole('button', { name: 'Zoom out' });
    const screenBox = async () =>
      (await page.locator('[data-screen]').boundingBox())!;
    const scrolls = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth > window.innerWidth + 1 ||
          document.documentElement.scrollHeight > window.innerHeight + 1,
      );

    await expect(zoomOut).toHaveAttribute('aria-disabled', 'true');
    await expect(zoomIn).toHaveAttribute('aria-disabled', 'false');
    await expect(page.locator('.zoom-hint')).toBeHidden();
    const widths = [(await screenBox()).width];
    for (const level of ['1', '2', '3']) {
      await zoomIn.click();
      await expect(scene).toHaveAttribute('data-zoom', level);
      widths.push((await screenBox()).width);
      expect(await scrolls(), `zoom ${level} scrolls`).toBe(false);
    }
    for (let level = 1; level < widths.length; level += 1)
      expect(widths[level], `zoom ${level}`).toBeGreaterThan(
        widths[level - 1]!,
      );
    await expect(zoomIn).toHaveAttribute('aria-disabled', 'true');
    await expect(zoomOut).toHaveAttribute('aria-disabled', 'false');

    // All the way in, the screen fills the window and stays clear of the tools.
    const viewport = page.viewportSize()!;
    const box = await screenBox();
    const tools = (await page.locator('.scene-tools').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y).toBeGreaterThanOrEqual(tools.y + tools.height);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    expect(
      Math.max(box.width / viewport.width, box.height / viewport.height),
    ).toBeGreaterThan(0.85);
    const scale = await page
      .locator('[data-lcd]')
      .evaluate((lcd) => Number(getComputedStyle(lcd).getPropertyValue('--k')));
    expect(scale).toBeCloseTo(box.width / 240, 1);

    // With the buttons out of view, the keys are named beside the tools.
    const hint = page.locator('.zoom-hint');
    await expect(hint).toBeVisible();
    await expect(hint).toContainText('Esc backs out');
    const hintBox = (await hint.boundingBox())!;
    expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(box.y);
    expect(hintBox.x + hintBox.width).toBeLessThan(tools.x);

    // The shelf is put away, and the menu on the screen still loads a game.
    await expect(page.locator('.shelf')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await page.locator('.system-row', { hasText: 'Dev Log' }).click();
    await expect(page.locator('.screen-devlog a.devlog-row')).toHaveCount(23);

    // Escape backs out one thing at a time: the cartridge, then the zoom.
    await page.keyboard.press('Escape');
    await expect(page.locator('.screen-system')).toBeVisible();
    expect(await zoomOf(page)).toBe('3');
    await page.keyboard.press('Escape');
    await expect.poll(() => zoomOf(page)).toBeNull();
    await expect(page.locator('.shelf')).toBeVisible();
    expect((await screenBox()).width).toBeCloseTo(widths[0]!, 0);
  });

  test('the + and - keys zoom, the zoom is remembered, and the booklet still opens', async ({
    page,
  }) => {
    test.skip(
      test.info().project.name === 'phone',
      'Zoom is for a mouse and a keyboard.',
    );
    await openConsole(page, '/');
    const scene = page.locator('main.scene');

    await page.keyboard.press('+');
    await page.keyboard.press('=');
    await expect(scene).toHaveAttribute('data-zoom', '2');
    await expect(page.locator('[data-status]')).toHaveText(
      'Zoom 2 of 3. Close up on the screen.',
    );

    await page.reload();
    await expect(page.locator('main.scene.is-ready')).toBeVisible();
    await expect(scene).toHaveAttribute('data-zoom', '2');

    // The booklet lives in the footer, so opening it brings the page back.
    await page.evaluate(() => {
      window.location.hash = '#booklet';
    });
    const booklet = page.locator('details[data-booklet]');
    await expect(booklet).toHaveAttribute('open', '');
    await expect(
      page.getByRole('heading', { name: 'Instruction booklet' }),
    ).toBeVisible();
    await expect.poll(() => zoomOf(page)).toBeNull();
    await page.keyboard.press('Escape');
    await expect(booklet).not.toHaveAttribute('open', '');

    // The page came back for the booklet only: the saved zoom is untouched.
    await page.keyboard.press('+');
    await expect(scene).toHaveAttribute('data-zoom', '1');
    await page.keyboard.press('-');
    await page.keyboard.press('-');
    await expect.poll(() => zoomOf(page)).toBeNull();
    await expect(page.locator('[data-status]')).toHaveText(
      'Zoom off. The whole page is back.',
    );
  });

  test('a phone has no zoom', async ({ page }) => {
    test.skip(test.info().project.name !== 'phone');
    await openConsole(page, '/');

    await expect(page.locator('.zoom-tools')).toBeHidden();
    await page.keyboard.press('+');
    expect(await zoomOf(page)).toBeNull();
    await expect(page.locator('.shelf')).toBeVisible();
  });
});

test.describe('on a 375 by 812 phone', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });

  test('nothing scrolls sideways and tapping a cartridge inserts it', async ({
    page,
  }) => {
    const fitsWidth = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth + 1,
      );
    await openConsole(page, '/');
    expect(await fitsWidth()).toBe(true);

    // Link Cable starts off the right edge of the sideways-scrolling shelf.
    const cartridge = page.locator('[data-cart="link"]');
    await cartridge.tap();
    await expect(page.locator('.screen-link a.link-row')).toHaveCount(5);
    await expect(
      page.locator('[data-slot] [data-cart="link"]'),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(address(page)).toBe('/#contact');
    expect(await fitsWidth()).toBe(true);

    await cartridge.tap();
    await expect(page.locator('.screen-system button.system-row')).toHaveCount(
      7,
    );
    expect(address(page)).toBe('/');
    expect(await fitsWidth()).toBe(true);
  });

  test('a link chosen with the A button is followed when the finger lifts', async ({
    page,
  }) => {
    // One browser is enough, and this test has to sit still for five seconds.
    test.skip(test.info().project.name !== 'phone');
    await page.addInitScript(() => {
      const seen: string[] = [];
      Object.assign(window, { __seen: seen });
      const active = () => navigator.userActivation.isActive;
      const onButton = (event: Event) =>
        event.target instanceof Element && !!event.target.closest('[data-btn]');
      addEventListener(
        'pointerdown',
        (event) => onButton(event) && seen.push(`finger down, ${active()}`),
        true,
      );
      addEventListener(
        'pointerup',
        (event) => onButton(event) && seen.push('finger up'),
        true,
      );
      addEventListener(
        'click',
        (event) => {
          if (!(event.target instanceof Element)) return;
          if (!event.target.closest('a.link-row')) return;
          // Nothing needs to open: what counts is when the link was clicked.
          event.preventDefault();
          seen.push(`link clicked, ${active()}`);
        },
        true,
      );
    });
    await openConsole(page, '/#contact');
    await expect(page.locator('.screen-link a.link-row')).toHaveCount(5);
    const box = (await page.locator('[data-btn="a"]').boundingBox())!;
    const finger = {
      x: Math.round(box.x + box.width / 2),
      y: Math.round(box.y + box.height / 2),
    };

    // A browser follows a link from a script only while it is handling
    // something the user did. Playwright's own page scripts count as that for
    // five seconds, and its tap() arrives all at once. So wait the five
    // seconds out, then put the finger down and lift it as two events, the
    // way a real one arrives.
    await page.waitForTimeout(5_500);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [finger],
    });
    await page.waitForTimeout(150);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });

    // Down is not the user's doing yet (false); the link waits for the lift,
    // where it is (true) and the browser will follow it.
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __seen: string[] }).__seen),
      )
      .toEqual(['finger down, false', 'finger up', 'link clicked, true']);
  });

  test('holding a button plays instead of selecting text, and its hit area stays put', async ({
    page,
  }) => {
    await openConsole(page, '/');
    const selectable = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((element) => getComputedStyle(element).userSelect);
    // iOS picks the nearest selectable text, so the desk is off limits as well.
    for (const selector of [
      '[data-btn="a"] .cap',
      '[data-btn="up"]',
      '.gba-print--start',
      '.nameplate h1',
    ])
      expect(await selectable(selector), selector).toBe('none');
    // The booklet is for reading, and copying from.
    expect(await selectable('.booklet-pages')).toBe('text');

    const button = page.locator('[data-btn="a"]');
    const cap = button.locator('.cap');
    const resting = (await button.boundingBox())!;
    const restingCap = (await cap.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        {
          x: Math.round(resting.x + resting.width / 2),
          y: Math.round(resting.y + resting.height / 2),
        },
      ],
    });
    // Longer than a long press takes to open a menu.
    await page.waitForTimeout(900);
    await expect(button).toHaveClass(/is-down/);
    expect(await page.evaluate(() => String(getSelection()))).toBe('');
    // The cap sinks. The hole round it, which takes the press, does not move.
    expect((await cap.boundingBox())!.y).toBeGreaterThan(restingCap.y + 1);
    expect(await button.boundingBox()).toEqual(resting);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await expect(button).not.toHaveClass(/is-down/);
  });

  test('the folding console has two equal halves, a barrel hinge and the XP name', async ({
    page,
  }) => {
    await openConsole(page, '/');
    const box = async (selector: string) =>
      (await page.locator(selector).boundingBox())!;
    const gba = await box('.gba');
    const lid = await box('.sp-lid');
    const hinge = await box('.sp-hinge');
    const base = await box('.sp-base');
    const lens = await box('.gba-lens');

    // Folded shut, the base would cover the lid exactly.
    expect(Math.abs(lid.height - base.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(lid.width - base.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(lid.y - gba.y)).toBeLessThanOrEqual(1);
    expect(
      Math.abs(base.y + base.height - (gba.y + gba.height)),
    ).toBeLessThanOrEqual(1);

    // The hinge is a barrel about a tenth of the width thick, joining the two.
    expect(hinge.height / gba.width).toBeGreaterThan(0.08);
    expect(hinge.height / gba.width).toBeLessThan(0.13);
    expect(hinge.y).toBeLessThanOrEqual(lid.y + lid.height);
    expect(hinge.y + hinge.height).toBeGreaterThanOrEqual(base.y);
    expect(lens.y + lens.height).toBeLessThan(hinge.y);

    // Every control sits on the base, clear of the hinge.
    for (const selector of [
      '[data-dpad]',
      '[data-btn="a"]',
      '[data-btn="b"]',
      '[data-btn="start"]',
      '[data-btn="select"]',
      '[data-power]',
    ]) {
      const control = await box(selector);
      expect(control.y, selector).toBeGreaterThan(hinge.y + hinge.height);
      expect(control.y + control.height, selector).toBeLessThan(
        base.y + base.height,
      );
      expect(control.x, selector).toBeGreaterThan(base.x);
      expect(control.x + control.width, selector).toBeLessThan(
        base.x + base.width,
      );
    }

    await expect(page.locator('.gba-wordmark b')).toBeVisible();
    await expect(page.locator('.gba-wordmark')).toHaveText(
      /Grant Boy\s*Advance\s*XP/,
    );
  });

  test('the boot logo names the XP', async ({ page }) => {
    await page.goto('/#tennis');
    await expect(page.locator('.boot-advance')).toHaveText('ADVANCE XP');
  });
});

test('the whole console stays in the window as a phone folds, opens and turns', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'phone');
  await openConsole(page, '/');
  const devtools = await page.context().newCDPSession(page);

  // What an iPhone Duo gives a page, in Safari and from the home screen. iOS
  // keeps the camera's strip out of the page; one case has it as an inset.
  for (const [pose, width, height, folding, insets] of [
    ['closed', 382, 580, true, {}],
    ['closed, installed', 382, 678, true, { bottom: 34 }],
    ['closed, strip as an inset', 466, 678, true, { right: 84, bottom: 34 }],
    ['open', 951, 537, false, { bottom: 34 }],
    ['open, installed', 867, 669, false, { bottom: 34 }],
    ['open on its end, installed', 669, 951, true, { top: 84, bottom: 34 }],
    ['an ordinary phone on its side', 874, 402, false, { left: 62, right: 62 }],
  ] as const) {
    await page.setViewportSize({ width, height });
    const safe = { top: 0, right: 0, bottom: 0, left: 0, ...insets };
    await devtools.send('Emulation.setSafeAreaInsetsOverride', {
      insets: safe,
    });
    await expect(page.locator('.sp-hinge'), pose).toBeVisible({
      visible: folding,
    });
    await expect(async () => {
      const box = (await page.locator('.gba').boundingBox())!;
      expect(box.y, pose).toBeGreaterThanOrEqual(safe.top);
      expect(box.x, pose).toBeGreaterThanOrEqual(safe.left);
      expect(box.x + box.width, pose).toBeLessThanOrEqual(width - safe.right);
      expect(box.y + box.height, pose).toBeLessThanOrEqual(
        height - safe.bottom,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        pose,
      ).toBeLessThanOrEqual(width);
    }).toPass({ timeout: 5000 });
  }
});

test('only the folding console is called the XP', async ({ page }) => {
  test.skip(
    test.info().project.name === 'phone',
    'A phone gets the folding console.',
  );
  await page.goto('/#tennis');
  await expect(page.locator('.boot-advance')).toHaveText('ADVANCE');
  await expect(page.locator('.gba-wordmark b')).toBeHidden();
  await expect(page.locator('.gba-shell-sp')).toBeHidden();
});

/** The opacity of the light the screen throws on the console round it. */
function screenGlow(page: Page): Promise<string> {
  return page
    .locator('.gba-lens')
    .evaluate((lens) => getComputedStyle(lens, '::before').opacity);
}

test('by day the desk is yellow and the screen throws no light', async ({
  page,
}) => {
  await openConsole(page, '/');

  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe('rgb(255, 201, 60)');
  expect(
    await page
      .locator('.gba-lens')
      .evaluate((lens) => getComputedStyle(lens, '::before').content),
  ).toBe('none');
});

test.describe('when the browser asks for dark', () => {
  test.use({ colorScheme: 'dark' });

  test('the desk goes dark, the screen keeps its day colors, and its glow goes out with the power', async ({
    page,
  }) => {
    await openConsole(page, '/');

    expect(
      await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      ),
    ).toBe('rgb(13, 11, 36)');
    // Pale ink on the desk, the day's dark ink on the lit screen.
    await expect(page.locator('.nameplate h1')).toHaveCSS(
      'color',
      'rgb(239, 236, 255)',
    );
    await expect(page.locator('.lcd')).toHaveCSS('color', 'rgb(27, 22, 64)');
    await expect(page.locator('.lcd')).toHaveCSS(
      'background-color',
      'rgb(251, 251, 246)',
    );

    await expect.poll(() => screenGlow(page)).toBe('1');
    await page.locator('[data-power]').click();
    await expect(page.locator('[data-gba]')).toHaveClass(/is-off/);
    await expect.poll(() => screenGlow(page)).toBe('0');
    await page.locator('[data-power]').click();
    await expect.poll(() => screenGlow(page)).toBe('1');
  });

  test('the booklet and a post are pale ink on dark paper', async ({
    page,
  }) => {
    await openConsole(page, '/');
    await page.locator('details[data-booklet] > summary').click();
    await expect(page.locator('.booklet-pages')).toHaveCSS(
      'background-color',
      'rgb(23, 20, 47)',
    );
    await expect(page.locator('.booklet-pages')).toHaveCSS(
      'color',
      'rgb(239, 236, 255)',
    );

    await page.goto('/2026/09/01/vampire.html');
    await expect(page.locator('.site-frame')).toHaveCSS(
      'background-color',
      'rgb(23, 20, 47)',
    );
    await expect(page.locator('.article-masthead h1')).toHaveCSS(
      'color',
      'rgb(239, 236, 255)',
    );
  });
});

test.describe('the lid of the folding model', () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'phone',
      'Only a phone gets the folding console.',
    );
  });

  test('tapping the hinge shuts it, and tapping the lid opens it again', async ({
    page,
  }) => {
    await openConsole(page, '/about/');
    const gba = page.locator('[data-gba]');
    const power = page.locator('[data-power]');

    await page.getByRole('button', { name: 'Close the lid' }).tap();
    await expect(gba).toHaveClass(/\bis-folded\b/);
    await expect(page.locator('.sp-cover')).toBeVisible();
    await expect(page.locator('[data-status]')).toHaveText(
      'Lid closed. Game paused.',
    );
    await expect(power).toHaveAttribute('inert');

    await page.getByRole('button', { name: 'Open the lid' }).tap();
    await expect(gba).not.toHaveClass(/\bis-fold/);
    await expect(power).not.toHaveAttribute('inert');
    // The game is where it was left.
    await expect(page.locator('.screen-quest')).toBeVisible();
  });

  test('dragging the lid follows the finger, and it swings home from wherever it is let go', async ({
    page,
  }) => {
    await openConsole(page, '/');
    const gba = page.locator('[data-gba]');
    const box = (await gba.boundingBox())!;
    const x = box.x + box.width / 2;
    const fold = () =>
      gba.evaluate((node) => Number(node.style.getPropertyValue('--fold')));

    // A short pull from the top edge is not enough, so it falls back open.
    await page.mouse.move(x, box.y + 2);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height * 0.2, { steps: 4 });
    expect(await fold()).toBeGreaterThan(0.2);
    expect(await fold()).toBeLessThan(0.5);
    await page.waitForTimeout(120);
    await page.mouse.up();
    await expect(gba).not.toHaveClass(/\bis-fold/);

    await page.mouse.move(x, box.y + 2);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height * 0.55, { steps: 4 });
    await page.mouse.up();
    await expect(gba).toHaveClass(/\bis-folded\b/);
    expect(await fold()).toBe(1);

    // Up from the lid opens it, and the click a drag ends in does not shut it.
    const lid = (await page.locator('[data-fold]').boundingBox())!;
    await page.mouse.move(x, lid.y + lid.height * 0.9);
    await page.mouse.down();
    await page.mouse.move(x, lid.y - lid.height * 0.4, { steps: 4 });
    await page.mouse.up();
    await expect(gba).not.toHaveClass(/\bis-fold/);
  });

  test('loading a cartridge opens a shut lid', async ({ page }) => {
    await openConsole(page, '/');
    await page.getByRole('button', { name: 'Close the lid' }).tap();
    await page.locator('[data-cart="devlog"]').tap();
    await expect(page.locator('[data-gba]')).not.toHaveClass(/\bis-fold/);
    await expect(page.locator('.screen-devlog')).toBeVisible();
  });
});

test.describe('the espresso machine in Grant Quest', () => {
  test('is behind the coffee cart, and lets you out with B or a finished coffee', async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== 'desktop',
      'One walk across town is plenty.',
    );
    await openConsole(page, '/about/');
    await page.keyboard.press('Enter');
    await expect(page.locator('.quest-hud')).toBeVisible();

    // Run east along the road until the cart is due south, then down to it.
    const camera = () =>
      page
        .locator('.quest-labels')
        .evaluate(
          (node) => -new DOMMatrix(getComputedStyle(node).transform).m41,
        );
    const cart = 35 * 16 - 112;
    await page.keyboard.down('z');
    await page.keyboard.down('ArrowRight');
    await expect.poll(camera, { intervals: [10] }).toBeGreaterThan(cart - 50);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('z');
    await page.waitForTimeout(250);
    while ((await camera()) < cart) {
      await page.keyboard.press('ArrowRight', { delay: 30 });
      await page.waitForTimeout(220);
    }
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowDown');

    const brew = page.locator('.brew');
    const enter = async () => {
      await expect(async () => {
        await page.keyboard.press('x', { delay: 30 });
        await expect(brew).toBeVisible({ timeout: 150 });
      }).toPass();
    };
    await enter();
    await page.keyboard.press('z');
    await expect(brew).toHaveCount(0);
    await expect(page.locator('.quest-hud')).toBeVisible();

    await enter();
    /** Press the moment the caption turns green, from inside the page. */
    const onCue = () =>
      page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const look = () => {
              const ready =
                document.querySelector<HTMLElement>('.brew.is-ready');
              if (!ready) return requestAnimationFrame(look);
              ready.click();
              resolve();
            };
            look();
          }),
      );
    await brew.click();
    await onCue();
    await expect(brew).toHaveAttribute('data-stage', 'tamp');
    await onCue();
    await expect(brew).toHaveAttribute('data-stage', 'pull');
    await brew.click();
    await onCue();
    await expect(brew).toHaveAttribute('data-stage', 'done');
    await brew.click();
    await expect(brew).toHaveCount(0);
    await expect(page.locator('.quest-box')).toContainText(
      /A \d\d-second shot\. The barista nods\./,
    );
  });
});
