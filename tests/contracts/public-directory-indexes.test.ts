import { describe, expect, it } from 'vitest';
import {
  PUBLIC_DIR,
  resolvePublicIndex,
} from '../../src/lib/dev/public-directory-indexes';

describe('folders under public/ open in the dev server as they do when live', () => {
  it('serves each Math Run page at its folder address', () => {
    for (const folder of [
      '/math-run/',
      '/math-run/privacy/',
      '/math-run/support/',
    ])
      expect(resolvePublicIndex(PUBLIC_DIR, folder), folder).toEqual({
        kind: 'serve',
        url: `${folder}index.html`,
      });
  });

  it('sends an address without its closing slash to the one with it', () => {
    // The landing page links to `support/` and `style.css` relatively.
    expect(resolvePublicIndex(PUBLIC_DIR, '/math-run')).toEqual({
      kind: 'redirect',
      location: '/math-run/',
    });
    expect(resolvePublicIndex(PUBLIC_DIR, '/math-run/support')).toEqual({
      kind: 'redirect',
      location: '/math-run/support/',
    });
  });

  it('keeps the query string on both', () => {
    expect(resolvePublicIndex(PUBLIC_DIR, '/math-run/?ct=site')).toEqual({
      kind: 'serve',
      url: '/math-run/index.html?ct=site',
    });
    expect(resolvePublicIndex(PUBLIC_DIR, '/math-run?ct=site')).toEqual({
      kind: 'redirect',
      location: '/math-run/?ct=site',
    });
  });

  it("leaves the site's own routes, plain files and missing folders alone", () => {
    for (const address of [
      '/',
      '/blog/',
      '/projects/',
      '/math-run/index.html',
      '/math-run/style.css',
      '/math-run/img/',
      '/math-run/nope/',
      '/no-such-page/',
    ])
      expect(resolvePublicIndex(PUBLIC_DIR, address), address).toBeNull();
  });

  it('never reaches outside public/', () => {
    for (const address of [
      '/../',
      '/%2e%2e/%2e%2e/',
      '/math-run/%2e%2e/%2e%2e/src/',
      '/%E0%A4%A/',
    ])
      expect(resolvePublicIndex(PUBLIC_DIR, address), address).toBeNull();
  });
});
