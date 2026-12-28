import { Pix } from './pix';

export const INK = '#1b1640';

export interface HeroPalette {
  hair: string;
  skin: string;
  shirt: string;
  shade: string;
  pants: string;
}

export const GRANT: HeroPalette = {
  hair: '#5b3a1e',
  skin: '#f2c9a0',
  shirt: '#5a4fb0',
  shade: '#3e3580',
  pants: '#2b2d42',
};

const HEAD_DOWN = [
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhsssssshhk..',
  '..khsssssssshk..',
  '..kssessssessk..',
  '..kssssssssssk..',
  '...kssssssssk...',
];
const HEAD_UP = [
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..kshhhhhhhhsk..',
  '...kssssssssk...',
];
const BODY_FRONT = [
  '...kttttttttk...',
  '..ksttttttttsk..',
  '..ksttttttttsk..',
  '...kuttttttuk...',
  '...kppppppppk...',
];
const LEGS_FRONT = [
  ['...kppk..kppk...', '...kkkk..kkkk...'],
  ['...kppk..kkkk...', '...kkkk.........'],
  ['...kkkk..kppk...', '.........kkkk...'],
];
const SIDE = [
  '.....kkkkkkk....',
  '....khhhhhhhk...',
  '...khhhhhhhhhk..',
  '...khhhhhhhhhk..',
  '...khhhhssssk...',
  '...khhhsssssk...',
  '...khhssssesk...',
  '...khhsssssssk..',
  '....khsssssk....',
  '....kttttttk....',
  '....ktttsttk....',
  '....ktttsttk....',
  '....kuttttuk....',
  '....kppppppk....',
];
const LEGS_SIDE = [
  ['....kppkkppk....', '....kkkk.kkkk...'],
  ['.....kppppk.....', '.....kkkkkk.....'],
  ['...kppk..kppk...', '...kkk....kkkk..'],
];

/** The player character. `step` 0 stands still; 1 and 2 are the two walk frames. */
export function hero(
  facing: 'down' | 'up' | 'left' | 'right',
  step: 0 | 1 | 2,
  colors: HeroPalette = GRANT,
): Pix {
  const palette = {
    k: INK,
    h: colors.hair,
    s: colors.skin,
    e: INK,
    t: colors.shirt,
    u: colors.shade,
    p: colors.pants,
  };
  const pix = new Pix(16, 16);
  if (facing === 'left' || facing === 'right') {
    pix.art(0, 0, [...SIDE, ...LEGS_SIDE[step]!], palette);
    return facing === 'left' ? pix.flipX() : pix;
  }
  pix.art(
    0,
    0,
    [
      ...(facing === 'down' ? HEAD_DOWN : HEAD_UP),
      ...BODY_FRONT,
      ...LEGS_FRONT[step]!,
    ],
    palette,
  );
  return pix;
}

export function tree(): Pix {
  return new Pix(16, 16).art(
    0,
    0,
    [
      '.....kkkkkk.....',
      '...kkGGGGGGkk...',
      '..kGGLLGGGGGGk..',
      '.kGGLLLGGGGGGGk.',
      '.kGLLGGGGGGGGgk.',
      'kGGLGGGGGGGGGggk',
      'kGGGGGGGGGGGgggk',
      'kGGGGGGGGGGggggk',
      'kgGGGGGGGGgggggk',
      '.kgGGGGGgggggk..',
      '.kggggggggggggk.',
      '..kkggggggggkk..',
      '....kkkbbkkk....',
      '......kbbk......',
      '......kbbk......',
      '.....kkbbkk.....',
    ],
    { k: '#14532d', G: '#2fa36b', L: '#7ddc9b', g: '#1f7a4d', b: '#7a4a21' },
  );
}

export function signpost(): Pix {
  return new Pix(16, 16)
    .rect(2, 2, 12, 8, '#d9a55a')
    .rect(3, 4, 10, 1, '#7a4a21')
    .rect(3, 6, 8, 1, '#7a4a21')
    .rect(7, 10, 2, 5, '#7a4a21')
    .outline(INK);
}

export function mailbox(): Pix {
  return new Pix(16, 16)
    .rect(4, 3, 9, 6, '#e04b3a')
    .rect(5, 2, 7, 1, '#e04b3a')
    .rect(5, 5, 6, 1, '#7c1d12')
    .rect(13, 2, 1, 4, '#ffc93c')
    .rect(13, 2, 2, 2, '#ffc93c')
    .rect(7, 9, 2, 6, '#7a4a21')
    .outline(INK);
}

function heart(pix: Pix, color: string): Pix {
  pix.disc(5, 5.5, 3.6, color).disc(11, 5.5, 3.6, color);
  for (let y = 6; y <= 13; y++) {
    const half = Math.max(0, 7 - (y - 6));
    pix.rect(8 - half, y, half * 2, 1, color);
  }
  return pix;
}

/** Emblems for cartridge labels and the App Arcade roster, all on a 16 px grid. */
export const ICONS: Record<string, () => Pix> = {
  quest: () => hero('down', 0),

  devlog: () =>
    new Pix(16, 16)
      .rect(1, 3, 6, 10, '#ffffff')
      .rect(9, 3, 6, 10, '#ffffff')
      .rect(7, 3, 2, 11, '#2f6fde')
      .rect(1, 13, 14, 1, '#2f6fde')
      .rect(2, 5, 4, 1, '#9aa7c7')
      .rect(2, 7, 4, 1, '#9aa7c7')
      .rect(2, 9, 3, 1, '#9aa7c7')
      .rect(10, 5, 4, 1, '#9aa7c7')
      .rect(10, 7, 4, 1, '#9aa7c7')
      .rect(10, 9, 4, 1, '#9aa7c7')
      .rect(10, 11, 2, 1, '#9aa7c7')
      .outline(INK),

  arcade: () =>
    new Pix(16, 16)
      .rect(2, 11, 12, 3, '#3e3580')
      .rect(2, 11, 12, 1, '#8177c9')
      .rect(7, 5, 2, 6, '#d8d8e4')
      .disc(8, 4, 2.6, '#ff5e5b')
      .set(7, 3, '#ffb3b1')
      .disc(12, 10, 1.3, '#ffc93c')
      .outline(INK),

  skills: () =>
    new Pix(16, 16)
      .line(8, 4, 3, 11, '#ffffff')
      .line(8, 4, 12, 11, '#ffffff')
      .line(7, 4, 2, 11, '#ffffff')
      .line(9, 4, 13, 11, '#ffffff')
      .disc(8, 3.5, 2.6, '#ffc93c')
      .disc(3.5, 12, 2.6, '#3ddc97')
      .disc(12.5, 12, 2.6, '#4cc9f0')
      .outline(INK),

  tennis: () => {
    const pix = new Pix(16, 16).disc(8, 8, 7, '#d7f037');
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        if (!pix.get(x, y)) continue;
        const left = Math.hypot(x + 0.5 + 3, y + 0.5 - 8);
        const right = Math.hypot(x + 0.5 - 19, y + 0.5 - 8);
        if (Math.abs(left - 8) < 0.6 || Math.abs(right - 8) < 0.6)
          pix.set(x, y, '#ffffff');
      }
    return pix.set(5, 4, '#f3ff9c').set(6, 3, '#f3ff9c').outline('#3b4a0a');
  },

  stars: () =>
    new Pix(16, 16)
      .art(
        0,
        0,
        [
          '.......y........',
          '.......y........',
          '.......y........',
          '......yyy.......',
          '......yyy.......',
          '.....yyyyy......',
          '...yyyywyyyy....',
          'yyyyyywwwyyyyyy.',
          '...yyyywyyyy....',
          '.....yyyyy......',
          '......yyy.......',
          '......yyy....b..',
          '.......y....bbb.',
          '.......y.....b..',
          '.......y........',
          '................',
        ],
        { y: '#ffc93c', w: '#fff6c8', b: '#4cc9f0' },
      )
      .outline(INK),

  link: () =>
    new Pix(16, 16)
      .rect(1, 5, 5, 6, '#d8d8e4')
      .rect(10, 5, 5, 6, '#d8d8e4')
      .rect(2, 7, 2, 2, '#5a4fb0')
      .rect(12, 7, 2, 2, '#5a4fb0')
      .rect(6, 7, 4, 2, '#2b2d42')
      .outline(INK),

  mathrun: () =>
    new Pix(16, 16)
      .rect(6, 1, 4, 10, '#ffd23f')
      .rect(3, 4, 10, 4, '#ffd23f')
      .set(6, 5, INK)
      .set(9, 5, INK)
      .rect(7, 7, 2, 1, INK)
      .rect(6, 11, 1, 3, '#ffd23f')
      .rect(9, 11, 1, 2, '#ffd23f')
      .rect(4, 14, 3, 1, '#ffffff')
      .rect(9, 13, 3, 1, '#ffffff')
      .outline(INK),

  listwithme: () =>
    new Pix(16, 16)
      .rect(2, 1, 12, 14, '#ffffff')
      .rect(3, 3, 3, 3, '#34c759')
      .rect(3, 7, 3, 3, '#34c759')
      .rect(3, 11, 3, 3, '#c9cfdd')
      .rect(7, 4, 6, 1, '#9aa7c7')
      .rect(7, 8, 5, 1, '#9aa7c7')
      .rect(7, 12, 6, 1, '#9aa7c7')
      .outline(INK),

  hermes: () =>
    new Pix(16, 16)
      .rect(1, 2, 14, 9, '#4cc9f0')
      .rect(3, 11, 3, 1, '#4cc9f0')
      .rect(3, 12, 2, 1, '#4cc9f0')
      .set(3, 13, '#4cc9f0')
      .set(4, 5, INK)
      .set(5, 6, INK)
      .set(4, 7, INK)
      .rect(7, 7, 5, 1, INK)
      .outline(INK),

  healthql: () =>
    heart(new Pix(16, 16), '#ff5e5b')
      .line(2, 8, 5, 8, '#ffffff')
      .line(5, 8, 7, 4, '#ffffff')
      .line(7, 4, 9, 11, '#ffffff')
      .line(9, 11, 10, 8, '#ffffff')
      .line(10, 8, 13, 8, '#ffffff')
      .outline(INK),

  vampire: () =>
    new Pix(16, 16)
      .disc(8, 7, 7, '#ffe9a8')
      .art(
        0,
        2,
        [
          '.k..k......k..k.',
          '.kk.kk....kk.kk.',
          '.kkkkkk..kkkkkk.',
          '.kkkkkkkkkkkkkk.',
          '.kkkkkkkkkkkkkk.',
          '..kkkkrkkrkkkk..',
          '...kkkkkkkkkk...',
          '....kk.kk.kk....',
          '.....k....k.....',
        ],
        { k: '#2a1a4a', r: '#ff5e5b' },
      ),

  drift: () =>
    new Pix(16, 16)
      .disc(8, 8, 6.5, '#ffe9a8')
      .disc(11, 6, 5.4, null)
      .set(12, 4, '#ffffff')
      .set(13, 10, '#ffffff')
      .set(10, 8, '#ffffff')
      .set(3, 2, '#ffffff'),
};

export function icon(name: string): Pix {
  const draw = ICONS[name];
  if (!draw) throw new Error(`Unknown icon "${name}"`);
  return draw();
}
