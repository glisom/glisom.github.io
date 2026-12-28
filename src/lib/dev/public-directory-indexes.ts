import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

export type PublicIndex =
  { kind: 'serve'; url: string } | { kind: 'redirect'; location: string };

function isFile(file: string): boolean {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

/**
 * Where a request for a folder under `public/` should go. GitHub Pages serves
 * `public/math-run/index.html` at `/math-run/` and sends `/math-run` there,
 * which the page's relative links depend on. The dev server only knows the
 * file by its full name, so without this those addresses reach the 404 page.
 */
export function resolvePublicIndex(
  publicDir: string,
  requestUrl: string,
): PublicIndex | null {
  const { pathname, search } = new URL(requestUrl, 'http://localhost');
  // The home page is always the site's own route.
  if (pathname === '/') return null;
  let folder: string;
  try {
    folder = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const root = path.resolve(publicDir);
  const file = path.resolve(root, `.${folder}`, 'index.html');
  if (!file.startsWith(root + path.sep) || !isFile(file)) return null;
  if (!pathname.endsWith('/'))
    return { kind: 'redirect', location: `${pathname}/${search}` };
  return { kind: 'serve', url: `${pathname}index.html${search}` };
}

/** Makes `astro dev` open folders under `public/` the way the live site does. */
export default function publicDirectoryIndexes(): AstroIntegration {
  return {
    name: 'public-directory-indexes',
    hooks: {
      'astro:server:setup': ({ server }) => {
        const publicDir = server.config.publicDir;
        server.middlewares.use((request, response, next) => {
          const asked = request.method === 'GET' || request.method === 'HEAD';
          const found =
            asked && request.url
              ? resolvePublicIndex(publicDir, request.url)
              : null;
          if (!found) return next();
          if (found.kind === 'redirect') {
            response.statusCode = 302;
            response.setHeader('Location', found.location);
            response.end();
            return;
          }
          // The dev server's own static handler sends the file from here.
          request.url = found.url;
          next();
        });
      },
    },
  };
}

/** The repository's `public/` folder, for callers outside a running server. */
export const PUBLIC_DIR = fileURLToPath(
  new URL('../../../public/', import.meta.url),
);
