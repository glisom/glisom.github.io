import type { CartId } from '../data/carts';

export type Button =
  'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select' | 'l' | 'r';

export interface PostEntry {
  title: string;
  href: string;
  date: string;
  kind: string;
  summary: string;
}

export interface AppEntry {
  id: string;
  title: string;
  summary: string;
  status: string;
  platform: string;
  links: { label: string; href: string }[];
}

export interface SkillEntry {
  id: string;
  title: string;
  summary: string;
  tools: string[];
  /** Missing when the skill is private. */
  href?: string;
}

export interface SocialEntry {
  id: string;
  label: string;
  href: string;
}

/** A book I finished, from my Goodreads export. */
export interface BookEntry {
  /** Its Goodreads id. */
  id: string;
  title: string;
  author: string;
  series?: string;
  /** Its place in the series. */
  number?: number;
  pages: number;
  /** My rating out of 5; 0 means I did not rate it. */
  rating: number;
  /** The day I finished it, as YYYY-MM-DD. */
  read: string;
  /** The year it first came out. */
  published: number;
}

/** A book I am reading now: no finish date and no rating yet. */
export interface CurrentBook {
  /** Its Goodreads id. */
  id: string;
  title: string;
  author: string;
  series?: string;
  /** Its place in the series. */
  number?: number;
  pages: number;
  /** The year it first came out. */
  published: number;
  /** The day the list was made, as YYYY-MM-DD: I was reading it then. */
  asOf: string;
}

/** Everything the cartridges show, serialised into the page at build time. */
export interface GbaData {
  posts: PostEntry[];
  apps: AppEntry[];
  skills: SkillEntry[];
  socials: SocialEntry[];
  books: BookEntry[];
  reading: CurrentBook[];
}

export interface Sound {
  /** One-shot effect by name. */
  play(name: SoundName): void;
}

export type SoundName =
  | 'move'
  | 'select'
  | 'back'
  | 'blip'
  | 'insert'
  | 'eject'
  | 'boot'
  | 'power'
  | 'hit'
  | 'bounce'
  | 'point'
  | 'lose'
  | 'win'
  | 'star'
  | 'cheer'
  | 'call'
  | 'step'
  | 'error';

/** What the console hands a cartridge when it starts. */
export interface CartContext {
  /** DOM layer above the canvas, 240 by 160 CSS pixels. Text and links go here. */
  ui: HTMLElement;
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  data: GbaData;
  sound: Sound;
  held(button: Button): boolean;
  /** Eject this cartridge and load another one. */
  swap(cart: CartId): void;
  /** Eject and return to the system menu. */
  quit(): void;
  reducedMotion: boolean;
}

export interface Cart {
  start(context: CartContext): void;
  stop(): void;
  /** `repeat` is true for held d-pad auto-repeat, which menus want and games ignore. */
  press?(button: Button, repeat: boolean): void;
  release?(button: Button): void;
  /** Called 60 times a second regardless of the display's refresh rate. */
  update?(): void;
  draw?(): void;
}

export type CartFactory = () => Cart;
