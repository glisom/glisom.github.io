/** Each link opens the console with that cartridge already inserted. */
export const NAVIGATION = [
  { id: 'blog', label: 'Blog', href: '/blog/' },
  { id: 'projects', label: 'Apps', href: '/projects/' },
  { id: 'skills', label: 'AI skills', href: '/skills/' },
] as const;

export const ABOUT_LINK = {
  id: 'about',
  label: 'About',
  href: '/about/',
} as const;
