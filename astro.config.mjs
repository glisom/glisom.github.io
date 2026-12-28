import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';
import publicDirectoryIndexes from './src/lib/dev/public-directory-indexes.ts';
import preservedHeadingIds from './src/lib/markdown/preserved-heading-ids.ts';

export default defineConfig({
  site: 'https://grantisom.com',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'preserve' },
  markdown: {
    remarkPlugins: [preservedHeadingIds],
    shikiConfig: { theme: 'css-variables' },
  },
  integrations: [mdx(), publicDirectoryIndexes()],
});
