// Module BARS : liste des 8 bars du BaBa Group + logos (PNG fourni ou badge généré en canvas).

export const BARS = [
  { id: 'baba',       name: 'BaBa Bar',    colors: { primary: '#C8102E', secondary: '#6E0716', text: '#FFD54A' }, logo: 'assets/logos/baba.png' },
  { id: 'goodfellas', name: 'Good Fellas', colors: { primary: '#0F5A36', secondary: '#062618', text: '#F1D27A' }, logo: 'assets/logos/goodfellas.png' },
  { id: 'oppa',       name: 'Oppa Bar',    colors: { primary: '#FF4FA3', secondary: '#7E1452', text: '#FFFFFF' }, logo: 'assets/logos/oppa.png' },
  { id: 'tomcats',    name: "Tomcat's",    colors: { primary: '#FF7A00', secondary: '#161616', text: '#FFFFFF' }, logo: 'assets/logos/tomcats.png' },
  { id: 'thepimp',    name: 'The PimP',    colors: { primary: '#6A1B9A', secondary: '#250838', text: '#FFD54A' }, logo: 'assets/logos/thepimp.png' },
  { id: 'onlyfuns',   name: 'OnlyFuns',    colors: { primary: '#38B6F5', secondary: '#E8488F', text: '#FFFFFF' }, logo: 'assets/logos/onlyfuns.png' },
  { id: 'soi6',       name: 'Soi 6 Bar',   colors: { primary: '#1E6BFF', secondary: '#0A0A0A', text: '#FFFFFF' }, logo: 'assets/logos/soi6.png' },
  { id: 'bts',        name: 'BTS Bar',     colors: { primary: '#7B3FE4', secondary: '#241052', text: '#FFFFFF' }, logo: 'assets/logos/bts.png' },
];

export function getBar(id) {
  return BARS.find(b => b.id === id);
}

// ---------- Mise en page du logo sur la photo ----------

// aspect = hauteur / largeur du logo (1 = carré, valeur par défaut)
export function logoRect(W, H, aspect = 1) {
  const m = Math.min(W, H);
  // surface constante quel que soit le format du logo (un logo large n'est pas minuscule)
  const a = aspect > 0 ? aspect : 1;
  const side = 0.26 * m;
  let w = side / Math.sqrt(a), h = side * Math.sqrt(a);
  const k = Math.min(1, (0.46 * W) / w, (0.32 * H) / h);
  w = Math.round(w * k); h = Math.round(h * k);
  const margin = Math.round(0.035 * m);
  return { x: W - margin - w, y: H - margin - h, w, h };
}

export async function drawBarLogo(ctx, bar, W, H) {
  if (!bar) return;
  const img = await loadBarLogo(bar);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const r = logoRect(W, H, iw && ih ? ih / iw : 1);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, r.x, r.y, r.w, r.h);
  ctx.restore();
}

// ---------- Chargement (PNG réel sinon badge) avec cache par id ----------

const cache = new Map();

export function loadBarLogo(bar) {
  if (!bar) return Promise.reject(new Error('bar manquant'));
  if (!cache.has(bar.id)) {
    const p = loadPng(bar.logo).catch(() => makeBadge(bar));
    cache.set(bar.id, p);
  }
  return cache.get(bar.id);
}

// Badge généré, toujours affiché sur l'accueil (même quand le vrai PNG existe)
const badgeCache = new Map();
export function loadBarBadge(bar) {
  // badge rond + vrai logo au centre ; sans PNG : badge 100 % dessiné
  if (!badgeCache.has(bar.id)) badgeCache.set(bar.id, loadPng(bar.logo).then((img) => makeBadge(bar, img), () => makeBadge(bar)));
  return badgeCache.get(bar.id);
}

function loadPng(src) {
  return new Promise((resolve, reject) => {
    if (!src) return reject(new Error('pas de logo'));
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => (img.naturalWidth > 0 ? resolve(img) : reject(new Error('logo vide')));
    img.onerror = () => reject(new Error('logo absent'));
    img.src = src;
  });
}

// ---------- Badge de remplacement ----------

const FONT = "Fredoka, 'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif";
const S = 512, C = 256;
const DARK = '#0B0812';

// Style propre à chaque badge : textes de l'anneau, texte central, motif, couleur d'accent
const BADGE = {
  baba:       { top: 'BABA BAR', bottom: 'PATTAYA', center: 'BaBa',  motif: 'crown',  accent: '#FFD54A' },
  goodfellas: { top: 'GOOD',     bottom: 'FELLAS',  center: 'GF',    motif: 'fedora', accent: '#D4AF37' },
  oppa:       { top: 'OPPA',     bottom: 'BAR',     center: 'Oppa',  motif: 'heart',  accent: '#FFC2E2' },
  tomcats:    { top: "TOMCAT'S", bottom: 'PATTAYA', center: "Tomcat's", motif: 'cat', accent: '#FFB347' },
  thepimp:    { top: 'THE',      bottom: 'PIMP',    center: 'PimP',  motif: 'diamond', accent: '#E6B422' },
  onlyfuns:   { top: 'ONLY',     bottom: 'FUNS',    center: 'OnlyFuns', motif: 'martini', accent: '#FFE3F0' },
  bts:        { top: 'BTS',      bottom: 'BAR',     center: 'BTS',   motif: 'mic',    accent: '#C9A7FF' },
};

async function waitFont() {
  try {
    if (!document.fonts || !document.fonts.load) return;
    await Promise.race([
      document.fonts.load('700 64px Fredoka'),
      new Promise(r => setTimeout(r, 3000)),
    ]);
  } catch (e) { /* repli sur les polices système */ }
}

async function makeBadge(bar, logo = null) {
  await waitFont();
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const st = BADGE[bar.id] || { top: bar.name.toUpperCase(), bottom: 'PATTAYA', center: bar.name, motif: 'star', accent: '#FFFFFF' };
  if (logo) drawGeneric(ctx, bar, st, logo);
  else if (bar.id === 'soi6') drawSoi6(ctx, bar);
  else drawGeneric(ctx, bar, st);
  return cv;
}

// --- utilitaires de dessin ---

function circle(ctx, r, x = C, y = C) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function shade(hex, f) {
  // f > 0 éclaircit, f < 0 assombrit
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
  return `rgb(${r},${g},${b})`;
}

function withShadow(ctx, fn) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  fn();
  ctx.restore();
}

// Texte sur arc, réduit automatiquement pour tenir dans maxAng (radians)
function arcText(ctx, text, r, top, size, maxAng, fill, stroke = DARK) {
  const chars = [...text];
  let widths, spacing, total;
  const measure = () => {
    ctx.font = `700 ${size}px ${FONT}`;
    spacing = size * 0.1;
    widths = chars.map(c => ctx.measureText(c).width);
    total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  };
  measure();
  if (total / r > maxAng) { size *= maxAng / (total / r); measure(); }
  const ang = total / r;
  const mid = top ? -Math.PI / 2 : Math.PI / 2;
  let acc = 0;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  chars.forEach((ch, i) => {
    const off = (acc + widths[i] / 2) / r;
    const a = top ? mid - ang / 2 + off : mid + ang / 2 - off;
    ctx.save();
    ctx.translate(C + r * Math.cos(a), C + r * Math.sin(a));
    ctx.rotate(top ? a + Math.PI / 2 : a - Math.PI / 2);
    ctx.strokeText(ch, 0, 0);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    acc += widths[i] + spacing;
  });
  ctx.restore();
}

// Texte droit centré, réduit pour tenir dans maxW
function fitText(ctx, text, x, y, maxW, size, fill, stroke = DARK, strokeRatio = 0.14) {
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width;
  if (w > maxW) { size *= maxW / w; ctx.font = `700 ${size}px ${FONT}`; }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = size * strokeRatio;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function star(ctx, x, y, R, fill, stroke = DARK, lw = 3) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? R * 0.45 : R;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
}

function sparkle(ctx, x, y, R, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? R * 0.22 : R;
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}

function outlined(ctx, path, fill, lw = 6) {
  path();
  ctx.lineWidth = lw; ctx.strokeStyle = DARK; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
}

// --- badge générique : anneau + disque + motif + nom ---

function drawGeneric(ctx, bar, st, logo = null) {
  const { primary, secondary, text } = bar.colors;
  const acc = st.accent;

  // Contour sombre + ombre portée
  withShadow(ctx, () => { circle(ctx, 248); ctx.fillStyle = DARK; ctx.fill(); });

  // Anneau extérieur
  const g = ctx.createLinearGradient(0, 10, 0, S - 10);
  g.addColorStop(0, shade(primary, 0.18));
  g.addColorStop(1, shade(primary, -0.3));
  circle(ctx, 238); ctx.fillStyle = g; ctx.fill();

  // Filets d'accent
  circle(ctx, 229); ctx.lineWidth = 4; ctx.strokeStyle = acc; ctx.stroke();

  // Disque intérieur
  circle(ctx, 180); ctx.fillStyle = DARK; ctx.fill();
  const rg = ctx.createRadialGradient(C - 50, C - 70, 20, C, C, 175);
  // avec logo : disque sombre teinté pour que les logos blancs comme colorés ressortent
  rg.addColorStop(0, logo ? shade(primary, -0.55) : shade(secondary, 0.25));
  rg.addColorStop(1, logo ? '#07070C' : shade(secondary, -0.25));
  circle(ctx, 172); ctx.fillStyle = rg; ctx.fill();
  circle(ctx, 163); ctx.lineWidth = 3; ctx.strokeStyle = acc; ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1;

  // Points décoratifs sur l'anneau, côté gauche et droit
  star(ctx, C - 206, C, 15, acc);
  star(ctx, C + 206, C, 15, acc);

  // Textes de l'anneau
  arcText(ctx, st.top, 206, true, 46, 2.3, text);
  arcText(ctx, st.bottom, 206, false, 40, 2.3, text);

  // Motif + nom au centre
  if (logo) {
    // vrai logo, ajusté pour tenir dans le disque (demi-diagonale ≤ 150 px)
    const iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height;
    // le plus grand possible : largeur ≤ 320, hauteur ≤ 270, demi-diagonale ≤ 190, découpé au disque
    const k = Math.min(320 / iw, 270 / ih, (2 * 190) / Math.hypot(iw, ih));
    const w = iw * k, h = ih * k;
    ctx.save();
    circle(ctx, 170); ctx.clip();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo, C - w / 2, C - h / 2, w, h);
    ctx.restore();
  } else {
    const motif = MOTIFS[st.motif] || MOTIFS.star;
    motif(ctx, C, C - 62, bar, st);
    fitText(ctx, st.center, C, C + 62, 250, st.center.length <= 3 ? 110 : 96, text, DARK, 0.16);
  }

  // Reflet léger en haut
  ctx.save();
  circle(ctx, 238); ctx.clip();
  const hl = ctx.createLinearGradient(0, 18, 0, C - 120);
  hl.addColorStop(0, 'rgba(255,255,255,0.22)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath(); ctx.ellipse(C, C - 120, 210, 130, 0, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = hl; ctx.fill();
  ctx.restore();
}

// Motifs : dessinés autour de (x, y), environ 120 px de large
const MOTIFS = {
  crown(ctx, x, y, bar, st) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - 62, y + 34);
      ctx.lineTo(x - 70, y - 26);
      ctx.lineTo(x - 34, y + 2);
      ctx.lineTo(x, y - 44);
      ctx.lineTo(x + 34, y + 2);
      ctx.lineTo(x + 70, y - 26);
      ctx.lineTo(x + 62, y + 34);
      ctx.closePath();
    }, st.accent);
    [[-70, -26], [0, -44], [70, -26]].forEach(([dx, dy]) => outlined(ctx, () => circle(ctx, 9, x + dx, y + dy), '#FFFFFF', 4));
    outlined(ctx, () => { ctx.beginPath(); ctx.rect(x - 62, y + 22, 124, 14); }, shade(st.accent, -0.2), 4);
    outlined(ctx, () => circle(ctx, 7, x, y + 6), bar.colors.primary, 3);
  },

  fedora(ctx, x, y, bar, st) {
    // bord du chapeau
    outlined(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y + 26, 82, 18, 0, 0, Math.PI * 2); }, '#151515');
    // calotte
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - 46, y + 26);
      ctx.bezierCurveTo(x - 50, y - 20, x - 40, y - 42, x - 14, y - 36);
      ctx.quadraticCurveTo(x, y - 26, x + 14, y - 36);
      ctx.bezierCurveTo(x + 40, y - 42, x + 50, y - 20, x + 46, y + 26);
      ctx.closePath();
    }, '#1E1E1E');
    // ruban doré
    outlined(ctx, () => { ctx.beginPath(); ctx.rect(x - 47, y + 4, 94, 16); }, st.accent, 4);
    star(ctx, x - 92, y - 14, 10, st.accent, DARK, 2);
    star(ctx, x + 92, y - 14, 10, st.accent, DARK, 2);
  },

  heart(ctx, x, y, bar, st) {
    const heart = (hx, hy, s) => () => {
      ctx.beginPath();
      ctx.moveTo(hx, hy + s * 0.9);
      ctx.bezierCurveTo(hx - s * 1.4, hy - s * 0.1, hx - s * 0.7, hy - s * 1.1, hx, hy - s * 0.45);
      ctx.bezierCurveTo(hx + s * 0.7, hy - s * 1.1, hx + s * 1.4, hy - s * 0.1, hx, hy + s * 0.9);
      ctx.closePath();
    };
    outlined(ctx, heart(x, y + 4, 44), '#FFFFFF');
    outlined(ctx, heart(x, y + 6, 28), bar.colors.primary, 0);
    sparkle(ctx, x - 70, y - 22, 18, st.accent);
    sparkle(ctx, x + 72, y - 6, 14, '#FFFFFF');
    sparkle(ctx, x + 52, y - 40, 9, st.accent);
  },

  cat(ctx, x, y, bar, st) {
    const p = bar.colors.primary;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - 52, y + 36);
      ctx.quadraticCurveTo(x - 62, y - 6, x - 50, y - 18);
      ctx.lineTo(x - 50, y - 50);
      ctx.lineTo(x - 22, y - 30);
      ctx.quadraticCurveTo(x, y - 36, x + 22, y - 30);
      ctx.lineTo(x + 50, y - 50);
      ctx.lineTo(x + 50, y - 18);
      ctx.quadraticCurveTo(x + 62, y - 6, x + 52, y + 36);
      ctx.quadraticCurveTo(x, y + 52, x - 52, y + 36);
      ctx.closePath();
    }, p);
    // intérieur des oreilles
    ctx.fillStyle = DARK;
    [[-1], [1]].forEach(([s]) => {
      ctx.beginPath();
      ctx.moveTo(x + s * 42, y - 38); ctx.lineTo(x + s * 42, y - 22); ctx.lineTo(x + s * 28, y - 28); ctx.closePath(); ctx.fill();
    });
    // yeux en amande
    [-1, 1].forEach(s => {
      ctx.beginPath(); ctx.ellipse(x + s * 22, y + 2, 11, 8, s * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE14D'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = DARK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + s * 22, y + 2, 3, 7, 0, 0, Math.PI * 2); ctx.fillStyle = DARK; ctx.fill();
    });
    // nez + moustaches
    ctx.beginPath(); ctx.moveTo(x - 6, y + 16); ctx.lineTo(x + 6, y + 16); ctx.lineTo(x, y + 23); ctx.closePath();
    ctx.fillStyle = DARK; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = DARK;
    [-1, 1].forEach(s => {
      [[-4, -8], [2, 2]].forEach(([d1, d2]) => {
        ctx.beginPath(); ctx.moveTo(x + s * 14, y + 22 + d1 / 2); ctx.lineTo(x + s * 70, y + 18 + d2 * 2); ctx.stroke();
      });
    });
  },

  diamond(ctx, x, y, bar, st) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - 30, y - 34); ctx.lineTo(x + 30, y - 34); ctx.lineTo(x + 56, y - 8);
      ctx.lineTo(x, y + 44); ctx.lineTo(x - 56, y - 8); ctx.closePath();
    }, '#E9F6FF');
    ctx.save();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,60,120,0.55)';
    ctx.beginPath();
    ctx.moveTo(x - 56, y - 8); ctx.lineTo(x + 56, y - 8);
    ctx.moveTo(x - 30, y - 34); ctx.lineTo(x - 14, y - 8); ctx.lineTo(x, y + 44);
    ctx.moveTo(x + 30, y - 34); ctx.lineTo(x + 14, y - 8); ctx.lineTo(x, y + 44);
    ctx.moveTo(x - 14, y - 8); ctx.lineTo(x, y - 34); ctx.lineTo(x + 14, y - 8);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(x - 30, y - 34); ctx.lineTo(x, y - 34); ctx.lineTo(x - 14, y - 8); ctx.lineTo(x - 56, y - 8); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    sparkle(ctx, x - 78, y - 26, 16, st.accent);
    sparkle(ctx, x + 80, y + 6, 13, st.accent);
    sparkle(ctx, x + 48, y - 46, 9, '#FFFFFF');
  },

  martini(ctx, x, y, bar, st) {
    // verre
    outlined(ctx, () => {
      ctx.beginPath(); ctx.moveTo(x - 48, y - 38); ctx.lineTo(x + 48, y - 38); ctx.lineTo(x, y + 8); ctx.closePath();
    }, 'rgba(255,255,255,0.95)');
    ctx.beginPath(); ctx.moveTo(x - 36, y - 26); ctx.lineTo(x + 36, y - 26); ctx.lineTo(x, y + 2); ctx.closePath();
    ctx.fillStyle = bar.colors.primary; ctx.fill();
    outlined(ctx, () => { ctx.beginPath(); ctx.rect(x - 4, y + 6, 8, 30); }, '#FFFFFF', 4);
    outlined(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y + 38, 26, 7, 0, 0, Math.PI * 2); }, '#FFFFFF', 4);
    // olive + pique
    ctx.lineWidth = 4; ctx.strokeStyle = DARK;
    ctx.beginPath(); ctx.moveTo(x + 6, y - 20); ctx.lineTo(x + 34, y - 54); ctx.stroke();
    outlined(ctx, () => circle(ctx, 9, x + 16, y - 32), '#7CC242', 3);
    // bulles / étoiles
    sparkle(ctx, x - 74, y - 20, 17, st.accent);
    sparkle(ctx, x + 72, y + 4, 14, '#FFFFFF');
    outlined(ctx, () => circle(ctx, 6, x - 56, y + 16), bar.colors.primary, 3);
  },

  mic(ctx, x, y, bar, st) {
    // tête du micro
    outlined(ctx, () => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 22, y - 50, 44, 64, 22) : ctx.rect(x - 22, y - 50, 44, 64); }, '#E8E8F0');
    ctx.save();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(30,20,60,0.45)';
    for (let i = -36; i <= 4; i += 10) { ctx.beginPath(); ctx.moveTo(x - 18, y + i); ctx.lineTo(x + 18, y + i); ctx.stroke(); }
    ctx.restore();
    // arceau + pied
    ctx.lineWidth = 9; ctx.strokeStyle = DARK;
    ctx.beginPath(); ctx.arc(x, y - 4, 34, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + 42); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = st.accent;
    ctx.beginPath(); ctx.arc(x, y - 4, 34, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + 42); ctx.stroke();
    // étoiles
    star(ctx, x - 70, y - 20, 16, st.accent);
    star(ctx, x + 70, y - 20, 16, st.accent);
    star(ctx, x - 52, y + 22, 9, '#FFFFFF', DARK, 2);
    star(ctx, x + 52, y + 22, 9, '#FFFFFF', DARK, 2);
  },

  star(ctx, x, y, bar, st) {
    star(ctx, x, y, 40, st.accent, DARK, 5);
  },
};

// --- badge Soi 6 Bar : barre de gouvernail noire, disque bleu, boule blanche "6" ---

function drawSoi6(ctx, bar) {
  const blue = bar.colors.primary;
  const black = '#0A0A0A';
  const N = 8;

  // Poignées du gouvernail (contour clair puis noir, pour rester lisible sur photo sombre)
  const handles = (color, extra) => {
    ctx.save();
    ctx.fillStyle = color; ctx.strokeStyle = color;
    for (let i = 0; i < N; i++) {
      const a = (i * Math.PI * 2) / N - Math.PI / 2 + Math.PI / N;
      ctx.lineWidth = 26 + extra * 2;
      ctx.beginPath();
      ctx.moveTo(C + 180 * Math.cos(a), C + 180 * Math.sin(a));
      ctx.lineTo(C + 224 * Math.cos(a), C + 224 * Math.sin(a));
      ctx.stroke();
      circle(ctx, 20 + extra, C + 230 * Math.cos(a), C + 230 * Math.sin(a));
      ctx.fill();
    }
    ctx.restore();
  };
  withShadow(ctx, () => handles('rgba(235,242,255,0.95)', 4));
  handles(black, 0);

  // Jante noire du gouvernail
  withShadow(ctx, () => { circle(ctx, 208); ctx.fillStyle = 'rgba(235,242,255,0.95)'; ctx.fill(); });
  circle(ctx, 204); ctx.fillStyle = black; ctx.fill();

  // Disque bleu
  const g = ctx.createRadialGradient(C - 60, C - 70, 20, C, C, 190);
  g.addColorStop(0, shade(blue, 0.25));
  g.addColorStop(1, shade(blue, -0.35));
  circle(ctx, 186); ctx.fillStyle = g; ctx.fill();
  circle(ctx, 178); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();

  // Rayons du gouvernail visibles entre la boule et la jante
  ctx.save();
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < N; i++) {
    const a = (i * Math.PI * 2) / N - Math.PI / 2 + Math.PI / N;
    ctx.beginPath();
    ctx.moveTo(C + 96 * Math.cos(a), C + 96 * Math.sin(a));
    ctx.lineTo(C + 180 * Math.cos(a), C + 180 * Math.sin(a));
    ctx.stroke();
  }
  ctx.restore();

  // "SOI" en haut, "BAR" en bas
  arcText(ctx, 'SOI', 140, true, 60, 1.6, '#FFFFFF', black);
  arcText(ctx, 'BAR', 140, false, 56, 1.6, '#FFFFFF', black);
  star(ctx, C - 140, C, 12, '#FFFFFF', black, 3);
  star(ctx, C + 140, C, 12, '#FFFFFF', black, 3);

  // Boule blanche centrale
  withShadow(ctx, () => { circle(ctx, 92); ctx.fillStyle = black; ctx.fill(); });
  const wg = ctx.createRadialGradient(C - 30, C - 36, 8, C, C, 90);
  wg.addColorStop(0, '#FFFFFF');
  wg.addColorStop(0.7, '#EEF2F8');
  wg.addColorStop(1, '#BCC6D6');
  circle(ctx, 86); ctx.fillStyle = wg; ctx.fill();

  // Reflet
  ctx.beginPath(); ctx.ellipse(C - 34, C - 52, 26, 12, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();

  // Gros "6"
  fitText(ctx, '6', C, C + 8, 120, 150, blue, black, 0.08);
}
