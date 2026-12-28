import { CARTS, cartById, type CartId, type CartMeta } from '../data/carts';
import { Chip } from './audio';
import { CART_FACTORIES } from './carts';
import { createGameOver } from './carts/gameover';
import { createSystemMenu } from './carts/system';
import { Input } from './input';
import type { Button, Cart, CartContext, GbaData } from './types';

const STEP = 1000 / 60;
const SHELLS = ['indigo', 'glacier', 'fuchsia', 'arctic', 'onyx'] as const;
const CHEAT: readonly Button[] = [
  'up',
  'up',
  'down',
  'down',
  'left',
  'right',
  'left',
  'right',
  'b',
  'a',
];
const SITE_TITLE = 'Grant Isom | Software Engineer · Applied AI';
/** What each zoom step shows, said aloud when it changes. */
const ZOOMS = [
  'Zoom off. The whole page is back.',
  'Zoom 1 of 3. The console fills the window.',
  'Zoom 2 of 3. Close up on the screen.',
  'Zoom 3 of 3. The screen fills the window.',
];

function query<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Grant Boy markup is missing ${selector}`);
  return element;
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(`grantboy:${key}`, value);
  } catch {
    // Private browsing can refuse storage; the setting just won't persist.
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(`grantboy:${key}`);
  } catch {
    return null;
  }
}

class GrantBoy {
  private readonly scene: HTMLElement;
  private readonly gba: HTMLElement;
  private readonly lcd: HTMLElement;
  private readonly ui: HTMLElement;
  private readonly boot: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly slot: HTMLElement;
  private readonly status: HTMLElement;
  private readonly booklet: HTMLDetailsElement;
  private readonly data: GbaData;
  private readonly sound = new Chip();
  private readonly input = new Input();
  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );
  private readonly compact = window.matchMedia(
    '(max-width: 760px) and (orientation: portrait)',
  );
  /** A touchscreen on its side, where the shelf is a scroll away: see scene.css. */
  private readonly sideways = window.matchMedia(
    '(orientation: landscape) and (max-height: 640px) and (pointer: coarse)',
  );
  private readonly finePointer = window.matchMedia('(pointer: fine)');

  private power = true;
  private inserted: CartId | null = null;
  private running: Cart | null = null;
  private bootTimer = 0;
  private bootedOnce = false;
  private last = 0;
  private lag = 0;
  private readonly recent: Button[] = [];
  private suppressClick = false;
  private zoom = 0;
  private zoomMove: Animation | null = null;
  /** The phone model's lid: 0 is open, 1 is shut, and it can rest nowhere else. */
  private fold = 0;
  private folded = false;
  private foldFrame = 0;

  constructor(scene: HTMLElement) {
    this.scene = scene;
    this.gba = query(scene, '[data-gba]');
    this.lcd = query(scene, '[data-lcd]');
    this.ui = query(scene, '[data-ui]');
    this.boot = query(scene, '[data-boot-layer]');
    this.canvas = query<HTMLCanvasElement>(scene, '[data-canvas]');
    this.g = this.canvas.getContext('2d')!;
    this.g.imageSmoothingEnabled = false;
    this.slot = query(scene, '[data-slot]');
    this.status = query(scene, '[data-status]');
    this.booklet = query<HTMLDetailsElement>(scene, '[data-booklet]');
    this.data = JSON.parse(
      query(document, '#gba-data').textContent ?? '{}',
    ) as GbaData;

    this.fitScreen();
    this.bindInput();
    this.bindCarts();
    this.bindTools();
    this.bindBooklet();
    this.bindTilt();
    this.bindFold();

    const shell = recall('shell');
    if (shell) this.setShell(shell);
    if (recall('gold') === '1') this.unlockGold(false);
    this.setMuted(recall('muted') === '1');
    this.restoreZoom();
    for (const media of [this.compact, this.finePointer])
      media.addEventListener('change', () => this.restoreZoom());

    const requested =
      scene.dataset.boot || this.cartFromHash(window.location.hash);
    const preload = requested ? cartById(requested) : undefined;
    if (preload) this.insert(preload.id, { instant: true });
    else if ('gameOver' in scene.dataset)
      this.run(createGameOver(() => this.showMenu()));
    else this.showMenu();
    scene.classList.add('is-ready');

    window.addEventListener('hashchange', () => {
      const cart = this.cartFromHash(window.location.hash);
      if (cart && cart !== this.inserted) this.insert(cart);
      this.openBookletFromHash();
    });
    this.openBookletFromHash();
    requestAnimationFrame((time) => this.frame(time));
  }

  // ----- screen -----------------------------------------------------------

  /** The LCD is authored at 240 by 160 CSS pixels and scaled to fit its bezel. */
  private fitScreen(): void {
    const screen = query(this.scene, '[data-screen]');
    const fit = () =>
      this.lcd.style.setProperty('--k', String(screen.clientWidth / 240));
    new ResizeObserver(fit).observe(screen);
    fit();
  }

  private clearScreen(): void {
    this.ui.replaceChildren();
    this.ui.className = 'lcd-ui';
    this.g.clearRect(0, 0, 240, 160);
  }

  // ----- lifecycle --------------------------------------------------------

  private context(): CartContext {
    return {
      ui: this.ui,
      canvas: this.canvas,
      g: this.g,
      data: this.data,
      sound: this.sound,
      held: (button) => this.input.held(button),
      swap: (cart) => this.insert(cart),
      quit: () => this.eject(),
      reducedMotion: this.reducedMotion.matches,
    };
  }

  private run(cart: Cart): void {
    this.stopRunning();
    this.clearScreen();
    this.running = cart;
    this.lcd.dataset.state = 'on';
    cart.start(this.context());
  }

  private stopRunning(): void {
    window.clearTimeout(this.bootTimer);
    this.boot.hidden = true;
    this.running?.stop();
    this.running = null;
  }

  private showMenu(): void {
    if (!this.power) return;
    this.run(createSystemMenu(CARTS, (id) => this.insert(id), this.bootedOnce));
    this.bootedOnce = true;
  }

  /** The logo drop. Any button skips it, and reduced-motion visitors never see it. */
  private bootThen(next: () => void, meta?: CartMeta): void {
    this.stopRunning();
    this.clearScreen();
    this.lcd.dataset.state = 'on';
    if (this.reducedMotion.matches) return next();

    const long = !this.bootedOnce;
    this.bootedOnce = true;
    this.boot.hidden = false;
    this.boot.dataset.length = long ? 'long' : 'short';
    this.boot.replaceChildren();
    const logo = document.createElement('p');
    logo.className = 'boot-logo';
    [...'GRANT BOY'].forEach((letter, index) => {
      const span = document.createElement('span');
      span.textContent = letter === ' ' ? '\u00a0' : letter;
      span.style.setProperty('--i', String(index));
      logo.append(span);
    });
    const advance = document.createElement('p');
    advance.className = 'boot-advance';
    // The folding model that phones get is the XP.
    advance.textContent = this.compact.matches ? 'ADVANCE XP' : 'ADVANCE';
    const loading = document.createElement('p');
    loading.className = 'boot-loading';
    loading.textContent = meta ? meta.title : 'grantisom.com';
    this.boot.append(logo, advance, loading);
    this.sound.play('boot');

    const finish = () => {
      this.boot.hidden = true;
      this.running = null;
      next();
    };
    this.running = {
      start: () => {},
      stop: () => window.clearTimeout(this.bootTimer),
      press: (_button, repeat) => {
        if (repeat) return;
        window.clearTimeout(this.bootTimer);
        finish();
      },
    };
    this.bootTimer = window.setTimeout(finish, long ? 2300 : 1100);
  }

  private startInserted(): void {
    const meta = this.inserted ? cartById(this.inserted) : undefined;
    const factory = meta ? CART_FACTORIES[meta.id] : undefined;
    if (!meta || !factory) return this.showMenu();
    this.bootThen(() => this.run(factory()), meta);
  }

  // ----- cartridges -------------------------------------------------------

  private cartElement(id: CartId): HTMLElement {
    return query(this.scene, `[data-cart="${id}"]`);
  }

  private cartFromHash(hash: string): CartId | undefined {
    const wanted = `/${hash}`;
    return CARTS.find((cart) => cart.path === wanted)?.id;
  }

  /** Move an element in the DOM but animate it from where it was on screen. */
  private glide(
    element: HTMLElement,
    move: () => void,
    via?: (first: DOMRect, last: DOMRect) => Keyframe[],
  ): void {
    const first = element.getBoundingClientRect();
    element.getAnimations().forEach((animation) => animation.cancel());
    // A drag leaves its offset on the element. It has been measured above, so
    // drop it before the move or it would carry over to the new parent.
    element.style.transform = '';
    element.classList.remove('is-dragging');
    move();
    if (this.reducedMotion.matches) return;
    const last = element.getBoundingClientRect();
    // Centre to centre, because that is the point the element scales around.
    const dx = first.left + first.width / 2 - (last.left + last.width / 2);
    const dy = first.top + first.height / 2 - (last.top + last.height / 2);
    const from = `translate(${dx}px, ${dy}px) scale(${first.height / last.height})`;
    element.animate(
      via
        ? [{ transform: from }, ...via(first, last), { transform: 'none' }]
        : [{ transform: from }, { transform: 'none' }],
      { duration: via ? 520 : 380, easing: 'cubic-bezier(.3,.9,.3,1)' },
    );
  }

  insert(id: CartId, options: { instant?: boolean } = {}): void {
    const meta = cartById(id);
    if (!meta) return;
    if (this.inserted === id) return;
    if (this.inserted) this.returnToShelf(this.inserted);
    if (this.folded) this.setFolded(false);
    if (!this.power) this.setPower(true, false);

    const element = this.cartElement(id);
    const screen = query(this.scene, '[data-screen]');
    // Focus on the cartridge, or on the menu row that picked it, is about to
    // lose its element.
    const hadFocus =
      document.activeElement === element ||
      screen.contains(document.activeElement);
    const place = () => {
      this.slot.append(element);
      element.classList.add('is-inserted');
    };
    if (options.instant) place();
    else {
      // Hover outside the slot first, then push in, so it reads as a cartridge
      // being seated and not a card sliding across the table.
      const outward = this.compact.matches ? 1 : -1;
      this.glide(element, place, (_first, last) => [
        {
          transform: `translate(0, ${outward * last.height * 0.55}px)`,
          offset: 0.62,
        },
      ]);
    }
    element.setAttribute('aria-label', `Eject ${meta.title}`);
    element.setAttribute('aria-pressed', 'true');
    // Moving the button drops keyboard focus. Send it to the screen, where
    // Enter is Start again and the next Tab reaches the game's own links.
    if (hadFocus) screen.focus({ preventScroll: true });
    this.inserted = id;
    this.scene.dataset.inserted = id;
    this.syncAddress(meta);
    this.announce(`${meta.title} inserted. ${meta.plain}.`);

    if (!options.instant) {
      this.sound.play('insert');
      this.thunk();
    }
    this.startInserted();
  }

  private returnToShelf(id: CartId): void {
    const meta = cartById(id)!;
    const element = this.cartElement(id);
    const bay = query(this.scene, `[data-bay="${id}"]`);
    const hadFocus = document.activeElement === element;
    this.glide(element, () => {
      bay.prepend(element);
      element.classList.remove('is-inserted');
    });
    if (hadFocus) element.focus({ preventScroll: true });
    element.setAttribute('aria-label', `Play ${meta.title}: ${meta.plain}`);
    element.setAttribute('aria-pressed', 'false');
  }

  eject(): void {
    if (!this.inserted) return;
    const meta = cartById(this.inserted)!;
    // The screen is about to be cleared; focus inside it follows the cartridge
    // back to the shelf.
    const screen = query(this.scene, '[data-screen]');
    const element = this.cartElement(this.inserted);
    const focusWasOnScreen = screen.contains(document.activeElement);
    this.stopRunning();
    this.returnToShelf(this.inserted);
    if (focusWasOnScreen) element.focus({ preventScroll: true });
    this.inserted = null;
    delete this.scene.dataset.inserted;
    this.sound.play('eject');
    this.syncAddress();
    this.announce(`${meta.title} ejected.`);
    if (this.power) this.showMenu();
    else this.clearScreen();
  }

  /** Keep the address shareable: /blog/ boots the blog cartridge on its own. */
  private syncAddress(meta?: CartMeta): void {
    const path = meta?.path ?? '/';
    const current = window.location.pathname + window.location.hash;
    if (current !== path) window.history.replaceState(null, '', path);
    document.title = meta
      ? `${meta.title}: ${meta.plain} | Grant Isom`
      : SITE_TITLE;
  }

  private thunk(delay = 300): void {
    if (this.reducedMotion.matches) return;
    this.gba.animate(
      [
        { translate: '0 0' },
        { translate: `0 ${this.compact.matches ? -5 : 7}px` },
        { translate: '0 0' },
      ],
      { duration: 240, delay, easing: 'ease-out', composite: 'add' },
    );
  }

  private announce(message: string): void {
    this.status.textContent = message;
  }

  private bindCarts(): void {
    for (const element of this.scene.querySelectorAll<HTMLElement>(
      '[data-cart]',
    )) {
      const id = element.dataset.cart as CartId;
      element.addEventListener('click', () => {
        if (this.suppressClick) return;
        this.sound.unlock();
        if (this.inserted === id) this.eject();
        else this.insert(id);
      });
      this.bindDrag(element, id);
    }
  }

  private bindDrag(element: HTMLElement, id: CartId): void {
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let dragging = false;
    let pointer: number | null = null;

    const overConsole = (x: number, y: number) => {
      const box = this.gba.getBoundingClientRect();
      const reach = 70;
      return (
        x > box.left - reach &&
        x < box.right + reach &&
        y > box.top - reach &&
        y < box.bottom + reach
      );
    };

    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      // On phones the shelf scrolls, so a finger drag belongs to the scroll.
      // Tapping still inserts.
      const scrolls = this.compact.matches || this.sideways.matches;
      if (event.pointerType === 'touch' && scrolls) return;
      pointer = event.pointerId;
      startX = lastX = event.clientX;
      startY = event.clientY;
      dragging = false;
      // Capture now, not once the drag starts: a fast flick can leave the
      // cartridge before its first pointermove, and that move must still land here.
      element.setPointerCapture(event.pointerId);
    });

    element.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        dragging = true;
        element.getAnimations().forEach((animation) => animation.cancel());
        element.classList.add('is-dragging');
        this.sound.unlock();
      }
      // Lean into the direction of travel, like a card held by one corner.
      const lean = Math.max(-14, Math.min(14, (event.clientX - lastX) * 1.4));
      lastX = event.clientX;
      element.style.transform = `translate(${dx}px, ${dy}px) rotate(${lean}deg) scale(1.08)`;
      const wasInserted = this.inserted === id;
      this.gba.classList.toggle(
        'is-armed',
        !wasInserted && overConsole(event.clientX, event.clientY),
      );
    });

    const drop = (event: PointerEvent, cancelled = false) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      if (!dragging) return;
      dragging = false;
      this.gba.classList.remove('is-armed');
      // The click that follows this pointerup must not also toggle the cartridge.
      this.suppressClick = true;
      window.setTimeout(() => (this.suppressClick = false), 0);

      // A drag the browser took away (a system gesture, a stray palm) ends
      // wherever it likes, so it only ever snaps back.
      if (!cancelled) {
        const wasInserted = this.inserted === id;
        const onConsole = overConsole(event.clientX, event.clientY);
        if (!wasInserted && onConsole) return this.insert(id);
        if (wasInserted && !onConsole) return this.eject();
      }

      const from = element.style.transform;
      element.style.transform = '';
      element.classList.remove('is-dragging');
      if (!this.reducedMotion.matches)
        element.animate([{ transform: from }, { transform: 'none' }], {
          duration: 420,
          easing: 'cubic-bezier(.2,1.4,.4,1)',
        });
    };
    element.addEventListener('pointerup', (event) => drop(event));
    element.addEventListener('pointercancel', (event) => drop(event, true));
  }

  // ----- controls ---------------------------------------------------------

  private bindInput(): void {
    const { input } = this;
    input.accepts = (event) => {
      const target = event.target as HTMLElement | null;
      if (!target || !this.power || this.folded) return false;
      if (this.booklet.open) return false;
      if (target.closest('input, textarea, select')) return false;
      // Space and Enter must still activate whatever has keyboard focus.
      const activates = event.code === 'Space' || event.code === 'Enter';
      if (activates && target.closest('a, button, summary')) return false;
      return true;
    };
    input.onChange = (button, held) => {
      this.scene
        .querySelector(`[data-btn="${button}"]`)
        ?.classList.toggle('is-down', held);
      if (['up', 'down', 'left', 'right'].includes(button)) {
        const pad = query(this.scene, '[data-dpad]');
        if (held) pad.dataset.lean = button;
        else if (pad.dataset.lean === button) delete pad.dataset.lean;
      }
    };
    input.onPress = (button, repeat) => {
      this.sound.unlock();
      if (!this.power || this.folded) return;
      // The press that completes the cheat code belongs to the code, not the game.
      if (!repeat && this.trackCheat(button)) return;
      this.running?.press?.(button, repeat);
    };
    input.onRelease = (button) => this.running?.release?.(button);
    // A touch browser refuses to start sound while the finger is still down.
    input.onLift = () => this.sound.unlock();
    input.bindKeyboard();
    input.bindButtons(this.gba);

    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape' || this.booklet.open) return;
      // Escape backs out one thing at a time: the cartridge, then the zoom.
      if (this.inserted) this.eject();
      else if (this.zoom) this.setZoom(0);
    });
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (this.booklet.open || !this.canZoom()) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;
      const step =
        event.key === '+' || event.key === '='
          ? 1
          : event.key === '-' || event.key === '_'
            ? -1
            : 0;
      if (!step) return;
      event.preventDefault();
      this.sound.unlock();
      this.setZoom(this.zoom + step);
    });
  }

  /** True when this press completes the cheat code. */
  private trackCheat(button: Button): boolean {
    // Compare the last few presses as a whole, so an extra Up at the start
    // (Up, Up, Up, Down...) still counts.
    this.recent.push(button);
    if (this.recent.length > CHEAT.length) this.recent.shift();
    if (this.recent.length < CHEAT.length) return false;
    if (CHEAT.some((expected, index) => expected !== this.recent[index]))
      return false;
    this.recent.length = 0;
    this.unlockGold(true);
    return true;
  }

  private unlockGold(celebrate: boolean): void {
    const swatch = this.scene.querySelector<HTMLElement>(
      '[data-shell-pick="gold"]',
    );
    if (swatch) swatch.hidden = false;
    remember('gold', '1');
    if (!celebrate) return;
    this.setShell('gold');
    this.sound.play('win');
    this.announce('Cheat code accepted. Gold edition unlocked.');
    this.scene.classList.add('is-cheating');
    window.setTimeout(() => this.scene.classList.remove('is-cheating'), 2600);
  }

  private setShell(name: string): void {
    const known = [...SHELLS, 'gold'] as readonly string[];
    if (!known.includes(name)) return;
    this.scene.dataset.shell = name;
    remember('shell', name);
    for (const swatch of this.scene.querySelectorAll<HTMLElement>(
      '[data-shell-pick]',
    ))
      swatch.setAttribute(
        'aria-pressed',
        String(swatch.dataset.shellPick === name),
      );
  }

  // ----- zoom --------------------------------------------------------------

  /** Zooming hides the buttons, so it is only for a mouse and a keyboard. */
  private canZoom(): boolean {
    return this.finePointer.matches && !this.compact.matches;
  }

  private restoreZoom(): void {
    this.setZoom(Number(recall('zoom')) || 0, { quiet: true, save: false });
  }

  /**
   * 0 is the page as it loads; 1 to 3 move in on the console (the sizes are
   * in scene.css). The stage is laid out at its new size straight away and
   * then animated from where it was, so the screen is sharp when it lands.
   */
  private setZoom(level: number, { quiet = false, save = true } = {}): void {
    const next = this.canZoom()
      ? Math.max(0, Math.min(ZOOMS.length - 1, Math.round(level) || 0))
      : 0;
    const screen = query(this.scene, '[data-screen]');
    const stage = query(this.scene, '.stage');
    const before = screen.getBoundingClientRect();
    const changed = next !== this.zoom;
    const closer = next > this.zoom;
    this.zoomMove?.cancel();
    this.zoom = next;
    if (next) this.scene.dataset.zoom = String(next);
    else delete this.scene.dataset.zoom;
    for (const button of this.scene.querySelectorAll<HTMLElement>(
      '[data-zoom-step]',
    )) {
      const end = button.dataset.zoomStep === '1' ? ZOOMS.length - 1 : 0;
      button.setAttribute('aria-disabled', String(next === end));
    }
    if (save) remember('zoom', String(next));
    if (!changed || quiet) return;

    this.announce(ZOOMS[next]!);
    this.sound.play(closer ? 'select' : 'back');
    if (this.reducedMotion.matches) return;
    const after = screen.getBoundingClientRect();
    if (!before.width || !after.width) return;
    const box = stage.getBoundingClientRect();
    const centre = (rect: DOMRect) => ({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    const from = centre(before);
    const to = centre(after);
    stage.style.transformOrigin = `${to.x - box.left}px ${to.y - box.top}px`;
    this.scene.classList.add('is-zooming');
    const move = stage.animate(
      [
        {
          transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${before.width / after.width})`,
        },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    this.zoomMove = move;
    const settle = () => {
      if (this.zoomMove !== move) return;
      this.zoomMove = null;
      this.scene.classList.remove('is-zooming');
      stage.style.transformOrigin = '';
    };
    move.finished.then(settle, settle);
  }

  // ----- the folding lid ----------------------------------------------------

  private paintFold(fold: number): void {
    this.fold = fold;
    this.gba.style.setProperty('--fold', fold.toFixed(4));
    this.gba.classList.toggle('is-folding', fold > 0 && fold < 1);
  }

  /** Swing the lid the rest of the way from wherever it is now. */
  private setFolded(shut: boolean, instant = false): void {
    const changed = shut !== this.folded;
    this.folded = shut;
    this.gba.classList.toggle('is-folded', shut);
    const button = query(this.scene, '[data-fold]');
    button.setAttribute('aria-label', shut ? 'Open the lid' : 'Close the lid');
    if (shut) {
      this.input.releaseAll();
      // Everything under the lid is out of reach, so focus cannot stay there.
      const active = document.activeElement;
      if (this.gba.contains(active) && !this.slot.contains(active))
        button.focus({ preventScroll: true });
    }
    for (const part of this.gba.children)
      if (part !== button && part !== this.slot)
        part.toggleAttribute('inert', shut);
    if (changed) this.announce(shut ? 'Lid closed. Game paused.' : 'Lid open.');

    cancelAnimationFrame(this.foldFrame);
    const from = this.fold;
    const to = shut ? 1 : 0;
    const land = () => {
      this.paintFold(to);
      if (!changed) return;
      this.sound.play(shut ? 'insert' : 'select');
      if (shut) this.thunk(0);
    };
    if (instant || this.reducedMotion.matches || from === to) return land();
    const length = 160 + 380 * Math.abs(to - from);
    let start = 0;
    const swing = (time: number) => {
      start ||= time;
      const t = Math.min(1, (time - start) / length);
      if (t === 1) return land();
      // It falls shut and clicks; it opens briskly and settles.
      const eased = shut ? t * t * (2 - t) : 1 - (1 - t) ** 3;
      this.paintFold(from + (to - from) * eased);
      this.foldFrame = requestAnimationFrame(swing);
    };
    this.foldFrame = requestAnimationFrame(swing);
  }

  /** Tap the hinge to fold the phone model, or drag its lid; the same to open. */
  private bindFold(): void {
    const button = query(this.scene, '[data-fold]');
    const grip = query(this.scene, '[data-fold-grip]');
    let pointer: number | null = null;
    let startY = 0;
    let startFold = 0;
    let lastY = 0;
    let lastTime = 0;
    let speed = 0;
    let dragging = false;
    let dragged = false;

    button.addEventListener('click', () => {
      // The click that ends a drag is not a tap.
      if (dragged) {
        dragged = false;
        return;
      }
      this.sound.unlock();
      this.setFolded(!this.folded);
    });

    for (const handle of [button, grip]) {
      handle.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || pointer !== null) return;
        pointer = event.pointerId;
        startY = lastY = event.clientY;
        lastTime = event.timeStamp;
        startFold = this.fold;
        speed = 0;
        dragging = dragged = false;
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove', (event) => {
        if (event.pointerId !== pointer) return;
        const dy = event.clientY - startY;
        if (!dragging) {
          if (Math.abs(dy) < 7) return;
          dragging = true;
          cancelAnimationFrame(this.foldFrame);
          this.sound.unlock();
        }
        const elapsed = event.timeStamp - lastTime;
        if (elapsed > 0) speed = (event.clientY - lastY) / elapsed;
        lastY = event.clientY;
        lastTime = event.timeStamp;
        // The lid's edge travels most of the console's height, end to end.
        const travel = this.gba.offsetHeight * 0.62;
        this.paintFold(Math.max(0, Math.min(1, startFold + dy / travel)));
      });
      const drop = (event: PointerEvent, cancelled = false) => {
        if (event.pointerId !== pointer) return;
        pointer = null;
        if (!dragging) return;
        dragging = false;
        dragged = handle === button;
        // The click comes straight after the lift, or, after a long drag, never.
        window.setTimeout(() => (dragged = false), 0);
        const flick = Math.abs(speed) > 0.45 && event.timeStamp - lastTime < 80;
        this.setFolded(
          cancelled ? this.folded : flick ? speed > 0 : this.fold > 0.5,
        );
      };
      handle.addEventListener('pointerup', (event) => drop(event));
      handle.addEventListener('pointercancel', (event) => drop(event, true));
    }

    // Turned on its side the console is the one-piece model, which has no lid.
    this.compact.addEventListener('change', () => {
      if (!this.compact.matches) this.setFolded(false, true);
    });
  }

  private setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
    remember('muted', muted ? '1' : '0');
    const toggle = query(this.scene, '[data-sound]');
    toggle.setAttribute('aria-pressed', String(!muted));
    toggle.setAttribute(
      'aria-label',
      muted ? 'Turn sound on' : 'Turn sound off',
    );
  }

  private setPower(on: boolean, restart = true): void {
    this.power = on;
    this.sound.play('power');
    query(this.scene, '[data-power]').setAttribute('aria-pressed', String(on));
    this.gba.classList.toggle('is-off', !on);
    if (!on) {
      this.input.releaseAll();
      this.stopRunning();
      this.clearScreen();
      this.lcd.dataset.state = 'off';
      this.bootedOnce = false;
      this.announce('Power off.');
      return;
    }
    this.announce('Power on.');
    if (!restart) return;
    if (this.inserted) this.startInserted();
    else this.bootThen(() => this.showMenu());
  }

  private bindTools(): void {
    for (const swatch of this.scene.querySelectorAll<HTMLElement>(
      '[data-shell-pick]',
    ))
      swatch.addEventListener('click', () => {
        this.sound.unlock();
        this.setShell(swatch.dataset.shellPick!);
        this.sound.play('move');
      });
    query(this.scene, '[data-sound]').addEventListener('click', () => {
      const muted =
        query(this.scene, '[data-sound]').getAttribute('aria-pressed') ===
        'true';
      this.sound.unlock();
      this.setMuted(muted);
      this.sound.play('select');
    });
    query(this.scene, '[data-power]').addEventListener('click', () => {
      this.sound.unlock();
      this.setPower(!this.power);
    });
    for (const button of this.scene.querySelectorAll<HTMLElement>(
      '[data-zoom-step]',
    ))
      button.addEventListener('click', () => {
        this.sound.unlock();
        this.setZoom(this.zoom + Number(button.dataset.zoomStep));
      });
    // A mouse click leaves focus on the control it hit, and Space or Enter
    // would then press that control again (power off mid-rally) instead of
    // reaching the game. Keyboard activation keeps its focus.
    this.scene.addEventListener('click', (event) => {
      if (event.detail === 0) return;
      const control = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-btn], [data-power], [data-sound], [data-shell-pick], [data-zoom-step]',
      );
      if (control && control === document.activeElement) control.blur();
    });
  }

  /** The skip link and any #booklet address open the plain list straight away. */
  private openBookletFromHash(): void {
    if (!window.location.hash.startsWith('#booklet')) return;
    const { booklet } = this;
    // The booklet lives in the footer, which a zoomed page puts away.
    if (this.zoom) this.setZoom(0, { quiet: true, save: false });
    booklet.open = true;
    booklet.querySelector('summary')?.focus();
  }

  private bindBooklet(): void {
    const { booklet } = this;
    booklet.addEventListener('toggle', () => {
      document.documentElement.classList.toggle('has-booklet', booklet.open);
      if (booklet.open) this.input.releaseAll();
    });
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape' || !booklet.open) return;
      booklet.open = false;
      booklet.querySelector('summary')?.focus();
    });
  }

  /** A few degrees of tilt toward the pointer makes the console feel like an object. */
  private bindTilt(): void {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      return;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let ticking = false;
    const ease = () => {
      x += (targetX - x) * 0.12;
      y += (targetY - y) * 0.12;
      this.gba.style.setProperty('--tilt-x', `${(-y * 5).toFixed(2)}deg`);
      this.gba.style.setProperty('--tilt-y', `${(x * 7).toFixed(2)}deg`);
      this.gba.style.setProperty('--glare', `${(50 + x * 40).toFixed(1)}%`);
      ticking = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002;
      if (ticking) requestAnimationFrame(ease);
    };
    window.addEventListener('pointermove', (event) => {
      if (this.reducedMotion.matches) return;
      targetX = (event.clientX / window.innerWidth) * 2 - 1;
      targetY = (event.clientY / window.innerHeight) * 2 - 1;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(ease);
      }
    });
  }

  // ----- loop -------------------------------------------------------------

  /**
   * Game logic advances in fixed 60 Hz steps so a 120 Hz display does not run
   * the games at double speed; drawing happens once per displayed frame.
   */
  private frame(time: number): void {
    // Ask for the next frame first, so one bad frame cannot stop the console.
    requestAnimationFrame((next) => this.frame(next));
    const elapsed = Math.min(100, time - (this.last || time));
    this.last = time;
    // The booklet covers the screen: the game waits and a gamepad does nothing.
    // A shut lid does the same.
    if (this.booklet.open || this.fold === 1) return;
    this.input.pollGamepads();
    const cart = this.running;
    if (cart && this.power) {
      this.lag += elapsed;
      while (this.lag >= STEP) {
        cart.update?.();
        this.lag -= STEP;
      }
      cart.draw?.();
    }
  }
}

const scene = document.querySelector<HTMLElement>('[data-grant-boy]');
if (scene) new GrantBoy(scene);
