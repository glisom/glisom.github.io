import { INK, Pix } from './pix';

export type Facing = 'up' | 'down' | 'left' | 'right';
export type Step = 0 | 1 | 2;

/** What one person looks like. Lights and shades are mixed from these. */
export interface Look {
  hair: string;
  skin: string;
  shirt: string;
  pants: string;
  shoes: string;
  /** Bare legs and white socks instead of long trousers. */
  shorts?: boolean;
  /** A backpack, in this colour. */
  pack?: string;
  /** Hair past the shoulders. */
  long?: boolean;
  hat?: { shape: 'grad' | 'hard' | 'visor'; color: string };
  /** A coffee to go, held up in one hand. */
  coffee?: boolean;
}

/** The same hoodie, shorts and sneakers as the painted cartridge label. */
export const GRANT: Look = {
  hair: '#6b4423',
  skin: '#f6cfa6',
  shirt: '#7d55c7',
  pants: '#2f8f5b',
  shoes: '#d8412f',
  shorts: true,
  pack: '#8a5a33',
};

/** Every sprite is this big; the feet stand on the bottom row. */
export const PERSON = { w: 16, h: 24 } as const;

const HEAD_DOWN = [
  '.....kkkkkk.....',
  '...kkhhHHhhkk...',
  '..khhhHHHhhhhk..',
  '..khhHHhhhhhhk..',
  '.khhhhhhhhhhhhk.',
  '.khhhshhhhshhhk.',
  '.khhsssssssshhk.',
  '.kSssessssessSk.',
  '.kkssessssesskk.',
  '..kscsssssscsk..',
  '...kSssssssSk...',
];
const HEAD_UP = [
  '.....kkkkkk.....',
  '...kkhhHHhhkk...',
  '..khhhHHHhhhhk..',
  '..khhHHhhhhhhk..',
  '.khhhhhhhhhhhhk.',
  '.khhhhhhhhhhhhk.',
  '.khhhhhhhhhhhhk.',
  '.kShhhhhhhhhhSk.',
  '.kkhhhhhhhhhhkk.',
  '..khhhhhhhhhhk..',
  '...kkhkhhkhkk...',
];
const HEAD_SIDE = [
  '.....kkkkkk.....',
  '...kkhhhHHhk....',
  '..khhhhHHHhhk...',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhsshhk..',
  '..khhhhsssssk...',
  '..khhhSsssesk...',
  '..kkhhssssessk..',
  '...khhssscssk...',
  '....kkSsssk.....',
];

const BODY_DOWN = [
  '...kkuSSSSukk...',
  '..ktuuTttTuutk..',
  '.kttTtwttwtttuk.',
  '.ktkttttttttkuk.',
];
const BODY_UP = [
  '...kkuuuuuukk...',
  '..ktuuuuuuuutk..',
  '.kttbbbbbbbbttk.',
  '.ktkbbBBBBbbkuk.',
];
/** The arms swing, so the last three rows of the body change with the step. */
const ARMS_DOWN = [
  ['.ktkttuuuuttkuk.', '.kskttuuuuttksk.', '..kkuuuuuuuukk..'],
  ['.kskttuuuuttkuk.', '..kkttuuuuttkuk.', '...kuuuuuuuuksk.'],
  ['.ktkttuuuuttksk.', '.ktkttuuuuttkk..', '.kskuuuuuuuuk...'],
];
const ARMS_UP = [
  ['.ktkbbbbbbbbkuk.', '.kskbBBBBBBbksk.', '..kkbbbbbbbbkk..'],
  ['.kskbbbbbbbbkuk.', '..kkbBBBBBBbkuk.', '...kbbbbbbbbksk.'],
  ['.ktkbbbbbbbbksk.', '.ktkbBBBBBBbkk..', '.kskbbbbbbbbk...'],
];
const BODY_SIDE = [
  '....kuuuSSuk....',
  '.....ktttTttk...',
  '.....kttuttwk...',
  '.....kttuttuk...',
];
const ARMS_SIDE = [
  ['.....kttuttuk...', '.....kttssuuk...', '.....kuuuuuuk...'],
  ['.....ktttuuukk..', '.....ktttttssk..', '.....kuuuuuuk...'],
  ['....kkuuttuuk...', '...kssuttttuk...', '....kkuuuuuuk...'],
];

const HIPS_FRONT = ['...kppppppppk...', '...kpppkkpppk...'];
const HIPS_SIDE = ['.....kppppppk...', '.....kppPPppk...'];
const LEGS_FRONT = [
  [
    '...kllk..kllk...',
    '...kwwk..kwwk...',
    '...krrk..krrk...',
    '...kkkk..kkkk...',
  ],
  [
    '...kllk..kvvk...',
    '...kwwk..kqqk...',
    '...krrk..kkkk...',
    '...kkkk.........',
  ],
  [
    '...kvvk..kllk...',
    '...kqqk..kwwk...',
    '...kkkk..krrk...',
    '.........kkkk...',
  ],
];
const LEGS_SIDE = [
  [
    '......klllk.....',
    '......kwwwk.....',
    '......krrrrk....',
    '......kkkkkk....',
  ],
  [
    '.....kLLkkllk...',
    '....kvvk.kwwk...',
    '...kqqk..krrrk..',
    '...kkk...kkkkk..',
  ],
  [
    '.....kllkkLLk...',
    '....kwwk.kvvk...',
    '...krrk..kqqqk..',
    '...kkk...kkkkk..',
  ],
];

const HATS: Record<NonNullable<Look['hat']>['shape'], string[]> = {
  grad: [
    '.......kk.......',
    '...kkkkggkkkk...',
    '.kkggggGGggggkk.',
    '..kkkggggggkkk..',
    '..khkkkkkkkkhk..',
  ],
  hard: [
    '.....kkkkkk.....',
    '...kkgGGgggkk...',
    '..kggGGggggggk..',
    '..kggggggggggk..',
    '.kGGGGGGGGGGGGk.',
    '.kkkkkkkkkkkkkk.',
  ],
  visor: [
    '.....kkkkkk.....',
    '...kkhhHHhhkk...',
    '..khhhHHHhhhhk..',
    '..kGGGGGGGGGGk..',
    '.kggggggggggggk.',
    '..kkkkkkkkkkkk..',
  ],
};

/** Mix a #rrggbb colour towards white (above 0) or ink (below 0). */
export function tone(color: string, amount: number): string {
  const target = amount > 0 ? [255, 255, 255] : [27, 22, 64];
  const weight = Math.abs(amount);
  return `#${[1, 3, 5]
    .map((at, i) => {
      const from = parseInt(color.slice(at, at + 2), 16);
      const mixed = Math.round(from + (target[i]! - from) * weight);
      return mixed.toString(16).padStart(2, '0');
    })
    .join('')}`;
}

/** One person. `step` 0 stands still; 1 and 2 are the two halves of a stride. */
export function person(
  facing: Facing,
  step: Step,
  look: Look = GRANT,
  blink = false,
): Pix {
  const { hair, skin, shirt, pants, shoes } = look;
  const pack = look.pack ?? shirt;
  const leg = look.shorts ? skin : pants;
  const sock = look.shorts ? '#ffffff' : pants;
  const hat = look.hat?.color ?? hair;
  const palette = {
    k: INK,
    h: hair,
    H: tone(hair, 0.28),
    s: skin,
    S: tone(skin, -0.2),
    c: '#f0a08a',
    e: blink ? tone(skin, -0.35) : INK,
    t: shirt,
    T: tone(shirt, 0.28),
    u: tone(shirt, -0.28),
    w: sock,
    v: tone(sock, -0.2),
    p: pants,
    P: tone(pants, -0.25),
    l: leg,
    L: tone(leg, -0.25),
    r: shoes,
    q: tone(shoes, -0.3),
    b: pack,
    B: tone(pack, look.pack ? -0.25 : 0),
    g: hat,
    G: tone(hat, 0.35),
  };
  // Drawstrings and zips are always white, whatever the socks are.
  const top = { ...palette, w: '#ffffff' };
  const pix = new Pix(PERSON.w, PERSON.h);
  const side = facing === 'left' || facing === 'right';
  const head = side ? HEAD_SIDE : facing === 'up' ? HEAD_UP : HEAD_DOWN;
  const body = side
    ? [...BODY_SIDE, ...ARMS_SIDE[step]!]
    : facing === 'up'
      ? [...BODY_UP, ...ARMS_UP[step]!]
      : [...BODY_DOWN, ...ARMS_DOWN[step]!];
  pix.art(0, 18, side ? HIPS_SIDE : HIPS_FRONT, palette);
  pix.art(0, 20, side ? LEGS_SIDE[step]! : LEGS_FRONT[step]!, palette);
  if (side && look.pack)
    pix.art(2, 12, ['.kkk', 'kbbk', 'kbbk', 'kbBk', '.kkk'], palette);
  pix.art(0, 11, body, top);
  pix.art(0, 0, head, palette);
  if (look.long) {
    if (facing === 'up') pix.rect(2, 8, 12, 7, hair).rect(3, 15, 10, 1, INK);
    else if (side) pix.rect(3, 9, 3, 6, hair).rect(2, 9, 1, 6, INK);
    else
      pix
        .rect(1, 7, 2, 7, hair)
        .rect(13, 7, 2, 7, hair)
        .rect(0, 7, 1, 7, INK)
        .rect(15, 7, 1, 7, INK);
  }
  if (look.hat) {
    pix.art(0, 0, HATS[look.hat.shape], palette);
    if (look.hat.shape === 'grad') pix.rect(13, 3, 1, 4, '#ffc93c');
  }
  if (look.coffee) {
    const x = facing === 'down' ? 0 : 11;
    if (side) pix.rect(8, 14, 3, 2, shirt).rect(8, 16, 3, 1, INK);
    pix.art(
      x,
      10,
      ['kkkkk', 'kwwwk', 'kdddk', 'kbbbk', 'kbbbk', 'kwwwk', '.kkk.'],
      { k: INK, w: '#ffffff', d: '#cfd4e2', b: '#b9824a' },
    );
    // Fingers round the sleeve.
    if (side) pix.rect(10, 13, 2, 2, skin);
    else if (facing === 'down')
      pix.rect(3, 13, 2, 2, skin).rect(5, 13, 1, 2, INK);
  }
  return facing === 'left' ? pix.flipX() : pix;
}

/** One of the AI employees at Limelight. */
export function robot(blink = false): Pix {
  return new Pix(PERSON.w, PERSON.h).art(
    0,
    0,
    [
      '.......kk.......',
      '......kyyk......',
      '.......kk.......',
      '...kkkkkkkkkk...',
      '..kwwwwwwwwwwk..',
      '.kwkkkkkkkkkkwk.',
      '.kwkddddddddkwk.',
      '.kwkdeddddedkwk.',
      '.kwkdeddddedkwk.',
      '.kwkddeeeeddkwk.',
      '.kwkkkkkkkkkkwk.',
      '..kwwwwwwwwwwk..',
      '...kkkkggkkkk...',
      '..kwwwwwwwwwgk..',
      '.kgkwwyyyywgkgk.',
      '.kgkwwyyyywgkgk.',
      '.kwkwwwwwwwgkwk.',
      '..kkggggggggkk..',
      '...kkkkkkkkkk...',
      '....kgk..kgk....',
      '....kgk..kgk....',
      '...kwwk..kwwk...',
      '...kwwk..kwwk...',
      '...kkkk..kkkk...',
    ],
    {
      k: INK,
      w: '#f4f7ff',
      g: '#a9b3d0',
      y: '#c8f04a',
      d: '#22304f',
      e: blink ? '#22304f' : '#c8f04a',
    },
  );
}

/** A stork with a pink bundle, or on its way home without one. */
export function stork(wingUp: boolean, bundle: boolean): Pix {
  const pix = new Pix(30, 18)
    .rect(1, 10, 7, 1, '#f28c28')
    .rect(4, 8, 4, 2, '#3b3f52')
    .rect(7, 7, 10, 4, '#ffffff')
    .rect(9, 11, 6, 1, '#d5dcec')
    .rect(16, 5, 2, 4, '#ffffff')
    .rect(17, 3, 4, 3, '#ffffff')
    .rect(21, 4, 5, 1, '#f28c28')
    .set(19, 4, INK);
  if (wingUp) pix.rect(9, 2, 5, 6, '#e8edf8').rect(8, 1, 4, 2, '#3b3f52');
  else pix.rect(9, 9, 5, 5, '#e8edf8').rect(8, 13, 4, 2, '#3b3f52');
  if (bundle)
    pix
      .rect(24, 5, 1, 4, '#ff9cc2')
      .disc(24.5, 11.5, 3.2, '#ffb3d1')
      .rect(24, 10, 2, 2, '#f6cfa6');
  return pix.outline(INK);
}

/** The baby on her hands and knees; her hands rest on the bottom row. */
export const BABY = { w: 16, h: 13 } as const;

const BABY_DOWN = [
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '..khhrrBBrrhhk..',
  '..khhhsssshhhk..',
  '..khsssssssshk..',
  '..kssessssessk..',
  '..kssessssessk..',
  '..kscssppsscsk..',
  '.kbksssPPssskbk.',
  '.kbbkkkkkkkkbbk.',
  '.kbbbbbbbbbbbbk.',
];
const BABY_UP = [
  '....kkkkkkkk....',
  '...khhhhhhhhk...',
  '..khhrrBBrrhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..khhhhhhhhhhk..',
  '..kkhhhhhhhhkk..',
  '.kbbkkkkkkkkbbk.',
  '.kbbbbLbbbbbbbk.',
  '.kbbLbbbbLbbbbk.',
  '.kBBBBBBBBBBBBk.',
];
const BABY_SIDE = [
  '........kkkkk...',
  '.......khrrhhk..',
  '......khhrrhhhk.',
  '......khhhhsssk.',
  '......khhssessk.',
  '...kkkkhsssessk.',
  '..kbbbkhsscsspPk',
  '.kbbLbbkssssspk.',
  '.kbbbbbbkkkkkk..',
  'kbbLbbbbbbksk...',
  'kBbbbbbBBkksk...',
];
/** Hands and knees: planted, then one side and the other reaching. */
const CRAWL_DOWN = [
  ['.kBksskbbksskBk.', '..kkkkk..kkkkk..'],
  ['.kBksskbbkkkkBk.', '..kkkkk.........'],
  ['.kBkkkkbbksskBk.', '.........kkkkk..'],
];
const CRAWL_UP = [
  ['..kssk....kssk..', '..kkkk....kkkk..'],
  ['..kssk....kkkk..', '..kkkk..........'],
  ['..kkkk....kssk..', '..........kkkk..'],
];
const CRAWL_SIDE = [
  ['ksskBBBk.kssk...', 'kkkkkkkk.kkkk...'],
  ['.ksskBBk..kssk..', '.kkkkkkk..kkkk..'],
  ['ksskBBBkkssk....', 'kkkkkkkkkkkk....'],
];

/** Grant's daughter, with a pacifier in and a pink blanket on her back. */
export function baby(facing: Facing, step: Step, blink = false): Pix {
  const { skin } = GRANT;
  const rows =
    facing === 'down'
      ? [...BABY_DOWN, ...CRAWL_DOWN[step]!]
      : facing === 'up'
        ? [...BABY_UP, ...CRAWL_UP[step]!]
        : [...BABY_SIDE, ...CRAWL_SIDE[step]!];
  const pix = new Pix(BABY.w, BABY.h).art(0, 0, rows, {
    k: INK,
    h: '#a8713f',
    r: '#e0518a',
    s: skin,
    c: '#f0a08a',
    e: blink ? tone(skin, -0.35) : INK,
    p: '#ffffff',
    P: '#4cc9f0',
    b: '#ff9cc2',
    B: '#d96a98',
    L: '#ffd9e8',
  });
  return facing === 'left' ? pix.flipX() : pix;
}
