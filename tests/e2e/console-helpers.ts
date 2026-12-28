import type { Page } from '@playwright/test';
import { expect } from './fixtures';

/** The addresses that render the Grant Boy console instead of a reading page. */
export const CONSOLE_PATHS = [
  '/',
  '/about/',
  '/blog/',
  '/projects/',
  '/skills/',
  '/404.html',
] as const;

export function isConsolePath(path: string): boolean {
  return (CONSOLE_PATHS as readonly string[]).includes(path);
}

/**
 * Load a console page and wait until its screen is showing. Reduced motion
 * skips the boot logo, so the cartridge's own screen is there straight away.
 */
export async function openConsole(page: Page, path: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await expect(page.locator('main.scene.is-ready')).toBeVisible();
  await expect(page.locator('[data-ui][class*="screen-"]')).toBeVisible();
}

/** The part of the address the console rewrites: path plus hash. */
export function address(page: Page): string {
  const url = new URL(page.url());
  return url.pathname + url.hash;
}
