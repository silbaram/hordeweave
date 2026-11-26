/**
 * Placeholder pixel sprites drawn from character maps. Meaning colours:
 * player = warm (white hood, orange-red cloak), enemies = dark violet with ember eyes,
 * ring = cyan-blue light, experience = green. Ground is muted dusk snow so light stands out.
 */
export interface Sprite {
  w: number;
  h: number;
  img: HTMLCanvasElement;
  flip: HTMLCanvasElement;
  white: HTMLCanvasElement;
  /** dark 1px silhouette outline, size (w+2, h+2) */
  outline: HTMLCanvasElement;
}

const PAL: Record<string, string> = {
  k: '#140f22', // outline
  h: '#eef0f6', // hood white
  H: '#aab4c8', // hood shade
  s: '#f2c39c', // skin
  e: '#1b1530', // eyes
  c: '#d2462a', // cloak
  C: '#f27a3a', // cloak light
  d: '#7a2420', // cloak dark
  m: '#7b5230', // staff
  g: '#8ff3ff', // staff gem
  b: '#3a2a4a', // boots
  // enemy
  V: '#4b3477',
  v: '#2f2150',
  L: '#7b5cb8',
  o: '#ff8a3d', // ember eyes
  O: '#ffd27a',
  // gem
  G: '#7dff6a',
  j: '#2f9e3a',
  W: '#e9ffe0',
  // decor
  P: '#244a3e',
  p: '#173329',
  n: '#e6eef8', // snow cap
  N: '#b9c8dc',
  r: '#5d6578',
  R: '#808aa0',
  t: '#4a3a2e',
  y: '#9a8f6a',
  // warrior
  F: '#9c7a52', // fur
  A: '#c9d2e0', // axe blade
};

const PLAYER = [
  '....kkkk.....',
  '...khhhhk....',
  '..khhHHhhk..g',
  '..khHkkHhk.kg',
  '.khHsssssHk.m',
  '.khseesseshkm',
  '.kkhsssssHkkm',
  '..kCCccccCk.m',
  '.kCChhhhcCdkm',
  '.kCcccccccdkm',
  'kCcccccccccdk',
  'kCcccccccccdk',
  '.kcccccccddk.',
  '..kddkkkddk..',
  '..kbbk.kbbk..',
  '..kkk...kkk..',
];

/** proto-0.3 warrior: bare-headed, bearded, fur-shouldered, with a hand axe (warm colours like the mage) */
const WARRIOR = [
  '....kkkkk.....',
  '...ksssssk....',
  '..kssssssskk..',
  '..ksekssekskAk',
  '..kssssssskAAk',
  '..kbbsssbbkkAk',
  '.kFbbbbbbbFkmk',
  'kFFFcccccFFFmk',
  'kFccCCCCccFkm.',
  'kscccccccccsm.',
  'kskcccccccksk.',
  '.kkddmmmdddk..',
  '..kdddkkddk...',
  '..kddk.kddk...',
  '..kbbk.kbbk...',
  '..kkk...kkk...',
];

const ENEMY_A = [
  '....kkkkk...',
  '..kkLLLLLkk.',
  '.kLLVVVVVLLk',
  '.kLVVVVVVVLk',
  'kLVOoVVVOoVk',
  'kVVooVVVooVk',
  'kVVVVVVVVVVk',
  'kvVVVVVVVVvk',
  '.kvVVvVVvvk.',
  '..kvk.kkvk..',
  '...k....k...',
];
const ENEMY_B = [
  '............',
  '....kkkkk...',
  '..kkLLLLLkk.',
  '.kLLVVVVVLLk',
  'kLVOoVVVOoVk',
  'kVVooVVVooVk',
  'kVVVVVVVVVVk',
  'kvVVVVVVVVvk',
  'kvvVVvVVvvvk',
  '.kvvk.kvvk..',
  '..kk...kk...',
];

const GEM = ['..k..', '.kGk.', 'kGWGk', 'kjGjk', '.kjk.', '..k..'];

const PINE = [
  '......kk......',
  '.....knnk.....',
  '....knPPnk....',
  '...knPPPPnk...',
  '...kPPPPPPk...',
  '..knnPPPPnnk..',
  '.knPPPPPPPPnk.',
  '..kPPPPPPPPk..',
  '.knnPPPPPPnnk.',
  'knPPPPPPPPPPnk',
  'kPPPPPPPPPPPpk',
  '.kppPPPPPPppk.',
  '..kkpppppkk...',
  '.....ktk......',
  '.....ktk......',
  '.....kkk......',
];

const ROCK = ['...kkkk...', '..knnnnk..', '.knNRRnnk.', 'kRRRRRRRRk', 'krrRRRRrrk', '.kkkkkkkk.'];
const TUFT = ['y...y', '.y.y.', 'yy.yy', '.yyy.'];

function build(rows: string[]): Sprite {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const mk = (cw: number, ch: number) => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    return [c, c.getContext('2d')!] as const;
  };
  const [img, ix] = mk(w, h);
  const [white, wx] = mk(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = PAL[rows[y][x]];
      if (!col) continue;
      ix.fillStyle = col;
      ix.fillRect(x, y, 1, 1);
      wx.fillStyle = rows[y][x] === 'k' ? '#9fe8ff' : '#ffffff';
      wx.fillRect(x, y, 1, 1);
    }
  }
  const [flip, fx] = mk(w, h);
  fx.translate(w, 0);
  fx.scale(-1, 1);
  fx.drawImage(img, 0, 0);
  // silhouette outline: draw shape in dark at 8 offsets, then cut out the shape
  const [outline, ox] = mk(w + 2, h + 2);
  const [sil, sx] = mk(w, h);
  sx.drawImage(img, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = '#0b0816';
  sx.fillRect(0, 0, w, h);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 2], [0, 2], [2, 0]]) ox.drawImage(sil, dx, dy);
  ox.globalCompositeOperation = 'destination-out';
  ox.drawImage(sil, 1, 1);
  return { w, h, img, flip, white, outline };
}

export function buildSprites() {
  return {
    player: build(PLAYER),
    warrior: build(WARRIOR),
    enemyA: build(ENEMY_A),
    enemyB: build(ENEMY_B),
    gem: build(GEM),
    pine: build(PINE),
    rock: build(ROCK),
    tuft: build(TUFT),
  };
}
export type Sprites = ReturnType<typeof buildSprites>;
