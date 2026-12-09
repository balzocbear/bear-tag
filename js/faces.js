// Détection de visages 100 % locale (MediaPipe Tasks Vision, FaceDetector BlazeFace short range).
// La bibliothèque est chargée à la demande depuis jsDelivr ; en cas d'échec on renvoie [] sans jamais lever d'exception.
// Résultat : [{ x, y, w, h }] normalisés 0..1 (coin haut-gauche + taille), triés de gauche à droite.

const MP_VERSION = '1.3.0';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

const TIMEOUT_MS = 10000;
const MIN_CONF = 0.5;
const MAX_SIDE = 1280;      // taille max d'une image envoyée au détecteur
const TILE_MIN_SIDE = 800;  // en dessous, pas de passe en tuiles

let detectorPromise = null; // singleton

// crée (une seule fois) le détecteur ; GPU puis repli CPU
function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const vision = await import(/* @vite-ignore */ `${MP_BASE}/vision_bundle.mjs`);
      const { FaceDetector, FilesetResolver } = vision;
      const fileset = await FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
      const make = (delegate) => FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'IMAGE',
        minDetectionConfidence: MIN_CONF,
        minSuppressionThreshold: 0.3,
      });
      let det, cpu = false;
      try { det = await make('GPU'); } catch (e) { det = await make('CPU'); cpu = true; }
      return { det, make, cpu };
    })();
    // en cas d'échec, on autorise un nouvel essai plus tard
    detectorPromise.catch(() => { detectorPromise = null; });
  }
  return detectorPromise;
}

// dimensions naturelles de la source
function sizeOf(src) {
  const w = src.naturalWidth || src.videoWidth || src.displayWidth || src.width || 0;
  const h = src.naturalHeight || src.videoHeight || src.displayHeight || src.height || 0;
  return { w, h };
}

// découpe une zone (en pixels source) dans un canvas réduit à MAX_SIDE au plus
function crop(src, sx, sy, sw, sh) {
  const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * k));
  c.height = Math.max(1, Math.round(sh * k));
  const ctx = c.getContext('2d');
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

// lance le détecteur sur une zone et renvoie les boîtes normalisées dans l'image entière
function runZone(state, src, W, H, zx, zy, zw, zh) {
  const c = crop(src, zx, zy, zw, zh);
  const res = state.det.detect(c); // peut lever : géré par l'appelant
  const out = [];
  for (const d of (res && res.detections) || []) {
    const b = d.boundingBox;
    if (!b) continue;
    const score = (d.categories && d.categories[0] && d.categories[0].score) || 0;
    if (score < MIN_CONF) continue;
    const kx = zw / c.width, ky = zh / c.height;
    out.push({
      x: (zx + b.originX * kx) / W,
      y: (zy + b.originY * ky) / H,
      w: (b.width * kx) / W,
      h: (b.height * ky) / H,
      score,
    });
  }
  return out;
}

// zones de la passe en tuiles : bande haute de la photo, en 2 puis 3 colonnes qui se chevauchent
function tiles(W, H) {
  const band = Math.round(H * (H > W ? 0.6 : 0.7)); // les visages sont dans le haut (photos en pied)
  const zones = [];
  for (const cols of [2, 3]) {
    const tw = Math.round(W / (cols - (cols - 1) * 0.3)); // chevauchement de 30 %
    const step = (W - tw) / (cols - 1);
    for (let i = 0; i < cols; i++) zones.push([Math.round(i * step), 0, tw, band]);
  }
  return zones;
}

function iou(a, b) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  const small = Math.min(a.w * a.h, b.w * b.h);
  return { iou: inter / (a.w * a.h + b.w * b.h - inter || 1), cover: inter / (small || 1) };
}

// suppression des doublons (NMS) : on garde la boîte au meilleur score
function nms(boxes) {
  const sorted = boxes.slice().sort((a, b) => b.score - a.score);
  const keep = [];
  for (const b of sorted) {
    if (keep.every((k) => { const r = iou(k, b); return r.iou < 0.3 && r.cover < 0.6; })) keep.push(b);
  }
  return keep;
}

function clean(boxes) {
  return boxes
    .map((b) => {
      const x = Math.max(0, b.x), y = Math.max(0, b.y);
      return { x, y, w: Math.min(1, b.x + b.w) - x, h: Math.min(1, b.y + b.h) - y, score: b.score };
    })
    .filter((b) => b.w > 0.005 && b.h > 0.005 && b.w < 0.9 && b.h < 0.9);
}

async function detectInner(source) {
  const { w: W, h: H } = sizeOf(source);
  if (!W || !H) return [];
  const state = await getDetector();
  let boxes;
  try {
    boxes = runZone(state, source, W, H, 0, 0, W, H);
  } catch (e) {
    // le délégué GPU peut échouer au moment de detect() sur certains téléphones : repli CPU, une fois
    if (state.cpu) return [];
    try { state.det.close(); } catch (_) { /* rien */ }
    state.det = await state.make('CPU');
    state.cpu = true;
    boxes = runZone(state, source, W, H, 0, 0, W, H);
  }
  if (Math.max(W, H) >= TILE_MIN_SIDE) {
    for (const [zx, zy, zw, zh] of tiles(W, H)) {
      try { boxes = boxes.concat(runZone(state, source, W, H, zx, zy, zw, zh)); } catch (e) { /* tuile ignorée */ }
    }
  }
  return nms(clean(boxes))
    .sort((a, b) => (a.x + a.w / 2) - (b.x + b.w / 2))
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
}

export async function detectFaces(source) {
  try {
    if (!source || typeof document === 'undefined') return [];
    // attend que l'image soit décodée si besoin
    if (source.decode && source.complete === false) { try { await source.decode(); } catch (e) { return []; } }
    let timer;
    const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve([]), TIMEOUT_MS); });
    const result = await Promise.race([detectInner(source).catch(() => []), timeout]);
    clearTimeout(timer);
    return Array.isArray(result) ? result : [];
  } catch (e) {
    return [];
  }
}
