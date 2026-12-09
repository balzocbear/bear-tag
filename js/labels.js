// BaBa Tag — module LABELS : étiquettes des prénoms sur la photo.
// Aucune dépendance au reste du projet. CSS injecté dans <head> (classes préfixées lb-).
//
// Choix de rendu : chaque étiquette du DOM est un petit <canvas> dessiné avec EXACTEMENT
// la même fonction que l'export (paintLabel). Résultat identique au pixel près sur
// Chrome Android et Safari iOS (pas de différences de -webkit-text-stroke / paint-order).

// ---------------------------------------------------------------------------
// Constantes de style
// ---------------------------------------------------------------------------

// Ordre de rotation : vert, orange, rose, cyan, jaune, violet, rouge, blanc
export const LABEL_COLORS = [
  '#2EDB4B', // vert
  '#FF8A1F', // orange
  '#FF3EA5', // rose
  '#1FC8FF', // cyan
  '#FFD21F', // jaune
  '#9D5CFF', // violet
  '#FF3B3B', // rouge
  '#FFFFFF', // blanc (contour sombre pour rester lisible)
];

const THAI_FALLBACK = '"Noto Sans Thai", "Leelawadee UI", "Thonburi", system-ui, sans-serif';
const FONT_FAMILY = '"Fredoka", ' + THAI_FALLBACK;

// Polices disponibles pour les prénoms (Google Fonts). scale = correction de taille visuelle.
export const LABEL_FONTS = [
  { id: 'fredoka',   name: 'Fredoka',   family: 'Fredoka',          weight: 700, scale: 1 },
  { id: 'pacifico',  name: 'Pacifico',  family: 'Pacifico',         weight: 400, scale: 0.92 },
  { id: 'bebas',     name: 'Bebas',     family: 'Bebas Neue',       weight: 400, scale: 1.3 },
  { id: 'marker',    name: 'Marker',    family: 'Permanent Marker', weight: 400, scale: 1 },
  { id: 'lobster',   name: 'Lobster',   family: 'Lobster',          weight: 400, scale: 1.05 },
  { id: 'bungee',    name: 'Bungee',    family: 'Bungee',           weight: 400, scale: 0.85 },
  { id: 'righteous', name: 'Righteous', family: 'Righteous',        weight: 400, scale: 1 },
  { id: 'vibes',     name: 'Vibes',     family: 'Great Vibes',      weight: 400, scale: 1.35 },
  { id: 'bangers',   name: 'Bangers',   family: 'Bangers',          weight: 400, scale: 1.15 },
  { id: 'chewy',     name: 'Chewy',     family: 'Chewy',            weight: 400, scale: 1.05 },
  { id: 'kaushan',   name: 'Kaushan',   family: 'Kaushan Script',   weight: 400, scale: 1.05 },
  { id: 'satisfy',   name: 'Satisfy',   family: 'Satisfy',          weight: 400, scale: 1.15 },
  { id: 'luckiest',  name: 'Luckiest',  family: 'Luckiest Guy',     weight: 400, scale: 0.95 },
  { id: 'bubbles',   name: 'Bubbles',   family: 'Rubik Bubbles',    weight: 400, scale: 0.95 },
  { id: 'sacramento',name: 'Sacramento',family: 'Sacramento',       weight: 400, scale: 1.5 },
  { id: 'monoton',   name: 'Monoton',   family: 'Monoton',          weight: 400, scale: 0.85 },
];
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Pacifico&family=Bebas+Neue&family=Permanent+Marker&family=Lobster&family=Bungee&family=Righteous&family=Great+Vibes&family=Bangers&family=Chewy&family=Kaushan+Script&family=Satisfy&family=Luckiest+Guy&family=Rubik+Bubbles&family=Sacramento&family=Monoton&display=swap';
const fontDef = (id) => LABEL_FONTS.find((f) => f.id === id) || LABEL_FONTS[0];

// Effets de texte
export const LABEL_FX = [
  { id: 'outline', name: 'Outline' },
  { id: 'sticker', name: 'Sticker' },
  { id: 'neon',    name: 'Neon' },
  { id: 'pop3d',   name: '3D' },
  { id: 'pill',    name: 'Pill' },
  { id: 'shadow',  name: 'Shadow' },
  { id: 'gold',    name: 'Gold' },
  { id: 'glitch',  name: 'Glitch' },
  { id: 'hollow',  name: 'Hollow' },
  { id: 'rainbow', name: 'Rainbow' },
  { id: 'fire',    name: 'Fire' },
];
const fxDef = (id) => LABEL_FX.find((f) => f.id === id) || LABEL_FX[0];
const STROKE_W = 0.30;   // lineWidth = 30 % de la police -> contour visible ≈ 15-16 % (moitié cachée sous le remplissage)
const BASELINE = 0.35;   // décalage de la ligne de base sous le centre (centre optique des majuscules)
const PAD_X = 0.75;      // marge horizontale du canvas d'étiquette (contour + ombre), en × police
const HALF_H = 1.25;     // demi-hauteur du canvas d'étiquette, en × police
const SIZE_MIN = 0.6, SIZE_MAX = 1.8;
const MAX_NAME = 24;
const ROSTER_MAX = 200;

export function fontPx(W, size = 1) {
  return W * 0.06 * size;
}

function fontStr(fs, font) {
  const f = fontDef(font);
  return `${f.weight} ${fs * f.scale}px "${f.family}", ${THAI_FALLBACK}`;
}

// Mélange une couleur hex vers le blanc (f>0) ou le noir (f<0)
function mix(hex, f) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const t = f > 0 ? 255 : 0, k = Math.abs(f);
  const ch = (v) => Math.round(v + (t - v) * k);
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
function isLight(hex) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 170;
}

function isWhite(c) {
  return /^#?(fff|ffffff)$/i.test(String(c).trim());
}

// Dessin d'une étiquette centrée en (cx, cy), police fs (pixels du contexte, sans transformation)
function paintLabel(ctx, name, color, cx, cy, fs, alpha = 1, font = 'fredoka', fx = 'outline') {
  if (!name) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = fontStr(fs, font);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.miterLimit = 2;
  const by = cy + fs * BASELINE;
  const edge = isWhite(color) ? '#1B1B24' : '#FFFFFF';
  const shadow = (c, blur, oy) => { ctx.shadowColor = c; ctx.shadowBlur = blur; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = oy; };
  const noShadow = () => shadow('transparent', 0, 0);

  switch (fxDef(fx).id) {
    case 'sticker': { // double contour sombre + blanc, remplissage dégradé
      ctx.lineWidth = fs * 0.46; ctx.strokeStyle = '#14141D';
      shadow('rgba(0,0,0,0.4)', fs * 0.16, fs * 0.07);
      ctx.strokeText(name, cx, by);
      noShadow();
      ctx.lineWidth = fs * 0.28; ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(name, cx, by);
      const g = ctx.createLinearGradient(0, by - fs * 0.8, 0, by + fs * 0.1);
      g.addColorStop(0, mix(color, 0.55)); g.addColorStop(0.5, color); g.addColorStop(1, mix(color, -0.25));
      ctx.fillStyle = g;
      ctx.fillText(name, cx, by);
      break;
    }
    case 'neon': { // halo de la couleur, cœur presque blanc
      ctx.lineWidth = fs * 0.1; ctx.strokeStyle = color;
      shadow(color, fs * 0.6, 0); ctx.strokeText(name, cx, by);
      shadow(color, fs * 0.3, 0); ctx.strokeText(name, cx, by);
      shadow(color, fs * 0.12, 0);
      ctx.fillStyle = mix(color, 0.7);
      ctx.fillText(name, cx, by);
      break;
    }
    case 'pop3d': { // relief : empilement décalé plus sombre
      const depth = Math.max(2, Math.round(fs * 0.09));
      ctx.lineWidth = fs * 0.22; ctx.strokeStyle = edge;
      shadow('rgba(0,0,0,0.35)', fs * 0.12, fs * 0.05);
      ctx.strokeText(name, cx + depth, by + depth);
      noShadow();
      ctx.fillStyle = mix(color, -0.5);
      for (let i = depth; i >= 1; i--) ctx.fillText(name, cx + i, by + i);
      ctx.lineWidth = fs * 0.14; ctx.strokeStyle = edge;
      ctx.strokeText(name, cx, by);
      ctx.fillStyle = color;
      ctx.fillText(name, cx, by);
      break;
    }
    case 'pill': { // pastille arrondie de couleur, texte contrasté
      const w = ctx.measureText(name).width + fs * 0.9, h = fs * 1.35;
      const x = cx - w / 2, y = cy - h / 2, r = h / 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
      shadow('rgba(0,0,0,0.4)', fs * 0.2, fs * 0.08);
      ctx.fillStyle = color; ctx.fill();
      noShadow();
      ctx.lineWidth = fs * 0.08; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
      ctx.fillStyle = isLight(color) ? '#14141D' : '#FFFFFF';
      ctx.fillText(name, cx, by);
      break;
    }
    case 'shadow': { // sans contour, ombre douce marquée (idéal polices script)
      shadow('rgba(0,0,0,0.75)', fs * 0.22, fs * 0.08);
      ctx.fillStyle = color;
      ctx.fillText(name, cx, by);
      shadow('rgba(0,0,0,0.35)', fs * 0.06, fs * 0.03);
      ctx.fillText(name, cx, by);
      break;
    }
    case 'gold': { // métal doré, contour sombre
      ctx.lineWidth = fs * 0.26; ctx.strokeStyle = '#3A2408';
      shadow('rgba(0,0,0,0.45)', fs * 0.16, fs * 0.07); ctx.strokeText(name, cx, by); noShadow();
      const g = ctx.createLinearGradient(0, by - fs * 0.85, 0, by + fs * 0.1);
      g.addColorStop(0, '#FFF6C8'); g.addColorStop(0.35, '#F5C542'); g.addColorStop(0.55, '#B9831A'); g.addColorStop(0.8, '#F7D56A'); g.addColorStop(1, '#8A5A0E');
      ctx.fillStyle = g; ctx.fillText(name, cx, by);
      break;
    }
    case 'glitch': { // décalage cyan / magenta
      const d = fs * 0.06;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0,240,255,0.9)'; ctx.fillText(name, cx - d, by);
      ctx.fillStyle = 'rgba(255,40,160,0.9)'; ctx.fillText(name, cx + d, by);
      ctx.lineWidth = fs * 0.06; ctx.strokeStyle = '#14141D'; ctx.strokeText(name, cx, by);
      ctx.fillStyle = color; ctx.fillText(name, cx, by);
      break;
    }
    case 'hollow': { // lettres creuses, contour couleur
      ctx.lineWidth = fs * 0.2; ctx.strokeStyle = edge;
      shadow('rgba(0,0,0,0.4)', fs * 0.14, fs * 0.06); ctx.strokeText(name, cx, by); noShadow();
      ctx.lineWidth = fs * 0.1; ctx.strokeStyle = color; ctx.strokeText(name, cx, by);
      break;
    }
    case 'rainbow': { // dégradé arc-en-ciel horizontal, contour blanc
      const w = ctx.measureText(name).width;
      ctx.lineWidth = fs * STROKE_W; ctx.strokeStyle = '#FFFFFF';
      shadow('rgba(0,0,0,0.38)', fs * 0.14, fs * 0.06); ctx.strokeText(name, cx, by); noShadow();
      const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      ['#FF3B3B', '#FF8A1F', '#FFD21F', '#2EDB4B', '#22C8FF', '#8B5CFF', '#FF3EA5'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
      ctx.fillStyle = g; ctx.fillText(name, cx, by);
      break;
    }
    case 'fire': { // dégradé feu + halo orange
      ctx.lineWidth = fs * 0.12; ctx.strokeStyle = '#FF5A00';
      shadow('rgba(255,90,0,0.9)', fs * 0.45, 0); ctx.strokeText(name, cx, by);
      shadow('rgba(255,160,0,0.8)', fs * 0.15, 0);
      const g = ctx.createLinearGradient(0, by - fs * 0.8, 0, by + fs * 0.1);
      g.addColorStop(0, '#FFF7B0'); g.addColorStop(0.45, '#FFC400'); g.addColorStop(1, '#FF3D00');
      ctx.fillStyle = g; ctx.fillText(name, cx, by);
      break;
    }
    default: { // outline : contour blanc épais arrondi + ombre légère
      ctx.lineWidth = fs * STROKE_W;
      ctx.strokeStyle = edge;
      shadow('rgba(0,0,0,0.38)', fs * 0.14, fs * 0.06);
      ctx.strokeText(name, cx, by);
      noShadow();
      ctx.fillStyle = color;
      ctx.fillText(name, cx, by);
    }
  }
  ctx.restore();
}

// Contexte partagé pour mesurer les textes
let measureCtx = null;
function textWidth(name, fs, font) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = fontStr(fs, font);
  return measureCtx.measureText(name || '').width;
}

// ---------------------------------------------------------------------------
// Police
// ---------------------------------------------------------------------------

let fontPromise = null;
export async function ensureFont() {
  if (typeof document === 'undefined') return;
  // Ajoute la feuille Google Fonts si la page ne l'a pas déjà
  const hasLink = [...document.querySelectorAll('link[href]')].some((l) => /Great\+Vibes/i.test(l.href));
  let cssReady = Promise.resolve();
  if (!hasLink) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS_URL;
    // les @font-face n'existent qu'une fois la feuille chargée : on l'attend avant fonts.load
    cssReady = new Promise((r) => { link.onload = r; link.onerror = r; });
    document.head.appendChild(link);
  }
  if (!fontPromise) {
    const load = (async () => {
      try {
        await cssReady;
        await Promise.all(LABEL_FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`, 'Noey Yiwa Grace')));
        await document.fonts.load(`600 20px "Fredoka"`, 'Name');
      } catch (_) { /* échec silencieux : police de repli */ }
    })();
    const timeout = new Promise((r) => setTimeout(r, 6000));
    fontPromise = Promise.race([load, timeout]);
  }
  await fontPromise;
}

// ---------------------------------------------------------------------------
// Rendu final (export)
// ---------------------------------------------------------------------------

export function drawLabels(ctx, labels, W, H) {
  for (const l of labels || []) {
    if (!l || !l.name) continue;
    paintLabel(ctx, l.name, l.color || LABEL_COLORS[0], l.x * W, l.y * H, fontPx(W, l.size || 1), 1, l.font, l.fx);
  }
}

// ---------------------------------------------------------------------------
// Roster des prénoms par bar (localStorage), plus récent en premier
// ---------------------------------------------------------------------------

const rosterKey = (barId) => `babatag.roster.${barId || 'default'}`;

export function getRoster(barId) {
  try {
    const arr = JSON.parse(localStorage.getItem(rosterKey(barId)) || '[]');
    return Array.isArray(arr) ? arr.filter((n) => typeof n === 'string' && n) : [];
  } catch (_) {
    return [];
  }
}

function saveRoster(barId, arr) {
  try { localStorage.setItem(rosterKey(barId), JSON.stringify(arr.slice(0, ROSTER_MAX))); } catch (_) { /* quota */ }
}

export function addToRoster(barId, name) {
  name = cleanName(name);
  if (!name) return;
  const low = name.toLowerCase();
  const arr = getRoster(barId).filter((n) => n.toLowerCase() !== low);
  arr.unshift(name);
  saveRoster(barId, arr);
}

export function removeFromRoster(barId, name) {
  const low = String(name || '').toLowerCase();
  saveRoster(barId, getRoster(barId).filter((n) => n.toLowerCase() !== low));
}

// Nettoyage + majuscule automatique sur la première lettre
function cleanName(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => 'lb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function el(tag, cls, attrs) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

function sanitize(l) {
  return {
    id: l.id || uid(),
    name: cleanName(l.name),
    x: clamp(Number.isFinite(+l.x) ? +l.x : 0.5, 0, 1),
    y: clamp(Number.isFinite(+l.y) ? +l.y : 0.5, 0, 1),
    color: l.color || LABEL_COLORS[0],
    size: clamp(Number(l.size) || 1, SIZE_MIN, SIZE_MAX),
    font: fontDef(l.font).id,
    fx: fxDef(l.fx).id,
  };
}

// ---------------------------------------------------------------------------
// CSS injecté
// ---------------------------------------------------------------------------

const CSS = `
.lb-layer{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:crosshair}
.lb-label{position:absolute;transform:translate(-50%,-50%);touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;z-index:3;line-height:0}
.lb-label canvas{display:block;pointer-events:none;transition:transform .15s ease}
.lb-label.lb-dragging{cursor:grabbing;z-index:5}
.lb-label.lb-dragging canvas{transform:scale(1.08)}
.lb-label.lb-pop canvas{animation:lb-pop .32s cubic-bezier(.2,1.6,.4,1)}
@keyframes lb-pop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}
.lb-pin{position:absolute;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;border:2.5px solid #fff;background:rgba(47,134,255,.92);color:#fff;font:700 26px/1 ${FONT_FAMILY};display:flex;align-items:center;justify-content:center;padding:0 0 3px;box-shadow:0 0 0 4px rgba(47,134,255,.28),0 4px 14px rgba(0,0,0,.45);cursor:pointer;z-index:2;animation:lb-pulse 1.8s ease-in-out infinite;-webkit-tap-highlight-color:transparent}
.lb-pin::before{content:"";position:absolute;inset:-12px;border-radius:50%}
.lb-pin:active{transform:translate(-50%,-50%) scale(.9)}
@keyframes lb-pulse{0%,100%{box-shadow:0 0 0 4px rgba(47,134,255,.28),0 4px 14px rgba(0,0,0,.45)}50%{box-shadow:0 0 0 10px rgba(80,240,255,.12),0 4px 14px rgba(0,0,0,.45)}}
.lb-backdrop{position:fixed;inset:0;background:rgba(5,5,12,.55);opacity:0;transition:opacity .25s ease;z-index:1000;touch-action:none;-webkit-tap-highlight-color:transparent}
.lb-sheet{position:fixed;left:0;right:0;bottom:0;margin:0 auto;max-width:560px;box-sizing:border-box;background:#14141D;color:#fff;border-radius:24px 24px 0 0;border-top:1px solid rgba(255,255,255,.09);box-shadow:0 -12px 40px rgba(0,0,0,.55);padding:0 16px calc(16px + env(safe-area-inset-bottom));transform:translateY(105%);transition:transform .3s cubic-bezier(.2,.9,.25,1);z-index:1001;display:flex;flex-direction:column;overscroll-behavior:contain;font-family:${FONT_FAMILY};-webkit-user-select:none;user-select:none}
.lb-root.lb-open .lb-backdrop{opacity:1}
.lb-root.lb-open .lb-sheet{transform:translateY(0)}
.lb-root.lb-swiping .lb-sheet{transition:none}
.lb-grab{touch-action:none;padding:10px 0 4px;cursor:grab}
.lb-handle{width:44px;height:5px;border-radius:3px;background:rgba(255,255,255,.28);margin:0 auto 8px}
.lb-preview{display:block;width:100%;height:72px;border-radius:16px;background:radial-gradient(120% 140% at 50% 0%,#2a2a3c 0%,#191924 70%)}
.lb-body{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;min-height:0}
.lb-row{display:flex;gap:10px;align-items:center;margin-top:12px}
.lb-input{flex:1;min-width:0;height:56px;box-sizing:border-box;border-radius:16px;border:2px solid #2C2C3E;background:#20202D;color:#fff;font:600 21px ${FONT_FAMILY};padding:0 16px;outline:none;-webkit-user-select:text;user-select:text;-webkit-appearance:none;appearance:none}
.lb-input:focus{border-color:#2F86FF;box-shadow:0 0 0 4px rgba(47,134,255,.22)}
.lb-input::placeholder{color:rgba(255,255,255,.35)}
.lb-btn{height:56px;min-width:56px;border:0;border-radius:16px;font:700 19px ${FONT_FAMILY};color:#fff;background:#2A2A3A;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .1s ease,background .15s ease}
.lb-btn:active{transform:scale(.94)}
.lb-ok{background:linear-gradient(135deg,#2F86FF,#50B8FF);padding:0 20px;box-shadow:0 6px 18px rgba(47,134,255,.35)}
.lb-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;max-height:148px;overflow-y:auto;-webkit-overflow-scrolling:touch}
.lb-chips:empty{display:none}
.lb-chip{height:44px;padding:0 16px;border-radius:22px;border:1.5px solid rgba(255,255,255,.1);background:#242434;color:#fff;font:600 18px ${FONT_FAMILY};cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .1s ease;-webkit-touch-callout:none}
.lb-chip:active{transform:scale(.93);background:#2F86FF}
.lb-chip.lb-used{opacity:.38}
.lb-colors{display:flex;gap:8px;margin-top:14px;padding:4px 2px;overflow-x:auto;scrollbar-width:none}
.lb-colors::-webkit-scrollbar{display:none}
.lb-pick{position:relative;overflow:hidden;background:conic-gradient(#FF3B3B,#FFD21F,#2EDB4B,#22C8FF,#8B5CFF,#FF3EA5,#FF3B3B)}
.lb-pick input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;cursor:pointer}
.lb-swatch{width:40px;height:40px;flex:0 0 40px;border-radius:50%;border:3px solid rgba(255,255,255,.18);cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,border-color .15s ease}
.lb-swatch.lb-on{border-color:#fff;transform:scale(1.14);box-shadow:0 0 0 3px rgba(80,240,255,.35)}
.lb-edit{display:none}
.lb-root.lb-mode-edit .lb-edit{display:flex}
.lb-scroll{display:flex;gap:8px;overflow-x:auto;margin-top:12px;padding:3px 2px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.lb-scroll::-webkit-scrollbar{display:none}
.lb-opt{flex:0 0 auto;min-width:64px;height:48px;padding:0 12px;border-radius:14px;border:2px solid rgba(255,255,255,.1);background:#20202D;color:#fff;cursor:pointer;line-height:1;-webkit-tap-highlight-color:transparent;transition:transform .1s ease,border-color .15s ease}
.lb-opt.lb-on{border-color:#50F0FF;box-shadow:0 0 0 3px rgba(80,240,255,.22);background:#262638}
.lb-fxopt{height:62px;padding:2px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
.lb-fxopt canvas{width:64px;height:34px;display:block}
.lb-fxopt span{font:600 12px ${FONT_FAMILY};color:rgba(255,255,255,.7)}
.lb-size{flex:1;display:flex;align-items:center;gap:10px}
.lb-size-val{flex:1;text-align:center;font:600 17px ${FONT_FAMILY};color:rgba(255,255,255,.75)}
.lb-size .lb-btn{width:64px;font-size:28px}
.lb-del{background:rgba(255,59,59,.14);color:#FF6B6B;border:1.5px solid rgba(255,59,59,.45);padding:0 18px}
`;

function injectCSS() {
  if (document.getElementById('lb-style')) return;
  const s = el('style');
  s.id = 'lb-style';
  s.textContent = CSS;
  document.head.appendChild(s);
}

// ---------------------------------------------------------------------------
// Éditeur
// ---------------------------------------------------------------------------

export function createLabelEditor({ layer, barId, labels = [], onChange } = {}) {
  injectCSS();
  layer.classList.add('lb-layer');

  let list = (labels || []).map(sanitize);
  let faces = [];
  let layerW = layer.clientWidth || 0;
  let destroyed = false;
  const labelEls = new Map(); // id -> élément
  const pinEls = [];

  const emit = () => { if (onChange) onChange(getLabels()); };
  const getLabels = () => list.map((l) => ({ ...l }));
  const findLabel = (id) => list.find((l) => l.id === id);

  // ----- Étiquettes DOM -----
  function renderLabelEl(label) {
    let node = labelEls.get(label.id);
    if (!node) {
      node = el('div', 'lb-label', { role: 'button' });
      node.appendChild(el('canvas'));
      node.dataset.id = label.id;
      bindDrag(node);
      layer.appendChild(node);
      labelEls.set(label.id, node);
    }
    node.setAttribute('aria-label', label.name);
    positionEl(node, label);
    if (!layerW) return node;
    const fs = fontPx(layerW, label.size);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cssW = Math.ceil(textWidth(label.name, fs, label.font) + 2 * PAD_X * fs);
    const cssH = Math.ceil(2 * HALF_H * fs);
    const cv = node.firstChild;
    cv.width = Math.max(1, Math.round(cssW * dpr));
    cv.height = Math.max(1, Math.round(cssH * dpr));
    cv.style.width = cssW + 'px';
    cv.style.height = cssH + 'px';
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    // dessin en pixels physiques (shadowBlur n'est pas affecté par les transformations)
    paintLabel(ctx, label.name, label.color, cv.width / 2, cv.height / 2, fs * dpr, 1, label.font, label.fx);
    return node;
  }

  function positionEl(node, label) {
    node.style.left = label.x * 100 + '%';
    node.style.top = label.y * 100 + '%';
  }

  function renderAll() {
    const ids = new Set(list.map((l) => l.id));
    for (const [id, node] of labelEls) {
      if (!ids.has(id)) { node.remove(); labelEls.delete(id); }
    }
    list.forEach(renderLabelEl);
    renderPins();
  }

  // ----- Pastilles "+" sous les visages -----
  function faceHasLabel(f) {
    return list.some((l) =>
      l.x >= f.x - f.w * 0.3 && l.x <= f.x + f.w * 1.3 &&
      l.y >= f.y && l.y <= f.y + f.h * 3.4);
  }

  function renderPins() {
    pinEls.splice(0).forEach((p) => p.remove());
    faces.forEach((f) => {
      if (faceHasLabel(f)) return;
      const pin = el('button', 'lb-pin', { type: 'button', 'aria-label': 'Add name' });
      pin.textContent = '+';
      pin.style.left = clamp(f.x + f.w / 2, 0.04, 0.96) * 100 + '%';
      pin.style.top = clamp(f.y + f.h * 1.18, 0.04, 0.96) * 100 + '%';
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        openSheet('add', {
          x: clamp(f.x + f.w / 2, 0.04, 0.96),
          y: clamp(f.y + f.h + 1.1 * f.h, 0.04, 0.96),
        });
      });
      layer.appendChild(pin);
      pinEls.push(pin);
    });
  }

  // Borne le centre pour que l'étiquette reste dans la photo
  function clampPos(label, x, y) {
    if (!layerW) return [clamp(x, 0, 1), clamp(y, 0, 1)];
    const fs = fontPx(layerW, label.size);
    const layerH = layer.clientHeight || layerW;
    const hw = Math.min(0.5, (textWidth(label.name, fs, label.font) / 2 + fs * 0.1) / layerW);
    const hh = Math.min(0.5, (fs * 0.5) / layerH);
    return [clamp(x, hw, 1 - hw), clamp(y, hh, 1 - hh)];
  }

  // ----- Glisser / tap sur une étiquette -----
  function bindDrag(node) {
    let st = null;
    node.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const label = findLabel(node.dataset.id);
      if (!label) return;
      e.preventDefault();
      e.stopPropagation();
      try { node.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
      const r = layer.getBoundingClientRect();
      st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: label.x, ly: label.y, w: r.width, h: r.height, t: Date.now(), drag: false };
    });
    node.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      e.preventDefault();
      const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
      if (!st.drag && Math.hypot(dx, dy) > 6) { st.drag = true; node.classList.add('lb-dragging'); }
      if (!st.drag) return;
      const label = findLabel(node.dataset.id);
      if (!label) return;
      [label.x, label.y] = clampPos(label, st.lx + dx / st.w, st.ly + dy / st.h);
      positionEl(node, label);
    });
    const end = (e, cancelled) => {
      if (!st || e.pointerId !== st.id) return;
      const s = st;
      st = null;
      node.classList.remove('lb-dragging');
      try { node.releasePointerCapture(e.pointerId); } catch (_) { /* rien */ }
      if (s.drag) { renderPins(); emit(); return; }
      if (!cancelled && Date.now() - s.t < 600) openSheet('edit', null, node.dataset.id);
    };
    node.addEventListener('pointerup', (e) => end(e, false));
    node.addEventListener('pointercancel', (e) => end(e, true));
    // Sécurité iOS ancien : jamais de scroll de page en touchant une étiquette
    node.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    node.addEventListener('click', (e) => e.stopPropagation());
  }

  // ----- Tap n'importe où sur la photo -----
  let down = null;
  const onLayerDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
  const onLayerClick = (e) => {
    if (e.target !== layer) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    const r = layer.getBoundingClientRect();
    if (!r.width || !r.height) return;
    openSheet('add', {
      x: clamp((e.clientX - r.left) / r.width, 0.04, 0.96),
      y: clamp((e.clientY - r.top) / r.height, 0.04, 0.96),
    });
  };
  layer.addEventListener('pointerdown', onLayerDown);
  layer.addEventListener('click', onLayerClick);

  // ----- Redimensionnement du layer -----
  const ro = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => {
      const w = layer.clientWidth;
      if (w && Math.abs(w - layerW) > 0.5) { layerW = w; list.forEach(renderLabelEl); }
    })
    : null;
  if (ro) ro.observe(layer);

  // Re-rendu quand la police arrive
  ensureFont().then(() => { if (!destroyed) { layerW = layer.clientWidth || layerW; list.forEach(renderLabelEl); } });

  // ---------------------------------------------------------------------------
  // Feuille du bas
  // ---------------------------------------------------------------------------
  let sheet = null; // éléments
  const S = { open: false, mode: 'add', pos: null, id: null, color: LABEL_COLORS[0], size: 1, font: 'fredoka', fx: 'outline', closeTimer: 0 };
  // dernier style utilisé (police + effet), retenu entre les photos
  const STYLE_KEY = 'babatag.style';
  const lastStyle = () => { try { return JSON.parse(localStorage.getItem(STYLE_KEY)) || {}; } catch (_) { return {}; } };
  const saveStyle = () => { try { localStorage.setItem(STYLE_KEY, JSON.stringify({ font: S.font, fx: S.fx })); } catch (_) { /* rien */ } };

  function nextColor() {
    const last = list[list.length - 1];
    if (!last) return LABEL_COLORS[0];
    const i = LABEL_COLORS.findIndex((c) => c.toLowerCase() === String(last.color).toLowerCase());
    return LABEL_COLORS[(i + 1) % LABEL_COLORS.length];
  }

  function buildSheet() {
    const root = el('div', 'lb-root');
    root.hidden = true;
    const backdrop = el('div', 'lb-backdrop');
    const box = el('div', 'lb-sheet', { role: 'dialog', 'aria-modal': 'true' });
    const grab = el('div', 'lb-grab');
    grab.appendChild(el('div', 'lb-handle'));
    const preview = el('canvas', 'lb-preview');
    grab.appendChild(preview);

    const body = el('div', 'lb-body');
    const row = el('div', 'lb-row');
    const input = el('input', 'lb-input', {
      type: 'text', placeholder: 'Name / ชื่อ', autocomplete: 'off', autocorrect: 'off',
      autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', maxlength: String(MAX_NAME),
    });
    const ok = el('button', 'lb-btn lb-ok', { type: 'button' });
    ok.textContent = 'OK';
    row.append(input, ok);

    const chips = el('div', 'lb-chips');
    const colors = el('div', 'lb-colors');
    LABEL_COLORS.forEach((c) => {
      const sw = el('button', 'lb-swatch', { type: 'button', 'aria-label': c });
      sw.style.background = c;
      sw.dataset.color = c;
      sw.addEventListener('click', () => setColor(c));
      colors.appendChild(sw);
    });
    // couleur au choix (sélecteur natif)
    const pick = el('label', 'lb-swatch lb-pick', { 'aria-label': 'Custom color' });
    const pickIn = el('input', '', { type: 'color' });
    pickIn.addEventListener('input', () => setColor(pickIn.value.toUpperCase()));
    pick.appendChild(pickIn);
    colors.appendChild(pick);

    // choix de la police (chaque bouton écrit dans sa police)
    const fonts = el('div', 'lb-scroll lb-fonts');
    LABEL_FONTS.forEach((f) => {
      const b = el('button', 'lb-opt', { type: 'button', 'aria-label': f.name });
      b.textContent = 'Abc';
      b.style.fontFamily = `"${f.family}", ${THAI_FALLBACK}`;
      b.style.fontWeight = f.weight;
      b.style.fontSize = Math.round(20 * f.scale) + 'px';
      b.dataset.font = f.id;
      b.addEventListener('click', () => setFont(f.id));
      fonts.appendChild(b);
    });
    // choix de l'effet (mini aperçu canvas)
    const fxs = el('div', 'lb-scroll lb-fxs');
    LABEL_FX.forEach((f) => {
      const b = el('button', 'lb-opt lb-fxopt', { type: 'button', 'aria-label': f.name });
      b.appendChild(el('canvas'));
      const t = el('span'); t.textContent = f.name; b.appendChild(t);
      b.dataset.fx = f.id;
      b.addEventListener('click', () => setFx(f.id));
      fxs.appendChild(b);
    });

    const editRow = el('div', 'lb-row lb-edit');
    const size = el('div', 'lb-size');
    const minus = el('button', 'lb-btn', { type: 'button', 'aria-label': 'Smaller' });
    minus.textContent = '−';
    const sizeVal = el('div', 'lb-size-val');
    const plus = el('button', 'lb-btn', { type: 'button', 'aria-label': 'Bigger' });
    plus.textContent = '+';
    size.append(minus, sizeVal, plus);
    const del = el('button', 'lb-btn lb-del', { type: 'button' });
    del.textContent = 'Delete / ลบ';
    editRow.append(size, del);

    body.append(row, chips, colors, fonts, fxs, editRow);
    box.append(grab, body);
    root.append(backdrop, box);
    document.body.appendChild(root);

    // Événements
    backdrop.addEventListener('click', () => closeSheet(true));
    ok.addEventListener('click', () => commitInput());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); commitInput(); }
      else if (e.key === 'Escape') closeSheet(true);
    });
    input.addEventListener('input', () => {
      // majuscule automatique en direct, sans casser le curseur
      const v = input.value;
      if (v && v.charAt(0) !== v.charAt(0).toUpperCase()) {
        const a = input.selectionStart, b = input.selectionEnd;
        input.value = v.charAt(0).toUpperCase() + v.slice(1);
        try { input.setSelectionRange(a, b); } catch (_) { /* rien */ }
      }
      renderChips();
      drawPreview();
    });
    minus.addEventListener('click', () => setSize(S.size - 0.1));
    plus.addEventListener('click', () => setSize(S.size + 0.1));
    del.addEventListener('click', () => {
      list = list.filter((l) => l.id !== S.id);
      renderAll();
      emit();
      closeSheet(false);
    });

    // Glisser vers le bas pour fermer
    let sw = null;
    grab.addEventListener('pointerdown', (e) => {
      sw = { id: e.pointerId, y: e.clientY, t: Date.now(), dy: 0 };
      try { grab.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
      root.classList.add('lb-swiping');
    });
    grab.addEventListener('pointermove', (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      sw.dy = Math.max(0, e.clientY - sw.y);
      box.style.transform = `translateY(${sw.dy}px)`;
    });
    const swEnd = (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const v = sw.dy / Math.max(1, Date.now() - sw.t);
      const close = sw.dy > 80 || (sw.dy > 24 && v > 0.5);
      sw = null;
      root.classList.remove('lb-swiping');
      box.style.transform = '';
      if (close) closeSheet(true);
    };
    grab.addEventListener('pointerup', swEnd);
    grab.addEventListener('pointercancel', swEnd);

    sheet = { root, backdrop, box, preview, body, input, chips, colors, fonts, fxs, sizeVal };
  }

  // Clavier mobile : on remonte la feuille au-dessus du clavier (visualViewport)
  function fitViewport() {
    if (!sheet) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.box.style.bottom = kb + 'px';
    sheet.box.style.maxHeight = Math.max(220, vv.height - 12) + 'px';
  }

  function onKey(e) { if (e.key === 'Escape' && S.open) closeSheet(true); }

  function openSheet(mode, pos, id) {
    if (destroyed) return;
    if (!sheet) buildSheet();
    clearTimeout(S.closeTimer);
    S.mode = mode;
    S.pos = pos;
    S.id = id || null;
    const label = id ? findLabel(id) : null;
    if (mode === 'edit' && !label) return;
    S.color = label ? label.color : nextColor();
    S.size = label ? label.size : (list.length ? list[list.length - 1].size : 1);
    const ls = lastStyle();
    S.font = label ? label.font : fontDef(ls.font).id;
    S.fx = label ? label.fx : fxDef(ls.fx).id;

    const { root, input } = sheet;
    root.classList.toggle('lb-mode-edit', mode === 'edit');
    input.value = label ? label.name : '';
    root.hidden = false;
    S.open = true;
    updateSwatches();
    updateSizeVal();
    updateStyleOpts();
    renderChips();
    fitViewport();
    // focus synchrone (dans le geste utilisateur) pour ouvrir le clavier sur iOS
    if (mode === 'add') { try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); } }
    void root.offsetWidth; // force le reflow pour l'animation
    root.classList.add('lb-open');
    requestAnimationFrame(drawPreview);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fitViewport);
      window.visualViewport.addEventListener('scroll', fitViewport);
    }
    document.addEventListener('keydown', onKey);
  }

  // applyRename : en mode édition, un nom tapé est conservé à la fermeture
  function closeSheet(applyRename) {
    if (!sheet || !S.open) return;
    if (applyRename && S.mode === 'edit') renameCurrent(sheet.input.value);
    S.open = false;
    const { root, input } = sheet;
    input.blur();
    root.classList.remove('lb-open');
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', fitViewport);
      window.visualViewport.removeEventListener('scroll', fitViewport);
    }
    document.removeEventListener('keydown', onKey);
    S.closeTimer = setTimeout(() => { if (!S.open) root.hidden = true; }, 320);
  }

  function renameCurrent(raw) {
    const label = findLabel(S.id);
    const name = cleanName(raw);
    if (!label || !name || name === label.name) return;
    label.name = name;
    [label.x, label.y] = clampPos(label, label.x, label.y);
    renderLabelEl(label);
    addToRoster(barId, name);
    emit();
  }

  // Pose (ou renomme) avec un prénom, puis ferme
  function commitName(raw) {
    const name = cleanName(raw);
    if (!name) { if (S.mode === 'edit') closeSheet(false); return; }
    if (S.mode === 'edit') {
      renameCurrent(name);
      closeSheet(false);
      return;
    }
    const label = sanitize({ id: uid(), name, x: S.pos.x, y: S.pos.y, color: S.color, size: S.size, font: S.font, fx: S.fx });
    [label.x, label.y] = clampPos(label, label.x, label.y);
    list.push(label);
    const node = renderLabelEl(label);
    node.classList.remove('lb-pop');
    void node.offsetWidth;
    node.classList.add('lb-pop');
    renderPins();
    addToRoster(barId, name);
    emit();
    closeSheet(false);
  }

  function commitInput() { commitName(sheet.input.value); }

  function setColor(c) {
    S.color = c;
    updateSwatches();
    updateStyleOpts();
    drawPreview();
    if (S.mode === 'edit') {
      const label = findLabel(S.id);
      if (label) { label.color = c; renderLabelEl(label); emit(); }
    }
  }

  function setFont(id) { S.font = id; applyStyle(); }
  function setFx(id) { S.fx = id; applyStyle(); }
  function applyStyle() {
    saveStyle();
    updateStyleOpts();
    drawPreview();
    const label = findLabel(S.id);
    if (label && S.mode === 'edit') {
      label.font = S.font; label.fx = S.fx;
      [label.x, label.y] = clampPos(label, label.x, label.y);
      renderLabelEl(label);
      emit();
    }
  }
  function updateStyleOpts() {
    sheet.fonts.querySelectorAll('.lb-opt').forEach((b) => b.classList.toggle('lb-on', b.dataset.font === S.font));
    sheet.fxs.querySelectorAll('.lb-opt').forEach((b) => {
      b.classList.toggle('lb-on', b.dataset.fx === S.fx);
      const cv = b.firstChild;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.width = 64 * dpr; cv.height = 34 * dpr;
      const c = cv.getContext('2d');
      c.clearRect(0, 0, cv.width, cv.height);
      paintLabel(c, 'Abc', S.color, cv.width / 2, cv.height / 2, 17 * dpr, 1, S.font, b.dataset.fx);
    });
  }

  function setSize(v) {
    S.size = Math.round(clamp(v, SIZE_MIN, SIZE_MAX) * 10) / 10;
    updateSizeVal();
    drawPreview();
    const label = findLabel(S.id);
    if (label && S.mode === 'edit') {
      label.size = S.size;
      [label.x, label.y] = clampPos(label, label.x, label.y);
      renderLabelEl(label);
      emit();
    }
  }

  function updateSwatches() {
    let preset = false;
    sheet.colors.querySelectorAll('.lb-swatch[data-color]').forEach((sw) => {
      const on = sw.dataset.color.toLowerCase() === String(S.color).toLowerCase();
      if (on) preset = true;
      sw.classList.toggle('lb-on', on);
    });
    const pick = sheet.colors.querySelector('.lb-pick');
    if (pick) {
      pick.classList.toggle('lb-on', !preset);
      if (!preset) pick.style.background = S.color; else pick.style.background = '';
      const inp = pick.querySelector('input');
      if (/^#[0-9a-f]{6}$/i.test(S.color)) inp.value = S.color;
    }
  }

  function updateSizeVal() {
    sheet.sizeVal.textContent = `Size / ขนาด  ${Math.round(S.size * 100)}%`;
  }

  // Puces du roster : filtrées pendant la frappe, prénoms déjà posés grisés
  function renderChips() {
    const q = sheet.input.value.trim().toLowerCase();
    const placed = new Set(list.map((l) => l.name.toLowerCase()));
    const current = S.mode === 'edit' && findLabel(S.id) ? findLabel(S.id).name.toLowerCase() : '';
    let names = getRoster(barId).filter((n) => n.toLowerCase() !== current);
    if (q) {
      const starts = names.filter((n) => n.toLowerCase().startsWith(q));
      const inside = names.filter((n) => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q));
      names = starts.concat(inside);
    } else {
      // non placés d'abord, ordre récent conservé
      names = names.filter((n) => !placed.has(n.toLowerCase())).concat(names.filter((n) => placed.has(n.toLowerCase())));
    }
    names = names.slice(0, 40);
    const frag = document.createDocumentFragment();
    names.forEach((n) => {
      const chip = el('button', 'lb-chip', { type: 'button' });
      chip.textContent = n;
      if (placed.has(n.toLowerCase())) chip.classList.add('lb-used');
      // appui long = retirer du roster
      let timer = 0, longDone = false;
      chip.addEventListener('pointerdown', () => {
        longDone = false;
        timer = setTimeout(() => {
          longDone = true;
          if (window.confirm(`Remove "${n}" from the list?`)) { removeFromRoster(barId, n); renderChips(); }
        }, 650);
      });
      const cancel = () => clearTimeout(timer);
      chip.addEventListener('pointerup', cancel);
      chip.addEventListener('pointerleave', cancel);
      chip.addEventListener('pointercancel', cancel);
      chip.addEventListener('contextmenu', (e) => e.preventDefault());
      // pointerdown empêché pour ne pas fermer le clavier avant le clic
      chip.addEventListener('mousedown', (e) => e.preventDefault());
      chip.addEventListener('click', () => { if (!longDone) commitName(n); });
      frag.appendChild(chip);
    });
    sheet.chips.replaceChildren(frag);
  }

  // Aperçu en direct dans la feuille (même rendu que la photo)
  function drawPreview() {
    if (!sheet || !S.open) return;
    const cv = sheet.preview;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const typed = cleanName(sheet.input.value);
    const name = typed || 'Name';
    let fs = Math.min(h * 0.5, 30 * S.size);
    const tw = textWidth(name, fs, S.font) + fs * PAD_X * 2;
    if (tw > w * 0.94) fs *= (w * 0.94) / tw;
    paintLabel(ctx, name, S.color, cv.width / 2, cv.height / 2, fs * dpr, typed ? 1 : 0.35, S.font, S.fx);
  }

  // ---------------------------------------------------------------------------
  // API publique
  // ---------------------------------------------------------------------------
  renderAll();

  return {
    setFaces(f) {
      faces = (f || []).filter((x) => x && x.w > 0 && x.h > 0).map((x) => ({ x: +x.x, y: +x.y, w: +x.w, h: +x.h }));
      renderPins();
    },
    getLabels,
    setLabels(next) {
      list = (next || []).map(sanitize);
      renderAll();
    },
    destroy() {
      destroyed = true;
      if (ro) ro.disconnect();
      layer.removeEventListener('pointerdown', onLayerDown);
      layer.removeEventListener('click', onLayerClick);
      layer.classList.remove('lb-layer');
      if (sheet) {
        closeSheet(false);
        clearTimeout(S.closeTimer);
        sheet.root.remove();
        sheet = null;
      }
      labelEls.forEach((n) => n.remove());
      labelEls.clear();
      pinEls.splice(0).forEach((p) => p.remove());
    },
  };
}
