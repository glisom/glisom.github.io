import { INK, Pix } from '../pix';

/**
 * The espresso bar behind the coffee cart, drawn from photos of a cherry red
 * Fellow Espresso Series 1: a black glass strip with the round screen and dial,
 * a big chrome group head, a wooden handle, and a deep perforated tray.
 */

/** The round screen, which doubles as every gauge in the game. */
export const SCREEN = { x: 98, y: 58, r: 15 } as const;
/** Where the coffee leaves the spout, and where the cup stands. */
export const SPOUT = { x: 158, y: 63 } as const;
export const CUP = { x: 146, y: 86, w: 24, h: 24 } as const;
/** The mouth of the grinder. */
export const CHUTE = { x: 35, y: 79 } as const;

const CHROME = [
  '#8d95ad',
  '#c4cbdc',
  '#ffffff',
  '#eef2fb',
  '#aab3c9',
  '#5b6178',
  '#3f4459',
  '#767e96',
  '#c4cbdc',
  '#ffffff',
  '#c4cbdc',
  '#767e96',
] as const;

/** A polished cylinder: vertical bands of light and dark, edge to edge. */
function chrome(pix: Pix, x: number, y: number, w: number, h: number): void {
  for (let i = 0; i < w; i++)
    pix.rect(x + i, y, 1, h, CHROME[Math.floor((i / w) * CHROME.length)]!);
}

/** Everything that never moves. */
export function bar(): Pix {
  const pix = new Pix(240, 160);

  // A tiled café wall over a wooden counter.
  pix.rect(0, 0, 240, 160, '#8fd3c4');
  for (let y = 0; y < 106; y += 9) {
    pix.rect(0, y, 240, 1, '#7bc2b2');
    for (let x = (y / 9) % 2 ? 0 : 10; x < 240; x += 20)
      pix.rect(x, y, 1, 9, '#7bc2b2');
  }
  pix.rect(0, 102, 240, 58, '#c08a52');
  pix.rect(0, 102, 240, 1, INK).rect(0, 103, 240, 2, '#e0b07a');
  for (let y = 112; y < 160; y += 11)
    pix
      .rect(0, y, 240, 1, '#a87440')
      .rect((y * 7) % 190, y + 5, 34, 1, '#a87440');

  grinder(pix);

  // The shell: one red sheet wrapped round a black body.
  pix.rect(75, 26, 134, 86, INK);
  pix.rect(76, 27, 132, 84, '#d42a35');
  pix.rect(76, 27, 1, 84, '#f2656c').rect(76, 27, 132, 1, '#f2656c');
  pix.rect(206, 28, 2, 83, '#a11a28');
  pix.set(75, 26, '#8fd3c4').set(208, 26, '#8fd3c4');
  // The top deck, with three flat buttons along its front.
  pix.rect(79, 30, 126, 6, '#4b4d5c').rect(79, 30, 126, 1, '#686b7d');
  for (const x of [91, 103, 115]) pix.rect(x, 31, 1, 5, '#2b2b36');
  for (const x of [85, 97, 109]) pix.rect(x - 1, 33, 2, 1, '#c4cbdc');
  pix.rect(79, 36, 126, 1, INK);
  // Matte steel on the right, black glass on the left.
  pix.rect(79, 37, 126, 74, '#2e2f3a');
  pix.rect(79, 37, 38, 74, '#0e0d18').rect(117, 37, 1, 74, '#1b1b26');
  pix.rect(118, 37, 1, 74, '#454755');
  for (let i = 0; i < 24; i++)
    pix.rect(108 - Math.floor(i / 3), 80 + i, 5, 1, '#1b1a2b');

  // The screen, and the clicky dial under it.
  pix.disc(SCREEN.x, SCREEN.y, SCREEN.r + 1, '#23233a');
  pix.disc(98, 93, 9, '#000000');
  pix.disc(98, 92, 8.5, '#5a5c6c').disc(98, 92.5, 7.5, '#3a3b49');
  pix.rect(95, 86, 6, 1, '#7d8093');

  // The steam wand arcs over the side and down to the tray.
  wand(pix);

  // The group head hangs off the front, wider than anything else on it.
  pix
    .rect(133, 19, 50, 30, INK)
    .rect(134, 18, 48, 1, INK)
    .rect(134, 49, 48, 1, INK);
  pix.rect(134, 19, 48, 5, '#59607a').rect(136, 20, 44, 1, '#8d95ad');
  chrome(pix, 134, 24, 48, 25);
  pix.rect(134, 24, 48, 1, '#ffffff').rect(134, 42, 48, 1, '#5b6178');
  pix.rect(140, 50, 36, 5, INK);
  chrome(pix, 141, 50, 34, 4);

  // The tray: a holed steel top over a deep black drawer.
  pix.rect(72, 107, 140, 20, INK);
  for (let y = 0; y < 8; y++)
    pix.rect(
      76 - Math.floor(y / 3),
      108 + y,
      132 + Math.floor(y / 3) * 2,
      1,
      '#555868',
    );
  for (let row = 0; row < 3; row++)
    for (let x = 79 + (row % 2) * 3; x < 206; x += 6)
      pix.rect(x, 109 + row * 2 + (row > 1 ? 1 : 0), 3, 1, INK);
  pix.rect(73, 116, 138, 1, '#9aa1b5').rect(73, 117, 138, 9, '#24242e');
  pix.rect(73, 117, 138, 1, '#3c3d4b');
  pix.rect(76, 127, 132, 2, '#8f6236');
  return pix;
}

function wand(pix: Pix): void {
  const path: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const t = Math.PI * (1 - i / 20);
    path.push([
      Math.round(204 + Math.cos(t) * 13),
      Math.round(25 - Math.sin(t) * 11),
    ]);
  }
  for (let y = 26; y <= 88; y++)
    path.push([217 + Math.round((y - 26) / 40), y]);
  for (const [x, y] of path) pix.rect(x - 2, y - 1, 5, 3, INK);
  for (const [x, y] of path) pix.rect(x - 1, y, 3, 1, '#aab3c9');
  for (const [x, y] of path) pix.set(x - 1, y, '#ffffff');
  pix.rect(216, 82, 7, 15, INK);
  chrome(pix, 217, 83, 5, 11);
  pix.rect(218, 94, 3, 5, INK).rect(219, 94, 1, 4, '#aab3c9');
}

/** A squat black grinder, waiting on the left. */
function grinder(pix: Pix): void {
  pix.rect(12, 28, 46, 98, INK);
  for (const [x, y] of [
    [12, 28],
    [57, 28],
  ] as const)
    pix.set(x, y, '#8fd3c4');
  pix.rect(13, 29, 44, 96, '#3a3b49');
  // Beans behind a smoky window.
  pix.rect(17, 33, 36, 19, INK).rect(18, 34, 34, 17, '#6f7690');
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 8; x++) {
      const at = 19 + x * 4 + (y % 2) * 2;
      if (at < 50)
        pix.rect(
          at,
          39 + y * 2 + (x % 2),
          3,
          2,
          (x + y) % 3 ? '#5c3a22' : '#7d5230',
        );
    }
  pix.rect(19, 35, 9, 1, '#b9c0d4');
  pix.rect(13, 54, 44, 1, '#5a5c6c');
  pix
    .disc(35, 62, 5.5, INK)
    .disc(35, 62, 4.5, '#d8a45c')
    .rect(34, 58, 2, 4, INK);
  // The open bay the portafilter sits in.
  pix.rect(16, 71, 42, 45, INK).rect(17, 72, 41, 43, '#1f1f2a');
  pix
    .rect(28, 71, 14, 7, INK)
    .rect(29, 71, 12, 6, '#767e96')
    .rect(30, 71, 2, 6, '#c4cbdc');
  pix.rect(13, 116, 44, 1, '#5a5c6c');
}

/** The portafilter from the side, as it sits in the grinder or on the mat. */
export function portafilter(): Pix {
  const pix = new Pix(58, 17);
  pix.rect(1, 1, 30, 9, '#ffffff');
  chrome(pix, 1, 1, 30, 9);
  pix.rect(1, 1, 30, 2, '#eef2fb').rect(5, 10, 22, 2, '#767e96');
  pix.rect(13, 12, 6, 3, '#aab3c9').rect(13, 12, 1, 3, '#ffffff');
  pix.rect(31, 4, 5, 4, '#c4cbdc');
  pix
    .rect(36, 2, 18, 7, '#a5673c')
    .rect(36, 3, 18, 1, '#cf9160')
    .rect(36, 8, 18, 1, '#7a4a2c');
  pix.rect(54, 2, 2, 7, '#c4cbdc');
  return pix.outline(INK);
}

/** Locked in, the handle comes out towards you and to the right. */
export function locked(): Pix {
  const pix = new Pix(58, 34);
  chrome(pix, 5, 1, 32, 6);
  pix.rect(5, 1, 32, 1, '#ffffff').rect(9, 7, 24, 2, '#767e96');
  pix.rect(18, 9, 6, 4, '#aab3c9').rect(18, 9, 1, 4, '#ffffff');
  for (let i = 0; i <= 18; i++) {
    const x = 32 + i;
    const y = 4 + Math.floor(i * 0.85);
    const wood = i > 4;
    pix.rect(x, y, 3, 8, wood ? '#a5673c' : '#c4cbdc');
    pix.rect(x + 1, y, 2, 2, wood ? '#cf9160' : '#ffffff');
    if (wood) pix.rect(x, y + 6, 2, 2, '#7a4a2c');
  }
  pix
    .disc(51, 25, 4.6, '#c4cbdc')
    .disc(51, 25, 2.6, '#767e96')
    .rect(49, 22, 2, 1, '#ffffff');
  return pix.outline(INK);
}

/** The tamper by itself, on its way down. */
export function tamper(): Pix {
  const pix = new Pix(26, 25);
  pix
    .rect(8, 1, 10, 8, '#7a4a2c')
    .rect(9, 2, 2, 5, '#a86f46')
    .rect(11, 9, 4, 8, '#7a4a2c');
  pix.rect(9, 17, 8, 2, '#767e96');
  chrome(pix, 1, 19, 24, 5);
  return pix.outline(INK);
}

/** A speckled stoneware cup. */
export function stoneware(): Pix {
  const pix = new Pix(CUP.w, CUP.h);
  for (let y = 1; y < CUP.h - 1; y++) {
    const inset = 1 + Math.floor(y / 6);
    const w = CUP.w - inset * 2;
    pix.rect(inset, y, w, 1, '#dcb57e');
    pix.rect(inset, y, 4, 1, '#f0d3a4').rect(inset + w - 5, y, 5, 1, '#b98d57');
  }
  for (const [x, y] of [
    [8, 7],
    [13, 12],
    [10, 17],
    [15, 5],
    [6, 13],
    [17, 16],
  ] as const)
    pix.set(x, y, '#8f6236');
  pix.rect(1, 1, CUP.w - 2, 2, '#8f6236').rect(2, 2, CUP.w - 4, 1, '#4a2c1a');
  return pix.outline(INK);
}
