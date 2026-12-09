// Bear Tag — module STICKERS : stickers PNG transparents posés sur la photo.
// CSS injecté dans <head> (classes préfixées st-). Dépendance : js/mascot.js (BLOO).
//
// Sticker : { id, src, x, y, w, rot, pixel?, ref? }
//   x,y = centre normalisé 0..1 ; w = largeur / largeur de la photo ; rot en radians.
//   pixel = true pour BLOO (rendu net, sans lissage) ; ref = id du catalogue.
// Géométrie commune écran/export : centre (x*W, y*H), largeur w*W, hauteur = largeur * ratio
// naturel de l'image, rotation rot autour du centre. L'écran utilise des % du layer, l'export
// des pixels natifs : le rendu est identique tant que le layer a le ratio de la photo.

import { blooCanvas, pixels as blooPixels } from './mascot.js';

const MANIFEST_URL = 'assets/stickers/manifest.json';
const W_MIN = 0.06, W_MAX = 0.9, W_DEFAULT = 0.22;
const BLOO_PX = 24;            // taille d'un pixel BLOO dans le PNG intégré (net même en grand)
const EMOJI_SIZE = 256;
const FONT_STACK = '"Fredoka", "Arial Black", "Segoe UI", system-ui, sans-serif';
const UI_FONT = '"Fredoka", "Noto Sans Thai", "Leelawadee UI", "Thonburi", system-ui, sans-serif';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
let uidN = 0;
const uid = () => 'st' + Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 6);

// ---------------------------------------------------------------------------
// Chargement des images (cache par src) — utilisé par l'écran et l'export
// ---------------------------------------------------------------------------

const imgCache = new Map(); // src -> Promise<HTMLImageElement|null>

function loadImage(src) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        resolve(im);
      };
      im.onerror = () => { imgCache.delete(src); resolve(null); };
      im.src = src;
    }));
  }
  return imgCache.get(src);
}

// ---------------------------------------------------------------------------
// Catalogue : manifest (chibis) + pack intégré (BLOO + emojis)
// ---------------------------------------------------------------------------

let catalogPromise = null;

export function loadStickerCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([loadManifest(), builtinPack()])
      .then(([chibi, builtin]) => chibi.concat(builtin))
      .catch(() => { catalogPromise = null; return []; });
  }
  return catalogPromise;
}

async function loadManifest() {
  try {
    const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
    if (!res.ok) return [];
    const data = await res.json();
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.stickers) ? data.stickers : []);
    return arr
      .filter((it) => it && typeof it.src === 'string' && it.src)
      .map((it, i) => ({
        id: String(it.id || 'chibi-' + i),
        src: it.src,
        name: String(it.name || it.id || 'Sticker'),
        group: it.group === 'kawaii' ? 'kawaii' : 'chibi',
        pixel: !!it.pixel,
      }));
  } catch (_) {
    return []; // pas de manifest (ou JSON invalide) : on continue avec le pack intégré
  }
}

let builtinCache = null;
function builtinPack() {
  if (!builtinCache) {
    builtinCache = (async () => {
      const out = [];
      // BLOO : poses choisies, recadrées sur les pixels visibles
      const poses = [
        ['content', 'BLOO Happy'], ['hourra', 'BLOO Yay'], ['salut', 'BLOO Hi'],
        ['timide', 'BLOO Shy'], ['yeuxBrillants', 'BLOO Wow'], ['rugit', 'BLOO Roar'],
      ];
      for (const [pose, name] of poses) {
        try { out.push({ id: 'bloo-' + pose, src: blooDataURL(pose), name, group: 'bloo', pixel: true }); } catch (_) { /* rien */ }
      }
      await waitFont();
      for (const [id, name, fn] of EMOJIS) {
        try { out.push({ id: 'emoji-' + id, src: dieCut(fn), name, group: 'emoji' }); } catch (_) { /* rien */ }
      }
      return out;
    })();
  }
  return builtinCache;
}

// BLOO -> PNG dataURL recadré (marge d'un pixel BLOO), sans lissage
function blooDataURL(pose) {
  const src = blooCanvas({ pose, px: BLOO_PX });
  const px = blooPixels(pose);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of px) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  if (!isFinite(x0)) return src.toDataURL('image/png');
  const pad = 1;
  const c = document.createElement('canvas');
  c.width = (x1 - x0 + 1 + pad * 2) * BLOO_PX;
  c.height = (y1 - y0 + 1 + pad * 2) * BLOO_PX;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, (pad - x0) * BLOO_PX, (pad - y0) * BLOO_PX);
  return c.toDataURL('image/png');
}

// attend Fredoka (pour LIVE / HOT), 1,2 s max
async function waitFont() {
  try {
    if (!document.fonts || !document.fonts.load) return;
    await Promise.race([document.fonts.load('700 64px "Fredoka"'), new Promise((r) => setTimeout(r, 1200))]);
  } catch (_) { /* rien */ }
}

// ---------------------------------------------------------------------------
// Emojis dessinés en canvas 256x256, avec contour blanc "découpé" + ombre douce
// ---------------------------------------------------------------------------

function mkCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function dieCut(drawFn) {
  const S = EMOJI_SIZE;
  const art = mkCanvas(S);
  const a = art.getContext('2d');
  a.lineJoin = 'round'; a.lineCap = 'round';
  drawFn(a);
  // silhouette blanche
  const sil = mkCanvas(S);
  const s = sil.getContext('2d');
  s.drawImage(art, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#FFFFFF';
  s.fillRect(0, 0, S, S);
  // contour : silhouette dilatée
  const ring = mkCanvas(S);
  const r = ring.getContext('2d');
  const R = 9;
  for (let i = 0; i < 32; i++) {
    const t = (i / 32) * TAU;
    r.drawImage(sil, Math.cos(t) * R, Math.sin(t) * R);
  }
  r.drawImage(sil, 0, 0);
  const out = mkCanvas(S);
  const o = out.getContext('2d');
  o.shadowColor = 'rgba(0,0,0,0.32)';
  o.shadowBlur = 8;
  o.shadowOffsetY = 3;
  o.drawImage(ring, 0, 0);
  o.shadowColor = 'transparent';
  o.drawImage(art, 0, 0);
  return out.toDataURL('image/png');
}

// --- formes utilitaires ---
function starPath(ctx, cx, cy, n, ro, ri, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro;
    const t = rot + (i * Math.PI) / n;
    ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * r, cy + Math.sin(t) * r);
  }
  ctx.closePath();
}

function sparklePath(ctx, cx, cy, r) {
  const k = r * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + k, cy - k, cx + r, cy);
  ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + r);
  ctx.quadraticCurveTo(cx - k, cy + k, cx - r, cy);
  ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - r);
  ctx.closePath();
}

function heartPath(ctx, cx, cy, s) {
  const P = (x, y) => [cx + x * s, cy + y * s];
  ctx.beginPath();
  ctx.moveTo(...P(0, -0.5));
  ctx.bezierCurveTo(...P(0, -0.85), ...P(-0.35, -1), ...P(-0.55, -1));
  ctx.bezierCurveTo(...P(-0.85, -1), ...P(-1.05, -0.75), ...P(-1.05, -0.42));
  ctx.bezierCurveTo(...P(-1.05, 0.05), ...P(-0.55, 0.45), ...P(0, 0.95));
  ctx.bezierCurveTo(...P(0.55, 0.45), ...P(1.05, 0.05), ...P(1.05, -0.42));
  ctx.bezierCurveTo(...P(1.05, -0.75), ...P(0.85, -1), ...P(0.55, -1));
  ctx.bezierCurveTo(...P(0.35, -1), ...P(0, -0.85), ...P(0, -0.5));
  ctx.closePath();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gloss(ctx, x, y, rx, ry, rot, alpha = 0.55) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function twinkle(ctx, x, y, r, color = '#FFFFFF') {
  ctx.save();
  ctx.fillStyle = color;
  sparklePath(ctx, x, y, r);
  ctx.fill();
  ctx.restore();
}

function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rad(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function flamePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(128, 28);
  ctx.bezierCurveTo(140, 75, 205, 100, 202, 160);
  ctx.bezierCurveTo(200, 205, 168, 232, 128, 232);
  ctx.bezierCurveTo(88, 232, 54, 205, 56, 160);
  ctx.bezierCurveTo(58, 125, 82, 108, 92, 78);
  ctx.bezierCurveTo(100, 100, 104, 112, 108, 122);
  ctx.bezierCurveTo(112, 90, 118, 58, 128, 28);
  ctx.closePath();
}

function drawFlame(ctx) {
  flamePath(ctx);
  ctx.fillStyle = rad(ctx, 128, 200, 10, 128, 160, 120, [[0, '#FFC21A'], [0.55, '#FF6A00'], [1, '#E3200B']]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 105);
  ctx.bezierCurveTo(140, 140, 168, 155, 166, 185);
  ctx.bezierCurveTo(164, 210, 148, 222, 128, 222);
  ctx.bezierCurveTo(108, 222, 90, 210, 90, 186);
  ctx.bezierCurveTo(90, 160, 118, 140, 128, 105);
  ctx.closePath();
  ctx.fillStyle = rad(ctx, 128, 200, 4, 128, 185, 50, [[0, '#FFFDE0'], [0.6, '#FFE45C'], [1, '#FFC400']]);
  ctx.fill();
}

function fitText(ctx, txt, weight, maxW, maxPx) {
  let px = maxPx;
  ctx.font = `${weight} ${px}px ${FONT_STACK}`;
  const w = ctx.measureText(txt).width;
  if (w > maxW) { px = Math.floor(px * maxW / w); ctx.font = `${weight} ${px}px ${FONT_STACK}`; }
  return px;
}

// [id, nom, dessin]
const EMOJIS = [
  ['heart', 'Love', (c) => {
    heartPath(c, 128, 134, 96);
    c.fillStyle = rad(c, 92, 80, 8, 128, 128, 140, [[0, '#FF9CCB'], [0.45, '#FF3E86'], [1, '#D80F5A']]);
    c.fill();
    c.lineWidth = 5; c.strokeStyle = '#B80A4C'; c.stroke();
    gloss(c, 80, 82, 26, 13, -0.7);
    gloss(c, 104, 70, 6, 6, 0, 0.8);
    twinkle(c, 182, 76, 18);
    twinkle(c, 200, 112, 9);
  }],
  ['star', 'Star', (c) => {
    starPath(c, 128, 138, 5, 108, 50);
    c.fillStyle = lin(c, 0, 30, 0, 240, [[0, '#FFF480'], [0.55, '#FFCC1A'], [1, '#FF9E00']]);
    c.lineWidth = 16; c.strokeStyle = '#FFB000';
    c.stroke(); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#E08A00'; c.stroke();
    // petit visage kawaii
    c.fillStyle = '#3A2A10';
    c.beginPath(); c.ellipse(108, 140, 7, 10, 0, 0, TAU); c.ellipse(148, 140, 7, 10, 0, 0, TAU); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.arc(110, 136, 3, 0, TAU); c.arc(150, 136, 3, 0, TAU); c.fill();
    c.strokeStyle = '#3A2A10'; c.lineWidth = 4;
    c.beginPath(); c.arc(128, 152, 9, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = 'rgba(255,110,120,0.55)';
    c.beginPath(); c.ellipse(92, 158, 9, 6, 0, 0, TAU); c.ellipse(164, 158, 9, 6, 0, 0, TAU); c.fill();
    gloss(c, 104, 92, 14, 7, -0.9, 0.6);
  }],
  ['crown', 'Queen', (c) => {
    const gold = lin(c, 0, 55, 0, 200, [[0, '#FFF3A0'], [0.4, '#FFCC2E'], [0.75, '#E79A00'], [1, '#FFD54A']]);
    c.beginPath();
    c.moveTo(52, 172); c.lineTo(40, 82); c.lineTo(88, 128); c.lineTo(128, 60);
    c.lineTo(168, 128); c.lineTo(216, 82); c.lineTo(204, 172); c.closePath();
    c.fillStyle = gold; c.fill();
    c.lineWidth = 6; c.strokeStyle = '#B57500'; c.stroke();
    roundRectPath(c, 46, 162, 164, 38, 12);
    c.fillStyle = lin(c, 0, 162, 0, 200, [[0, '#FFE070'], [1, '#D88A00']]); c.fill(); c.stroke();
    [[40, 82], [128, 60], [216, 82]].forEach(([x, y]) => {
      c.beginPath(); c.arc(x, y, 13, 0, TAU);
      c.fillStyle = rad(c, x - 4, y - 4, 1, x, y, 13, [[0, '#FFFFFF'], [0.4, '#FFE27A'], [1, '#E09A00']]);
      c.fill(); c.lineWidth = 4; c.stroke();
    });
    [[86, 181, 9, '#2F86FF'], [128, 181, 12, '#FF2E6A'], [170, 181, 9, '#2EDB8B']].forEach(([x, y, r, col]) => {
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill();
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.25)'; c.stroke();
      gloss(c, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.22, -0.5, 0.85);
    });
    gloss(c, 80, 130, 8, 22, 0.15, 0.45);
    twinkle(c, 176, 100, 12);
  }],
  ['fire', 'Fire', drawFlame],
  ['cocktail', 'Cocktail', (c) => {
    // verre
    c.beginPath(); c.moveTo(44, 58); c.lineTo(212, 58); c.lineTo(128, 150); c.closePath();
    c.fillStyle = 'rgba(205,240,255,0.55)'; c.fill();
    // liquide
    c.beginPath(); c.moveTo(60, 74); c.lineTo(196, 74); c.lineTo(128, 142); c.closePath();
    c.fillStyle = lin(c, 0, 74, 0, 142, [[0, '#FF7CC4'], [1, '#E6157A']]); c.fill();
    c.beginPath(); c.moveTo(44, 58); c.lineTo(212, 58); c.lineTo(128, 150); c.closePath();
    c.lineWidth = 6; c.strokeStyle = '#7FD8F5'; c.stroke();
    // pied
    c.lineWidth = 10; c.strokeStyle = '#9FE3F8';
    c.beginPath(); c.moveTo(128, 150); c.lineTo(128, 206); c.stroke();
    c.beginPath(); c.ellipse(128, 210, 46, 11, 0, 0, TAU);
    c.fillStyle = '#C4EEFB'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#7FD8F5'; c.stroke();
    // citron
    c.beginPath(); c.arc(66, 58, 26, Math.PI, 0); c.closePath();
    c.fillStyle = '#FFE55C'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#F2B800'; c.stroke();
    c.lineWidth = 2.5; c.strokeStyle = '#FFF7C2';
    for (let i = 1; i < 4; i++) { const t = Math.PI + (i * Math.PI) / 4; c.beginPath(); c.moveTo(66, 58); c.lineTo(66 + Math.cos(t) * 20, 58 + Math.sin(t) * 20); c.stroke(); }
    // cerise
    c.lineWidth = 4; c.strokeStyle = '#3E8E2E';
    c.beginPath(); c.moveTo(170, 76); c.quadraticCurveTo(180, 40, 200, 30); c.stroke();
    c.beginPath(); c.arc(166, 82, 16, 0, TAU);
    c.fillStyle = rad(c, 160, 76, 2, 166, 82, 16, [[0, '#FF7A8A'], [1, '#C8001E']]); c.fill();
    gloss(c, 161, 77, 5, 3, -0.6, 0.85);
    gloss(c, 92, 92, 5, 16, -0.6, 0.6);
    twinkle(c, 214, 116, 12);
  }],
  ['sparkles', 'Sparkle', (c) => {
    const g = lin(c, 0, 40, 0, 230, [[0, '#FFF8B0'], [0.5, '#FFD21F'], [1, '#FFAA00']]);
    [[106, 142, 90], [190, 68, 44], [194, 190, 30]].forEach(([x, y, r]) => {
      sparklePath(c, x, y, r);
      c.fillStyle = g; c.fill();
      c.lineWidth = 4; c.strokeStyle = '#F09A00'; c.stroke();
      gloss(c, x - r * 0.12, y - r * 0.3, r * 0.08, r * 0.2, 0, 0.75);
    });
  }],
  ['kiss', 'Kiss', (c) => {
    const fill = lin(c, 0, 80, 0, 192, [[0, '#FF5C7A'], [1, '#C4002A']]);
    c.beginPath(); // lèvre du haut
    c.moveTo(36, 130);
    c.bezierCurveTo(60, 110, 80, 80, 104, 84);
    c.bezierCurveTo(116, 86, 124, 96, 128, 100);
    c.bezierCurveTo(132, 96, 140, 86, 152, 84);
    c.bezierCurveTo(176, 80, 196, 110, 220, 130);
    c.bezierCurveTo(170, 140, 86, 140, 36, 130);
    c.closePath(); c.fillStyle = fill; c.fill();
    c.beginPath(); // lèvre du bas
    c.moveTo(36, 130);
    c.bezierCurveTo(86, 140, 170, 140, 220, 130);
    c.bezierCurveTo(198, 172, 162, 194, 128, 194);
    c.bezierCurveTo(94, 194, 58, 172, 36, 130);
    c.closePath(); c.fillStyle = fill; c.fill();
    c.lineWidth = 4; c.strokeStyle = '#8A0020';
    c.beginPath(); c.moveTo(40, 130); c.bezierCurveTo(86, 140, 170, 140, 216, 130); c.stroke();
    gloss(c, 150, 166, 22, 8, -0.15, 0.5);
    gloss(c, 100, 100, 14, 5, -0.4, 0.45);
    c.save(); heartPath(c, 206, 62, 18); c.fillStyle = '#FF3E86'; c.fill(); c.restore();
    c.save(); heartPath(c, 182, 36, 10); c.fillStyle = '#FF7CB0'; c.fill(); c.restore();
  }],
  ['champagne', 'Champagne', (c) => {
    // mousse qui jaillit
    c.fillStyle = '#FFF4C8';
    [[150, 46, 14], [168, 34, 10], [136, 30, 9], [178, 56, 8], [160, 18, 6], [124, 50, 7], [190, 36, 6]].forEach(([x, y, r]) => {
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    });
    c.save();
    c.translate(118, 150);
    c.rotate(0.42);
    c.scale(0.86, 0.86);
    // bouteille
    c.beginPath();
    c.moveTo(-14, -100); c.lineTo(14, -100); c.lineTo(14, -52);
    c.bezierCurveTo(14, -28, 38, -22, 38, 2);
    c.lineTo(38, 88); c.quadraticCurveTo(38, 100, 26, 100);
    c.lineTo(-26, 100); c.quadraticCurveTo(-38, 100, -38, 88);
    c.lineTo(-38, 2);
    c.bezierCurveTo(-38, -22, -14, -28, -14, -52);
    c.closePath();
    c.fillStyle = lin(c, -38, 0, 38, 0, [[0, '#0A3D27'], [0.35, '#178A57'], [1, '#062A1A']]);
    c.fill(); c.lineWidth = 4; c.strokeStyle = '#04200F'; c.stroke();
    // feuille d'or
    c.beginPath();
    c.moveTo(-16, -104); c.lineTo(16, -104); c.lineTo(16, -54);
    c.bezierCurveTo(16, -40, 24, -34, 28, -26); c.lineTo(-28, -26);
    c.bezierCurveTo(-24, -34, -16, -40, -16, -54); c.closePath();
    c.fillStyle = lin(c, -20, 0, 20, 0, [[0, '#C98A00'], [0.4, '#FFE27A'], [1, '#B07300']]);
    c.fill(); c.lineWidth = 3; c.strokeStyle = '#8A5A00'; c.stroke();
    // étiquette
    roundRectPath(c, -30, 22, 60, 44, 8);
    c.fillStyle = '#FFF6DC'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#D4A020'; c.stroke();
    c.fillStyle = '#D4A020';
    starPath(c, 0, 44, 5, 11, 5); c.fill();
    gloss(c, -22, 10, 5, 34, 0, 0.35);
    c.restore();
    twinkle(c, 60, 70, 14, '#FFE27A');
    twinkle(c, 206, 120, 10, '#FFE27A');
  }],
  ['music', 'Music', (c) => {
    const g = lin(c, 40, 40, 220, 220, [[0, '#9D6BFF'], [1, '#FF3EA5']]);
    c.fillStyle = g; c.strokeStyle = '#5A1FA8'; c.lineWidth = 5;
    c.beginPath(); // poutre + hampes
    c.moveTo(100, 66); c.lineTo(214, 40); c.lineTo(214, 162); c.lineTo(200, 162);
    c.lineTo(200, 76); c.lineTo(114, 96); c.lineTo(114, 184); c.lineTo(100, 184); c.closePath();
    c.fill(); c.stroke();
    [[80, 184], [180, 162]].forEach(([x, y]) => {
      c.beginPath(); c.ellipse(x, y, 32, 23, -0.4, 0, TAU); c.fill(); c.stroke();
      gloss(c, x - 10, y - 9, 10, 5, -0.4, 0.55);
    });
    gloss(c, 160, 58, 30, 4, -0.22, 0.45);
    twinkle(c, 60, 70, 14);
    twinkle(c, 40, 112, 8);
  }],
  ['diamond', 'Diamond', (c) => {
    const T0 = [78, 66], T1 = [128, 66], T2 = [178, 66];
    const G0 = [32, 108], G1 = [80, 108], G2 = [128, 108], G3 = [176, 108], G4 = [224, 108];
    const P = [128, 224];
    const facets = [
      [[G0, T0, G1], '#BFF7FF'], [[T0, G2, G1], '#7FE3FF'], [[T0, T1, G2], '#E2FCFF'],
      [[T1, T2, G2], '#A6EEFF'], [[T2, G3, G2], '#6AD6FF'], [[T2, G4, G3], '#9BE8FF'],
      [[G0, G1, P], '#4FC3FF'], [[G1, G2, P], '#8FE2FF'], [[G2, G3, P], '#2FA4F2'], [[G3, G4, P], '#1F88E0'],
    ];
    facets.forEach(([pts, col]) => {
      c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.closePath();
      c.fillStyle = col; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();
    });
    c.beginPath(); [T0, T2, G4, P, G0].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.closePath();
    c.lineWidth = 5; c.strokeStyle = '#1A6FC4'; c.stroke();
    twinkle(c, 92, 80, 16);
    twinkle(c, 200, 52, 12);
    twinkle(c, 56, 168, 9);
  }],
  ['live', 'LIVE', (c) => {
    roundRectPath(c, 20, 82, 216, 92, 30);
    c.fillStyle = lin(c, 0, 82, 0, 174, [[0, '#FF4D6A'], [1, '#E0002A']]); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#A8001F'; c.stroke();
    gloss(c, 128, 98, 90, 8, 0, 0.3);
    c.beginPath(); c.arc(62, 128, 20, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
    c.beginPath(); c.arc(62, 128, 12, 0, TAU); c.fillStyle = '#FFFFFF'; c.fill();
    fitText(c, 'LIVE', 700, 140, 64);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#FFFFFF';
    c.fillText('LIVE', 158, 132);
  }],
  ['hot', 'HOT', (c) => {
    c.save();
    c.translate(128, 150);
    c.rotate(-0.1);
    fitText(c, 'HOT', 700, 212, 112);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 16; c.strokeStyle = '#6E0A00'; c.strokeText('HOT', 0, 0);
    c.fillStyle = lin(c, 0, -46, 0, 46, [[0, '#FFF36B'], [0.45, '#FF9A00'], [1, '#FF2A00']]);
    c.fillText('HOT', 0, 0);
    c.restore();
    c.save(); c.translate(150, 6); c.scale(0.42, 0.42); drawFlame(c); c.restore();
    c.save(); c.translate(52, 34); c.scale(0.3, 0.3); drawFlame(c); c.restore();
  }],
];

// ---------------------------------------------------------------------------
// CSS injecté
// ---------------------------------------------------------------------------

const CSS = `
.st-layer{pointer-events:none}
.st-item{position:absolute;pointer-events:auto;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;transform-origin:50% 50%;z-index:1}
.st-item.st-active{cursor:grabbing}
.st-img{display:block;width:100%;height:auto;pointer-events:none;-webkit-user-drag:none;user-select:none;transition:filter .15s ease}
.st-item.st-pixel .st-img{image-rendering:crisp-edges}
.st-item.st-pixel .st-img{image-rendering:pixelated}
.st-item.st-active .st-img{filter:drop-shadow(0 6px 12px rgba(0,0,0,.45))}
.st-item.st-pop .st-img{animation:st-pop .34s cubic-bezier(.2,1.6,.4,1)}
@keyframes st-pop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}
.st-frame,.st-del,.st-rot{display:none}
.st-item.st-sel{z-index:2}
.st-item.st-sel .st-frame{display:block;position:absolute;inset:-7px;border:2px dashed rgba(255,255,255,.95);border-radius:10px;box-shadow:0 0 0 1px rgba(0,0,0,.35),inset 0 0 0 1px rgba(0,0,0,.25);pointer-events:none}
.st-item.st-sel .st-del,.st-item.st-sel .st-rot{display:flex}
.st-del,.st-rot{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2.5px solid #fff;align-items:center;justify-content:center;color:#fff;font:700 17px/1 ${UI_FONT};box-shadow:0 3px 10px rgba(0,0,0,.45);touch-action:none;-webkit-tap-highlight-color:transparent;padding:0;transform:rotate(var(--st-inv,0rad));z-index:3}
.st-del::before,.st-rot::before{content:"";position:absolute;inset:-10px;border-radius:50%}
.st-del{left:-7px;top:-7px;background:#FF3B5C;cursor:pointer}
.st-rot{left:calc(100% + 7px);top:calc(100% + 7px);background:linear-gradient(135deg,#2F86FF,#50B8FF);cursor:nwse-resize}
.st-del:active,.st-rot:active{filter:brightness(1.2)}
.st-root[hidden]{display:none}
.st-backdrop{position:fixed;inset:0;background:rgba(5,5,12,.55);opacity:0;transition:opacity .25s ease;z-index:1000;touch-action:none;-webkit-tap-highlight-color:transparent}
.st-sheet{position:fixed;left:0;right:0;bottom:0;margin:0 auto;max-width:560px;max-height:78vh;max-height:78dvh;box-sizing:border-box;background:#14141D;color:#fff;border-radius:24px 24px 0 0;border-top:1px solid rgba(255,255,255,.09);box-shadow:0 -12px 40px rgba(0,0,0,.55);padding:0 14px calc(14px + env(safe-area-inset-bottom));transform:translateY(105%);transition:transform .3s cubic-bezier(.2,.9,.25,1);z-index:1001;display:flex;flex-direction:column;font-family:${UI_FONT};-webkit-user-select:none;user-select:none}
.st-root.st-open .st-backdrop{opacity:1}
.st-root.st-open .st-sheet{transform:translateY(0)}
.st-root.st-swiping .st-sheet{transition:none}
.st-grab{touch-action:none;padding:10px 0 6px;cursor:grab}
.st-handle{width:44px;height:5px;border-radius:3px;background:rgba(255,255,255,.28);margin:0 auto 10px}
.st-title{font:700 20px/1 ${UI_FONT};text-align:center;letter-spacing:.3px}
.st-title span{color:rgba(255,255,255,.5);font-weight:600;font-size:16px}
.st-body{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;min-height:0;padding-bottom:4px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
.st-body::-webkit-scrollbar{width:6px}.st-body::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:3px}
.st-sec{font:700 14px/1 ${UI_FONT};text-transform:uppercase;letter-spacing:1.2px;color:#50F0FF;margin:16px 4px 10px}
.st-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.st-cell{position:relative;aspect-ratio:1/1;border:0;border-radius:18px;background:radial-gradient(120% 120% at 50% 0%,#2A2A3C 0%,#1C1C28 75%);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.07);padding:9%;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s ease,box-shadow .15s ease;opacity:0;animation:st-in .32s ease forwards}
.st-cell:active{transform:scale(.9);box-shadow:inset 0 0 0 2px #50F0FF}
@media (hover:hover){.st-cell:hover{box-shadow:inset 0 0 0 2px rgba(80,240,255,.6)}}
.st-cell img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;-webkit-user-drag:none}
.st-cell.st-pixel img{image-rendering:pixelated}
@keyframes st-in{0%{opacity:0;transform:translateY(10px) scale(.92)}100%{opacity:1;transform:none}}
.st-empty{padding:30px 0;text-align:center;color:rgba(255,255,255,.55);font:600 16px ${UI_FONT}}
`;

function injectCSS() {
  if (document.getElementById('st-css')) return;
  const s = document.createElement('style');
  s.id = 'st-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}

function el(tag, cls, attrs) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

// ---------------------------------------------------------------------------
// Picker (feuille du bas)
// ---------------------------------------------------------------------------

let P = null; // { root, box, body, onPick, open, timer }

function buildPicker() {
  injectCSS();
  const root = el('div', 'st-root');
  root.hidden = true;
  const backdrop = el('div', 'st-backdrop');
  const box = el('div', 'st-sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Stickers' });
  const grab = el('div', 'st-grab');
  grab.appendChild(el('div', 'st-handle'));
  const title = el('div', 'st-title');
  title.innerHTML = 'Stickers <span>/ สติกเกอร์</span>';
  grab.appendChild(title);
  const body = el('div', 'st-body');
  box.append(grab, body);
  root.append(backdrop, box);
  document.body.appendChild(root);

  backdrop.addEventListener('click', () => closeStickerPicker());

  // glisser vers le bas pour fermer (poignée, ou contenu quand il est en haut)
  let sw = null;
  const swStart = (e, fromBody) => {
    if (fromBody && body.scrollTop > 0) return;
    sw = { id: e.pointerId, y: e.clientY, t: Date.now(), dy: 0, fromBody, el: e.currentTarget, live: !fromBody };
    if (!fromBody) {
      try { grab.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
      root.classList.add('st-swiping');
    }
  };
  const swMove = (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dy = e.clientY - sw.y;
    if (sw.fromBody && !sw.live) {
      if (dy > 12 && body.scrollTop <= 0) {
        sw.live = true; sw.y = e.clientY; sw.t = Date.now();
        root.classList.add('st-swiping');
      }
      return;
    }
    sw.dy = Math.max(0, dy);
    box.style.transform = `translateY(${sw.dy}px)`;
  };
  const swEnd = (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const v = sw.dy / Math.max(1, Date.now() - sw.t);
    const close = sw.live && (sw.dy > 80 || (sw.dy > 24 && v > 0.5));
    sw = null;
    root.classList.remove('st-swiping');
    box.style.transform = '';
    if (close) closeStickerPicker();
  };
  grab.addEventListener('pointerdown', (e) => swStart(e, false));
  grab.addEventListener('pointermove', swMove);
  grab.addEventListener('pointerup', swEnd);
  grab.addEventListener('pointercancel', swEnd);
  body.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') swStart(e, true); });
  body.addEventListener('pointermove', swMove);
  body.addEventListener('pointerup', swEnd);
  body.addEventListener('pointercancel', swEnd);

  P = { root, box, body, onPick: null, open: false, timer: 0, token: 0 };
}

function onPickerKey(e) { if (e.key === 'Escape') closeStickerPicker(); }

function renderPicker(items) {
  const body = P.body;
  body.replaceChildren();
  if (!items.length) {
    const m = el('div', 'st-empty');
    m.textContent = 'No stickers / ไม่มีสติกเกอร์';
    body.appendChild(m);
    return;
  }
  const groups = [['kawaii', 'Kawaii'], ['chibi', 'Chibi'], ['bloo', 'BLOO'], ['emoji', 'Emoji']];
  let n = 0;
  for (const [g, label] of groups) {
    const list = items.filter((it) => (it.group || 'chibi') === g);
    if (!list.length) continue;
    const h = el('div', 'st-sec');
    h.textContent = label;
    const grid = el('div', 'st-grid');
    for (const it of list) {
      const b = el('button', 'st-cell' + (it.pixel ? ' st-pixel' : ''), { type: 'button', 'aria-label': it.name || it.id, title: it.name || '' });
      b.style.animationDelay = Math.min(n++ * 18, 400) + 'ms';
      const im = el('img', '', { alt: '', draggable: 'false', decoding: 'async' });
      im.onerror = () => b.remove();
      im.src = it.src;
      b.appendChild(im);
      b.addEventListener('click', () => {
        const cb = P.onPick;
        if (cb) { try { cb(it); } catch (err) { console.error(err); } }
        closeStickerPicker();
      });
      grid.appendChild(b);
    }
    body.append(h, grid);
  }
}

export function openStickerPicker({ onPick } = {}) {
  if (!P) buildPicker();
  clearTimeout(P.timer);
  P.onPick = onPick || null;
  const token = ++P.token;
  if (!P.body.childElementCount) {
    const m = el('div', 'st-empty');
    m.textContent = '…';
    P.body.appendChild(m);
  }
  loadStickerCatalog().then((items) => { if (P && token === P.token) renderPicker(items); });
  P.root.hidden = false;
  P.body.scrollTop = 0;
  void P.root.offsetWidth; // reflow pour l'animation
  P.root.classList.add('st-open');
  P.open = true;
  document.addEventListener('keydown', onPickerKey);
}

export function closeStickerPicker() {
  if (!P || !P.open) return;
  P.open = false;
  P.onPick = null;
  P.root.classList.remove('st-open');
  document.removeEventListener('keydown', onPickerKey);
  P.timer = setTimeout(() => { if (P && !P.open) P.root.hidden = true; }, 320);
}

// ---------------------------------------------------------------------------
// Layer interactif
// ---------------------------------------------------------------------------

function normSticker(s) {
  if (!s || typeof s.src !== 'string' || !s.src) return null;
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const o = {
    id: String(s.id || uid()),
    src: s.src,
    x: clamp(n(s.x, 0.5), 0, 1),
    y: clamp(n(s.y, 0.5), 0, 1),
    w: clamp(n(s.w, W_DEFAULT), W_MIN, W_MAX),
    rot: n(s.rot, 0),
  };
  if (s.pixel) o.pixel = true;
  if (s.ref) o.ref = String(s.ref);
  return o;
}
const copy = (s) => ({ ...s });

// angle ramené dans ]-π, π], avec aimantation douce sur 0 / ±90° / 180°
function snapRot(r) {
  r = Math.atan2(Math.sin(r), Math.cos(r));
  const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2);
  return Math.abs(r - q) < 0.05 ? q : r;
}

export function createStickerLayer({ layer, stickers = [], onChange } = {}) {
  if (!layer) throw new Error('createStickerLayer: layer manquant');
  injectCSS();
  layer.classList.add('st-layer');
  layer.style.pointerEvents = 'none';

  let list = [];
  const els = new Map(); // id -> { item, img }
  let sel = null; // id sélectionné
  let g = null; // geste en cours (déplacement / pincement)
  let hg = null; // geste poignée
  let wheelTimer = 0;
  let destroyed = false;

  const find = (id) => list.find((s) => s.id === id);
  const emit = () => { if (onChange && !destroyed) { try { onChange(list.map(copy)); } catch (e) { console.error(e); } } };

  function place(s) {
    const e = els.get(s.id);
    if (!e) return;
    const st = e.item.style;
    st.left = (s.x * 100) + '%';
    st.top = (s.y * 100) + '%';
    st.width = (s.w * 100) + '%';
    st.transform = `translate(-50%,-50%) rotate(${s.rot}rad)`;
    st.setProperty('--st-inv', (-s.rot) + 'rad');
  }

  function makeEl(s) {
    const item = el('div', 'st-item' + (s.pixel ? ' st-pixel' : ''));
    item.dataset.id = s.id;
    const img = el('img', 'st-img', { alt: '', draggable: 'false' });
    const frame = el('div', 'st-frame');
    const del = el('button', 'st-del', { type: 'button', 'aria-label': 'Delete sticker' });
    del.textContent = '✕';
    const rot = el('div', 'st-rot', { 'aria-label': 'Resize / rotate' });
    rot.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>';
    item.append(img, frame, del, rot);
    const e = { item, img };
    els.set(s.id, e);
    // hauteur = largeur x ratio naturel (img height:auto), comme drawStickers
    img.src = s.src;
    loadImage(s.src); // pré-charge pour l'export

    item.addEventListener('pointerdown', (ev) => onItemDown(ev, s.id));
    item.addEventListener('pointermove', onItemMove);
    item.addEventListener('pointerup', onItemUp);
    item.addEventListener('pointercancel', onItemUp);
    item.addEventListener('lostpointercapture', onItemUp);
    item.addEventListener('wheel', (ev) => onWheel(ev, s.id), { passive: false });
    item.addEventListener('contextmenu', (ev) => ev.preventDefault());

    del.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); });
    del.addEventListener('click', (ev) => { ev.stopPropagation(); remove(s.id); });

    rot.addEventListener('pointerdown', (ev) => onHandleDown(ev, s.id));
    rot.addEventListener('pointermove', onHandleMove);
    rot.addEventListener('pointerup', onHandleUp);
    rot.addEventListener('pointercancel', onHandleUp);
    rot.addEventListener('lostpointercapture', onHandleUp);
    return item;
  }

  function renderAll() {
    for (const { item } of els.values()) item.remove();
    els.clear();
    for (const s of list) { layer.appendChild(makeEl(s)); place(s); }
    if (sel && !find(sel)) sel = null;
    updateSel();
  }

  function updateSel() {
    for (const [id, { item }] of els) item.classList.toggle('st-sel', id === sel);
  }

  function select(id) {
    sel = id;
    updateSel();
  }

  // met le sticker au premier plan (écran ET ordre d'export)
  function toFront(id) {
    const i = list.findIndex((s) => s.id === id);
    if (i < 0 || i === list.length - 1) return false;
    const [s] = list.splice(i, 1);
    list.push(s);
    const e = els.get(id);
    if (e) layer.appendChild(e.item);
    return true;
  }

  function remove(id) {
    const e = els.get(id);
    if (e) e.item.remove();
    els.delete(id);
    list = list.filter((s) => s.id !== id);
    if (sel === id) sel = null;
    if (g && g.id === id) g = null;
    if (hg && hg.id === id) hg = null;
    emit();
  }

  function apply(s, nx, ny, nw, nr) {
    if (nx !== undefined) s.x = clamp(nx, 0, 1);
    if (ny !== undefined) s.y = clamp(ny, 0, 1);
    if (nw !== undefined) s.w = clamp(nw, W_MIN, W_MAX);
    if (nr !== undefined) s.rot = nr;
    place(s);
  }

  // --- déplacement / pincement ---
  function baseline() {
    const s = find(g.id);
    if (!s) return;
    const pts = [...g.pts.values()];
    g.rect = layer.getBoundingClientRect();
    g.sx = s.x; g.sy = s.y; g.w0 = s.w; g.r0 = s.rot;
    if (pts.length >= 2) {
      const [a, b] = pts;
      g.mode = 'pinch';
      g.d0 = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      g.a0 = Math.atan2(b.y - a.y, b.x - a.x);
      g.mx = (a.x + b.x) / 2; g.my = (a.y + b.y) / 2;
    } else if (pts.length === 1) {
      g.mode = 'drag';
      g.mx = pts[0].x; g.my = pts[0].y;
    }
  }

  function onItemDown(ev, id) {
    if (destroyed || hg) return;
    if (ev.button !== undefined && ev.button > 0) return;
    ev.preventDefault();
    const e = els.get(id);
    if (!e) return;
    if (g && g.id !== id) { adoptPointer(ev); return; } // 2e doigt sur un autre sticker : pincement du premier
    if (!g) {
      const reordered = toFront(id);
      g = { id, pts: new Map(), changed: reordered, moved: false, el: e.item };
      select(id);
      e.item.classList.add('st-active');
    }
    try { e.item.setPointerCapture(ev.pointerId); } catch (_) { /* rien */ }
    g.pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    baseline();
  }

  // 2e doigt posé hors du sticker pendant un déplacement : on l'adopte pour le pincement
  function adoptPointer(ev) {
    if (!g || g.pts.size !== 1 || ev.pointerType !== 'touch') return false;
    try { g.el.setPointerCapture(ev.pointerId); } catch (_) { return false; }
    g.pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    baseline();
    return true;
  }

  function onItemMove(ev) {
    if (!g || !g.pts.has(ev.pointerId)) return;
    g.pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const s = find(g.id);
    if (!s) return;
    const W = g.rect.width || 1, H = g.rect.height || 1;
    const pts = [...g.pts.values()];
    if (g.mode === 'pinch' && pts.length >= 2) {
      const [a, b] = pts;
      const d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      apply(s, g.sx + (mx - g.mx) / W, g.sy + (my - g.my) / H, g.w0 * d / g.d0, snapRot(g.r0 + ang - g.a0));
    } else {
      const p = pts[0];
      const dx = p.x - g.mx, dy = p.y - g.my;
      if (!g.moved && Math.hypot(dx, dy) < 3) return;
      apply(s, g.sx + dx / W, g.sy + dy / H);
    }
    g.moved = true;
  }

  function onItemUp(ev) {
    if (!g || !g.pts.has(ev.pointerId)) return;
    g.pts.delete(ev.pointerId);
    if (g.pts.size) { baseline(); return; }
    const changed = g.moved || g.changed;
    g.el.classList.remove('st-active');
    g = null;
    if (changed) emit();
  }

  // --- poignée de coin : taille + rotation à 1 doigt / souris ---
  function onHandleDown(ev, id) {
    ev.stopPropagation();
    ev.preventDefault();
    if (destroyed || g) return;
    const s = find(id);
    if (!s) return;
    const r = layer.getBoundingClientRect();
    const cx = r.left + s.x * r.width, cy = r.top + s.y * r.height;
    hg = {
      id, cx, cy, pid: ev.pointerId, el: ev.currentTarget, moved: false,
      d0: Math.max(1, Math.hypot(ev.clientX - cx, ev.clientY - cy)),
      a0: Math.atan2(ev.clientY - cy, ev.clientX - cx),
      w0: s.w, r0: s.rot,
    };
    try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (_) { /* rien */ }
    const e = els.get(id);
    if (e) e.item.classList.add('st-active');
  }
  function onHandleMove(ev) {
    if (!hg || ev.pointerId !== hg.pid) return;
    const s = find(hg.id);
    if (!s) return;
    const d = Math.hypot(ev.clientX - hg.cx, ev.clientY - hg.cy);
    const a = Math.atan2(ev.clientY - hg.cy, ev.clientX - hg.cx);
    apply(s, undefined, undefined, hg.w0 * d / hg.d0, snapRot(hg.r0 + a - hg.a0));
    hg.moved = true;
  }
  function onHandleUp(ev) {
    if (!hg || ev.pointerId !== hg.pid) return;
    const moved = hg.moved;
    const e = els.get(hg.id);
    if (e) e.item.classList.remove('st-active');
    hg = null;
    if (moved) emit();
  }

  // --- molette (PC) : taille ; Maj + molette : rotation ---
  function onWheel(ev, id) {
    if (sel !== id) return;
    const s = find(id);
    if (!s) return;
    ev.preventDefault();
    const dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
    if (ev.shiftKey) apply(s, undefined, undefined, undefined, snapRot(s.rot + dy * 0.004));
    else apply(s, undefined, undefined, s.w * Math.exp(-dy * 0.0015));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(emit, 250);
  }

  // --- désélection : écoute document en capture, sans preventDefault ---
  function onDocDown(ev) {
    if (destroyed) return;
    const t = ev.target;
    const inItem = t && t.closest && t.closest('.st-item');
    if (inItem && layer.contains(inItem)) return;
    if (adoptPointer(ev)) { ev.stopPropagation(); return; }
    if (t && t.closest && t.closest('.st-root')) return; // tap dans le picker
    if (g || hg) return;
    if (sel) select(null);
  }

  function onKey(ev) {
    if (!sel || destroyed) return;
    const t = ev.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remove(sel); }
    else if (ev.key === 'Escape') select(null);
  }

  document.addEventListener('pointerdown', onDocDown, true);
  document.addEventListener('keydown', onKey);

  // --- API ---
  function add(item) {
    if (destroyed || !item || !item.src) return null;
    // décale légèrement si un sticker est déjà au centre
    let x = 0.5, y = 0.5;
    for (let k = 0; k < 8 && list.some((s) => Math.abs(s.x - x) < 0.02 && Math.abs(s.y - y) < 0.02); k++) { x += 0.04; y += 0.04; }
    const s = normSticker({ id: uid(), src: item.src, x, y, w: W_DEFAULT, rot: 0, pixel: !!item.pixel, ref: item.id });
    list.push(s);
    const node = makeEl(s);
    layer.appendChild(node);
    place(s);
    node.classList.add('st-pop');
    setTimeout(() => node.classList.remove('st-pop'), 400);
    select(s.id);
    emit();
    return copy(s);
  }

  function getStickers() { return list.map(copy); }

  function setStickers(arr) {
    g = null; hg = null;
    list = (Array.isArray(arr) ? arr : []).map(normSticker).filter(Boolean);
    sel = null;
    renderAll();
  }

  function destroy() {
    destroyed = true;
    clearTimeout(wheelTimer);
    document.removeEventListener('pointerdown', onDocDown, true);
    document.removeEventListener('keydown', onKey);
    for (const { item } of els.values()) item.remove();
    els.clear();
    list = [];
    layer.classList.remove('st-layer');
  }

  setStickers(stickers);
  return { add, getStickers, setStickers, destroy, deselect: () => select(null) };
}

// ---------------------------------------------------------------------------
// Export : rendu à la résolution native, même géométrie que l'écran
// ---------------------------------------------------------------------------

export async function drawStickers(ctx, stickers, W, H) {
  const list = (Array.isArray(stickers) ? stickers : []).map(normSticker).filter(Boolean);
  if (!list.length) return;
  const imgs = await Promise.all(list.map((s) => loadImage(s.src)));
  list.forEach((s, i) => {
    const im = imgs[i];
    if (!im || !im.naturalWidth) return;
    const w = s.w * W;
    const h = w * (im.naturalHeight / im.naturalWidth);
    ctx.save();
    ctx.translate(s.x * W, s.y * H);
    ctx.rotate(s.rot);
    ctx.imageSmoothingEnabled = !s.pixel;
    if (!s.pixel) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  });
}
