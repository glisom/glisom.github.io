export type CartId =
  'quest' | 'devlog' | 'arcade' | 'skills' | 'tennis' | 'stars' | 'link';

export interface CartMeta {
  id: CartId;
  /** The game's name, as printed on the cartridge label. */
  title: string;
  /** What it actually is, in plain words. */
  plain: string;
  /** The address that boots this cartridge. */
  path: string;
  blurb: string;
  /** Label colours: background, title text, and a second tone for the art panel. */
  label: { base: string; ink: string; panel: string };
  /** Arcade-style games get a title screen; content cartridges open straight to their list. */
  kind: 'game' | 'content';
}

export const CARTS: readonly CartMeta[] = [
  {
    id: 'quest',
    title: 'Grant Quest',
    plain: 'About me',
    path: '/about/',
    blurb: 'Walk around town and find out who Grant is.',
    label: { base: '#1c8250', ink: '#ffffff', panel: '#bff0cf' },
    kind: 'game',
  },
  {
    id: 'devlog',
    title: 'Dev Log',
    plain: 'Blog',
    path: '/blog/',
    blurb: 'Every post, newest first.',
    label: { base: '#2f6fde', ink: '#ffffff', panel: '#cfe0ff' },
    kind: 'content',
  },
  {
    id: 'arcade',
    title: 'App Arcade',
    plain: 'My apps',
    path: '/projects/',
    blurb: 'Apps and libraries Grant has built.',
    label: { base: '#d42a7f', ink: '#ffffff', panel: '#ffd0e6' },
    kind: 'content',
  },
  {
    id: 'skills',
    title: 'Skill Tree',
    plain: 'AI skills',
    path: '/skills/',
    blurb: 'Reusable instructions Grant wrote for AI tools.',
    label: { base: '#f28c28', ink: '#1b1640', panel: '#ffe2bf' },
    kind: 'content',
  },
  {
    id: 'tennis',
    title: 'Grant Slam Tennis',
    plain: 'Mini game',
    path: '/#tennis',
    blurb: 'A 3D court and three rivals. Win the Grant Slam.',
    label: { base: '#1d5fa8', ink: '#d7f037', panel: '#bfe0ff' },
    kind: 'game',
  },
  {
    id: 'stars',
    title: 'Star Shelf',
    plain: 'Reading',
    path: '/#reading',
    blurb: 'Three years of books, drawn as a night sky.',
    label: { base: '#1b1650', ink: '#ffe58a', panel: '#c9cffa' },
    kind: 'content',
  },
  {
    id: 'link',
    title: 'Link Cable',
    plain: 'Contact',
    path: '/#contact',
    blurb: 'GitHub, LinkedIn, email, and the rest.',
    label: { base: '#d03a2a', ink: '#ffffff', panel: '#ffd3cc' },
    kind: 'content',
  },
] as const;

export function cartById(id: string): CartMeta | undefined {
  return CARTS.find((cart) => cart.id === id);
}
