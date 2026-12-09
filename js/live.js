// Carte "LIVE" : QR code stylé de la chaîne YouTube du bar, posée à la place du logo.
// QR généré sur le téléphone avec qr-code-styling (même moteur que AsiaQR / LineQR Studio).

export const LIVE_LINKS = {
  tomcats:    'https://www.youtube.com/@TomcatsBarSoi6',
  oppa:       'https://www.youtube.com/@OppaBarSoi6',
  baba:       'https://www.youtube.com/@Soi6BabaBar',
  soi6:       'https://www.youtube.com/@Soi6BarPattayaSoi6',
  onlyfuns:   'https://www.youtube.com/@Soi6OnlyFunsBar',
  thepimp:    'https://www.youtube.com/@Soi6ThePIMPBar',
  goodfellas: 'https://www.youtube.com/@Soi6GoodFellas',
  bts:        'https://www.youtube.com/@BTSBarSoi6',
};

const LIB = 'https://cdn.jsdelivr.net/npm/qr-code-styling@1.9.2/lib/qr-code-styling.js';
let libPromise = null;
function loadLib() {
  if (window.QRCodeStyling) return Promise.resolve();
  if (!libPromise) {
    libPromise = new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = LIB; s.onload = ok; s.onerror = () => { libPromise = null; ko(new Error('QR lib')); };
      document.head.appendChild(s);
    });
  }
  return libPromise;
}

const toBitmap = (blob) => createImageBitmap(blob);

// couleur assez sombre pour rester scannable
function dark(hex, f = -0.45) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(v * (1 + f));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('');
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const cache = new Map();

// Carte 600 x 760 : bandeau LIVE, QR avec le logo du bar au centre, "SCAN ME"
export function loadLiveCard(bar, logoImg) {
  if (!cache.has(bar.id)) {
    const p = makeCard(bar, logoImg);
    p.catch(() => cache.delete(bar.id));
    cache.set(bar.id, p);
  }
  return cache.get(bar.id);
}

async function makeCard(bar, logoImg) {
  await loadLib();
  try { await document.fonts.load('700 60px Fredoka'); } catch (_) { /* repli */ }
  const W = 600, H = 760, pad = 34, qrS = W - pad * 2;
  const prim = (bar.colors && bar.colors.primary) || '#2F86FF';
  const ink = dark(prim);

  // logo du bar au centre du QR (data URL pour la librairie)
  let image;
  if (logoImg) {
    const c = document.createElement('canvas');
    const iw = logoImg.naturalWidth || logoImg.width, ih = logoImg.naturalHeight || logoImg.height;
    const k = 300 / Math.max(iw, ih);
    c.width = Math.round(iw * k); c.height = Math.round(ih * k);
    c.getContext('2d').drawImage(logoImg, 0, 0, c.width, c.height);
    image = c.toDataURL('image/png');
  }

  const qr = new window.QRCodeStyling({
    width: qrS, height: qrS, margin: 0, data: LIVE_LINKS[bar.id] || 'https://www.youtube.com',
    image, qrOptions: { errorCorrectionLevel: 'H' },
    dotsOptions: { type: 'rounded', gradient: { type: 'linear', rotation: Math.PI / 4, colorStops: [{ offset: 0, color: ink }, { offset: 1, color: '#111118' }] } },
    cornersSquareOptions: { type: 'extra-rounded', color: ink },
    cornersDotOptions: { type: 'dot', color: '#E5002B' },
    backgroundOptions: { color: '#FFFFFF' },
    imageOptions: { margin: 6, imageSize: 0.32, hideBackgroundDots: true },
  });
  const raw = await Promise.race([qr.getRawData('png'), new Promise((_, ko) => setTimeout(() => ko(new Error('QR timeout')), 8000))]);
  const qrBmp = await toBitmap(raw);

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // carte blanche, liseré couleur du bar, ombre
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  rr(ctx, 8, 8, W - 16, H - 16, 44); ctx.fillStyle = prim; ctx.fill();
  ctx.restore();
  rr(ctx, 18, 18, W - 36, H - 36, 36); ctx.fillStyle = '#FFFFFF'; ctx.fill();

  // bandeau LIVE
  const bandY = 30, bandH = 92;
  rr(ctx, pad, bandY, W - pad * 2, bandH, 26);
  const g = ctx.createLinearGradient(0, bandY, 0, bandY + bandH);
  g.addColorStop(0, '#FF2D46'); g.addColorStop(1, '#C8001E');
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(pad + 56, bandY + bandH / 2, 16, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 58px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', W / 2 + 16, bandY + bandH / 2 + 3);

  // QR
  const qrY = bandY + bandH + 22;
  ctx.drawImage(qrBmp, pad, qrY, qrS, qrS);

  // SCAN ME
  ctx.fillStyle = '#14141D';
  ctx.font = '700 44px Fredoka, system-ui, sans-serif';
  ctx.fillText('SCAN ME · YouTube', W / 2, H - 52);
  return cv;
}
