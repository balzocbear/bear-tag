// BLOO — la mascotte ours pixel bleu (port fidèle de motion/mascotte/bloo.js).
// Grilles de pixels 16 lignes, composées sur 18 colonnes (marge de chaque côté pour les bras).
// Palette validée par le client : NE PAS MODIFIER.
//
// Légende :
//   .  transparent        B  bleu principal      D  bleu ombre (bras, pieds)
//   K  intérieur oreille  L  museau / ventre     N  nez / yeux
//   W  reflet blanc       R  joues               _  (corps) garder le pixel de la tête
//   G  yeux qui brillent (cyan néon)             S  joues qui rosissent (timidité)

export const PALETTE = {
  B: '#2F86FF',
  D: '#2474F2',
  K: '#E3F0FF',
  L: '#E3F0FF',
  N: '#000000',
  W: '#FFFFFF',
  R: '#2F86FF',
  G: '#50F0FF',
  S: '#8FC1FF',
};

export const LARGEUR = 18;
export const HAUTEUR = 16;

// tête : lignes 0 à 9
const TETE = [
  '..BBB......BBB..',
  '.BBKBB....BBKBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBB.',
  '.BBWNBBBBBBWNBB.',
  '.BBNNBBBBBBNNBB.',
  '.BBBBBLLLLBBBBB.',
  '.BRBBLLNNLLBBRB.',
  '..BBBBLLLLBBBB..',
  '...BBBBBBBBBB...',
];

// corps : calé en bas de la grille ; "_" = on garde le pixel de la tête
const K4 = ['________________', '________________', '________________', '________________'];
const CORPS = {
  repos: [...K4,
    '...BBBBBBBBBB...',
    '..DBBBLLLLBBBD..',
    '..DBBLLLLLLBBD..',
    '...BBBLLLLBBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
  tapeA: [...K4,
    '...BBBBBBBBBB...',
    '...BDDLLLLBBBD..',
    '...BBLLLLLLBBD..',
    '...BBBLLLLBBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
  tapeB: [...K4,
    '...BBBBBBBBBB...',
    '..DBBBLLLLDDB...',
    '..DBBLLLLLLBB...',
    '...BBBLLLLBBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
  // lignes de 18 : utilisent les marges gauche/droite
  hourra: [
    'DD______________DD',
    'DD______________DD',
    'DD______________DD',
    'DD______________DD',
    'DD______________DD',
    '.DD____________DD.',
    '..DDBBBBBBBBBBDD..',
    '....BBBLLLLBBB....',
    '....BBLLLLLLBB....',
    '....BBBLLLLBBB....',
    '....BBBB..BBBB....',
    '....DDDD..DDDD....',
  ],
  salut: [
    'DD________________',
    'DD________________',
    'DD________________',
    'DD________________',
    'DD________________',
    '.DD_______________',
    '..DDBBBBBBBBBB....',
    '....BBBLLLLBBBD...',
    '....BBLLLLLLBBD...',
    '....BBBLLLLBBB....',
    '....BBBB..BBBB....',
    '....DDDD..DDDD....',
  ],
  montre: [...K4,
    '...BBBBBBBBBBDDD',
    '..DBBBLLLLBBB...',
    '..DBBLLLLLLBB...',
    '...BBBLLLLBBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
  timide: [...K4,
    '...BBBBBBBBBB...',
    '..DBBBLLLLBBBD..',
    '...DDLLLLLLDD...',
    '...BBDDDDDDBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
  rugit: [
    'WW______________WW',
    'DD______________DD',
    'DD______________DD',
    'DDBBBBLLLLLLBBBBDD',
    'DD______________DD',
    'DD______________DD',
    '.DD.BBLLLLLLBB.DD.',
    '..DDBBBBBBBBBBDD..',
    '....BBBLLLLBBB....',
    '....BBLLLLLLBB....',
    '....BBBLLLLBBB....',
    '....BBBB..BBBB....',
    '....DDDD..DDDD....',
  ],
  // grille complète (tête redessinée 2 lignes plus bas)
  accroupi: [
    '..................',
    '..................',
    '...BBB......BBB...',
    '..BBKBB....BBKBB..',
    '..BBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBB..',
    '..BNNBBBBBBBBNNB..',
    '..BBNNBBBBBBNNBB..',
    '..BBBBBLLLLBBBBB..',
    '..BRBBLLNNLLBBRB..',
    '...BBBBLLLLBBBB...',
    '..DBBBBBBBBBBBBD..',
    '.DDBBBLLLLLLBBBDD.',
    'DD.BBBBLLLLBBBB.DD',
    '...BBBBB..BBBBB...',
    '..DDDDDD..DDDDDD..',
  ],
  // vue de dos, grille complète
  dos: [
    '..BBB......BBB..',
    '.BBKBB....BBKBB.',
    '.BBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBB.',
    '.BBBBBBBBBBBBBB.',
    '..BBBBBBBBBBBB..',
    '...BBBBBBBBBB...',
    '...BBBBBBBBBB...',
    '..DBBBBLLBBBBD..',
    '..DBBBLLLLBBBD..',
    '...BBBBLLBBBB...',
    '...BBBB..BBBB...',
    '...DDDD..DDDD...',
  ],
};

// lignes d'yeux (4 et 5)
const YEUX = {
  normal: null,
  cligne: ['.BBBBBBBBBBBBBB.', '.BBNNBBBBBBNNBB.'],
  content: ['.BBNNBBBBBBNNBB.', '.BNBBNBBBBNBBNB.'],
  surpris: ['.BNWNBBBBBBNWNB.', '.BNNNBBBBBBNNNB.'],
  regardeG: ['.BWNBBBBBBWNBBB.', '.BNNBBBBBBNNBBB.'],
  regardeD: ['.BBBWNBBBBBBWNB.', '.BBBNNBBBBBBNNB.'],
  determine: ['.BNNBBBBBBBBNNB.', '.BBNNBBBBBBNNBB.'],
  brillant: ['.BBWGBBBBBBWGBB.', '.BBGGBBBBBBGGBB.'],
  determineBrillant: ['.BWGBBBBBBBBGWB.', '.BBGGBBBBBBGGBB.'],
  timide: ['.BBBBBBBBBBBBBB.', '.BNWBBBBBBNWBBB.'],
};
// bouche : lignes 7 et 8
const BOUCHE = {
  normal: null,
  ouverte: ['.BRBBLLNNLLBBRB.', '..BBBLLNNLLBBB..'],
  sourire: ['.BRBBLLNNLLBBRB.', '..BBBBNLLNBBBB..'],
  rugit: ['.BBBLNWNNWNLBBB.', '..BBLNNNNNNLBB..'],
  timide: ['.BSSBLLNNLLBSSB.', '..BBBBLLLLBBBB..'],
};

// poses prêtes à l'emploi
const POSE_DEFS = {
  repos: { corps: 'repos' },
  cligne: { corps: 'repos', yeux: 'cligne' },
  sourire: { corps: 'repos', bouche: 'sourire' },
  tapeA: { corps: 'tapeA', yeux: 'regardeD' },
  tapeB: { corps: 'tapeB', yeux: 'regardeD' },
  content: { corps: 'repos', yeux: 'content', bouche: 'sourire' },
  hourra: { corps: 'hourra', yeux: 'content', bouche: 'ouverte' },
  surpris: { corps: 'repos', yeux: 'surpris', bouche: 'ouverte' },
  salut: { corps: 'salut', yeux: 'content', bouche: 'sourire' },
  montre: { corps: 'montre', yeux: 'regardeD', bouche: 'sourire' },
  determine: { corps: 'repos', yeux: 'determine' },
  regardeG: { corps: 'repos', yeux: 'regardeG' },
  regardeD: { corps: 'repos', yeux: 'regardeD' },
  parle: { corps: 'repos', bouche: 'ouverte' },
  parleFerme: { corps: 'repos', bouche: 'normal' },
  timide: { corps: 'timide', yeux: 'timide', bouche: 'timide' },
  yeuxBrillants: { corps: 'repos', yeux: 'brillant' },
  rugit: { corps: 'rugit', yeux: 'determine', bouche: 'rugit' },
  rugitBrillant: { corps: 'rugit', yeux: 'determineBrillant', bouche: 'rugit' },
  accroupi: { corps: 'accroupi' },
  dos: { corps: 'dos' },
};

export const POSES = Object.keys(POSE_DEFS);

// compose la grille finale 18 x 16 (tête + yeux + bouche + corps)
export function grille(pose = 'repos') {
  const def = POSE_DEFS[pose] || POSE_DEFS.repos;
  const { corps = 'repos', yeux = 'normal', bouche = 'normal' } = def;
  const g = TETE.concat(Array(6).fill('................'));
  if (YEUX[yeux]) { g[4] = YEUX[yeux][0]; g[5] = YEUX[yeux][1]; }
  if (BOUCHE[bouche]) { g[7] = BOUCHE[bouche][0]; g[8] = BOUCHE[bouche][1]; }
  const p = g.map((l) => '.' + l + '.');
  const c = CORPS[corps];
  c.forEach((ligne, i) => {
    const y = 16 - c.length + i;
    const l18 = ligne.length === 18 ? ligne : '_' + ligne + '_';
    p[y] = [...l18].map((ch, x) => (ch === '_' ? p[y][x] : ch)).join('');
  });
  return p;
}

// liste des pixels colorés { x, y, c }
export function pixels(pose = 'repos') {
  const out = [];
  grille(pose).forEach((ligne, y) => [...ligne].forEach((ch, x) => {
    if (ch !== '.' && PALETTE[ch]) out.push({ x, y, c: PALETTE[ch] });
  }));
  return out;
}

// SVG net : un rect par pixel, en coordonnées de grille, mis à l'échelle par width/height
export function blooSVG({ pose = 'repos', px = 6 } = {}) {
  const rects = pixels(pose)
    .map((p) => `<rect x="${p.x}" y="${p.y}" width="1.02" height="1.02" fill="${p.c}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" width="${LARGEUR * px}" height="${HAUTEUR * px}" shape-rendering="crispEdges" role="img" aria-label="BLOO">${rects}</svg>`;
}

// dessine BLOO dans un contexte 2D existant (coin haut-gauche x,y, taille d'un pixel = echelle)
export function drawBloo(ctx, { pose = 'repos', x = 0, y = 0, px = 6 } = {}) {
  ctx.imageSmoothingEnabled = false;
  for (const p of pixels(pose)) {
    ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(x + p.x * px), Math.round(y + p.y * px), Math.ceil(px), Math.ceil(px));
  }
}

// canvas transparent de 18*px x 16*px
export function blooCanvas({ pose = 'repos', px = 6 } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(LARGEUR * px);
  c.height = Math.round(HAUTEUR * px);
  c.style.imageRendering = 'pixelated';
  const ctx = c.getContext('2d');
  drawBloo(ctx, { pose, px });
  return c;
}
