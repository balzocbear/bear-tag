// Bear Tag — module SHELL : écrans, photos, éditeur, stickers, export / partage.
import { BARS, getBar, loadBarLogo, loadBarBadge, logoRect, drawBarLogo } from './bars.js';
import { loadLiveCard } from './live.js';
import { createLabelEditor, drawLabels, ensureFont } from './labels.js';

// ---------- Raccourcis DOM ----------
const $ = (id) => document.getElementById(id);
const el = {
  mascot: $('mascot'),
  barChip: $('barChip'), barChipName: $('barChipName'),
  home: $('screenHome'), photos: $('screenPhotos'), editor: $('screenEditor'),
  barGrid: $('barGrid'), photosBar: $('photosBar'),
  btnAddPhotos: $('btnAddPhotos'), btnCamera: $('btnCamera'),
  fileInput: $('fileInput'), cameraInput: $('cameraInput'),
  stageWrap: $('stageWrap'), stage: $('stage'),
  stagePhoto: $('stagePhoto'), stageLogo: $('stageLogo'), stageLayer: $('stageLayer'),
  stageStickers: $('stageStickers'), btnStickers: $('btnStickers'),
  modeSwitch: $('modeSwitch'), sideLogo: $('sideLogo'), sideBarName: $('sideBarName'),
  facesPill: $('facesPill'), strip: $('strip'),
  actionsAll: $('actionsAll'),
  btnDownload: $('btnDownload'), btnShare: $('btnShare'),
  btnDownloadAll: $('btnDownloadAll'), btnShareAll: $('btnShareAll'),
  toast: $('toast'),
};

// clés localStorage gardées en "babatag.*" pour conserver la mémoire du bar et des prénoms
const STORE_BAR = 'babatag.bar';
const MAX_PIXELS = 16777216; // limite canvas iOS Safari (~16,7 Mpx)

// ---------- État ----------
// photo : { id, file, url, thumb, W, H, labels, stickers, faces, facesPending, cache }
const S = { bar: null, photos: [], cur: -1, editor: null, stickers: null, screen: null, busy: false, logoSrc: '' };
let uid = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const current = () => S.photos[S.cur] || null;

// ---------- Mascotte : deux poses qui alternent (CSS) + rebond ----------
import('./mascot.js').then((m) => {
  const poses = Array.isArray(m.POSES) ? m.POSES : Object.keys(m.POSES || {});
  const pick = (...names) => names.find((n) => poses.includes(n)) || 'repos';
  const a = pick('salut', 'repos');
  const b = pick('hourra', 'content', 'repos');
  el.mascot.innerHTML = `<span class="pose pose-a">${m.blooSVG({ pose: a, px: 4 })}</span>`
    + (b !== a ? `<span class="pose pose-b">${m.blooSVG({ pose: b, px: 4 })}</span>` : '');
  el.mascot.classList.toggle('is-animated', b !== a);
}).catch(() => {});

// ---------- Stickers (module chargé à la demande, échec silencieux) ----------
let stickersModule = null;
const loadStickers = () => (stickersModule ||= import('./stickers.js').catch((err) => { console.warn('stickers', err); return null; }));

// ---------- Détection de visages (chargée à la demande) ----------
let facesModule = null;
const loadFaces = () => (facesModule ||= import('./faces.js').catch(() => null));

// ---------- Toast ----------
let toastTimer = 0;
function toast(msg, isError = false) {
  el.toast.textContent = msg;
  el.toast.classList.toggle('is-error', isError);
  el.toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), 2200);
}

// ---------- Logos ----------
// Convertit l'élément renvoyé par loadBarLogo en URL utilisable dans un <img>
// (un même canvas ne peut pas être affiché à deux endroits).
async function logoSrc(bar, badge = false) {
  try {
    const node = await (badge ? loadBarBadge(bar) : loadBarLogo(bar));
    if (!node) return '';
    if (node instanceof HTMLImageElement) return node.currentSrc || node.src;
    if (node.toDataURL) return node.toDataURL('image/png');
  } catch { /* échec silencieux */ }
  return '';
}

// ---------- Navigation ----------
function show(name) {
  S.screen = name;
  document.body.dataset.screen = name;
  el.home.hidden = name !== 'home';
  el.photos.hidden = name !== 'photos';
  el.editor.hidden = name !== 'editor';
  el.barChip.hidden = name === 'home' || !S.bar;
  if (name !== 'editor') destroyEditor();
}

// ---------- Écran 1 : bars ----------
function renderHome() {
  el.barGrid.innerHTML = '';
  BARS.forEach((bar, i) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'bar-tile' + (S.bar && S.bar.id === bar.id ? ' is-current' : '');
    tile.style.animationDelay = `${i * 40}ms`;
    if (bar.colors && bar.colors.primary) tile.style.setProperty('--bar-c', bar.colors.primary);
    tile.innerHTML = '<span class="bar-tile-check"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Your bar</span>'
      + '<span class="bar-tile-logo"><span class="ph"></span></span><span class="bar-tile-name"></span>';
    tile.querySelector('.bar-tile-name').textContent = bar.name;
    logoSrc(bar, true).then((src) => {
      if (!src) return;
      const img = new Image();
      img.alt = '';
      img.src = src;
      tile.querySelector('.bar-tile-logo').replaceChildren(img);
    });
    tile.addEventListener('click', () => chooseBar(bar));
    el.barGrid.appendChild(tile);
  });
}

async function chooseBar(bar) {
  S.bar = bar;
  try { localStorage.setItem(STORE_BAR, bar.id); } catch {}
  updateBarUI();
  // Changement de bar : on invalide les exports en cache
  S.photos.forEach((p) => { p.cache = null; });
  if (S.photos.length) openEditor(); else show('photos');
}

function updateBarUI() {
  if (!S.bar) return;
  el.barChipName.textContent = S.bar.name;
  el.sideBarName.textContent = S.bar.name;
  const bar = S.bar;
  const c = (bar.colors && bar.colors.primary) || '';
  el.barChip.style.setProperty('--bar-c', c || 'var(--blue)');
  logoSrc(bar).then((src) => {
    if (S.bar !== bar) return;
    el.photosBar.innerHTML = '';
    el.sideLogo.innerHTML = '';
    if (src) {
      for (const box of [el.photosBar, el.sideLogo]) {
        const img = new Image();
        img.alt = bar.name;
        img.src = src;
        box.appendChild(img);
      }
    }
  });
  refreshOverlay();
}

// ---------- Mode Logo / Live ----------
const STORE_MODE = 'babatag.mode';
S.mode = (() => { try { return localStorage.getItem(STORE_MODE) === 'live' ? 'live' : 'logo'; } catch { return 'logo'; } })();

// carte Live du bar courant (QR YouTube + logo au centre)
async function liveCard(bar) {
  let logo = null;
  try { logo = await loadBarLogo(bar); } catch {}
  return loadLiveCard(bar, logo);
}

// aperçu en bas à droite : logo du bar ou carte Live selon le mode
function refreshOverlay() {
  const bar = S.bar, mode = S.mode;
  if (!bar) return;
  S.logoSrc = '';
  el.stageLogo.hidden = true;
  const job = mode === 'live'
    ? liveCard(bar).then((c) => c.toDataURL('image/png')).catch(() => { toast('Live QR needs internet · ต้องใช้อินเทอร์เน็ต', true); return ''; })
    : logoSrc(bar);
  job.then((src) => {
    if (S.bar !== bar || S.mode !== mode || !src) return;
    S.logoSrc = src;
    el.stageLogo.src = src;
    el.stageLogo.hidden = false;
  });
}

function setMode(mode) {
  S.mode = mode;
  try { localStorage.setItem(STORE_MODE, mode); } catch {}
  el.modeSwitch.dataset.mode = mode;
  document.querySelectorAll('#modeSwitch [data-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
  refreshOverlay();
}
el.modeSwitch.dataset.mode = S.mode;
document.querySelectorAll('#modeSwitch [data-mode]').forEach((b) => {
  b.classList.toggle('is-on', b.dataset.mode === S.mode);
  b.addEventListener('click', () => { if (S.mode !== b.dataset.mode) setMode(b.dataset.mode); });
});

el.barChip.addEventListener('click', () => { renderHome(); show('home'); });

// ---------- Écran 2 : ajout de photos ----------
el.btnAddPhotos.addEventListener('click', () => el.fileInput.click());
el.btnCamera.addEventListener('click', () => el.cameraInput.click());
el.fileInput.addEventListener('change', onFiles);
el.cameraInput.addEventListener('change', onFiles);

async function onFiles(e) {
  const files = [...(e.target.files || [])].filter((f) => !f.type || f.type.startsWith('image/'));
  e.target.value = ''; // permet de re-sélectionner le même fichier
  if (!files.length) return;
  const firstNew = S.photos.length;
  let added = 0;
  for (const file of files) {
    const p = await preparePhoto(file);
    if (p) { S.photos.push(p); added++; }
  }
  if (!added) { toast("Can't open photo · เปิดรูปไม่ได้", true); return; }
  if (S.screen === 'editor') {
    destroyEditor(); // sauvegarde les étiquettes AVANT de changer de photo
    S.cur = firstNew;
    renderStrip();
    showPhoto();
  } else {
    S.cur = firstNew;
    openEditor();
  }
}

// Lit les dimensions orientées (EXIF) et fabrique une miniature légère
async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  let W = 0, H = 0, thumb = url, src = null;
  try {
    try {
      src = await createImageBitmap(file, { imageOrientation: 'from-image' });
      W = src.width; H = src.height;
    } catch {
      src = await loadImg(url);
      W = src.naturalWidth; H = src.naturalHeight;
    }
    if (!W || !H) throw new Error('size');
    // miniature 160 px
    const s = 160 / Math.min(W, H);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * s));
    c.height = Math.max(1, Math.round(H * s));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.7));
    if (blob) thumb = URL.createObjectURL(blob);
  } catch {
    URL.revokeObjectURL(url);
    return null;
  } finally {
    if (src && src.close) src.close();
  }
  return { id: ++uid, file, url, thumb, W, H, labels: [], stickers: [], faces: null, facesPending: false, cache: null };
}

function loadImg(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

// ---------- Écran 3 : éditeur ----------
function openEditor() {
  if (!S.photos.length) { show('photos'); return; }
  if (S.cur < 0 || S.cur >= S.photos.length) S.cur = 0;
  show('editor');
  renderStrip();
  showPhoto();
}

// Taille du stage = ratio exact de la photo, contenu dans l'espace disponible
function layoutStage() {
  const p = current();
  if (!p || S.screen !== 'editor') return;
  const r = el.stageWrap.getBoundingClientRect();
  const aw = r.width, ah = r.height;
  if (aw <= 0 || ah <= 0) return;
  const ratio = p.W / p.H;
  let w, h;
  if (aw / ah > ratio) { h = ah; w = ah * ratio; } else { w = aw; h = aw / ratio; }
  el.stage.style.width = `${Math.floor(w)}px`;
  el.stage.style.height = `${Math.floor(h)}px`;
}

// Aperçu du logo positionné via logoRect converti en %
function placeLogo() {
  const p = current();
  if (!p) return;
  const li = el.stageLogo;
  const r = logoRect(p.W, p.H, li.naturalWidth ? li.naturalHeight / li.naturalWidth : 1);
  const st = el.stageLogo.style;
  st.left = `${(r.x / p.W) * 100}%`;
  st.top = `${(r.y / p.H) * 100}%`;
  st.width = `${(r.w / p.W) * 100}%`;
  st.height = `${(r.h / p.H) * 100}%`;
  el.stageLogo.hidden = !S.logoSrc;
}

function saveLabels() {
  const p = current();
  if (p && S.editor) {
    try { p.labels = S.editor.getLabels() || []; } catch {}
  }
}

function destroyEditor() {
  destroyStickers();
  if (!S.editor) return;
  saveLabels();
  try { S.editor.destroy(); } catch {}
  S.editor = null;
  el.stageLayer.innerHTML = '';
}

// ----- Stickers : un calque par photo, détruit/recréé comme l'éditeur d'étiquettes -----
let stickerToken = 0;

function saveStickers() {
  const p = current();
  if (p && S.stickers) {
    try { p.stickers = S.stickers.getStickers() || []; } catch {}
  }
}

function destroyStickers() {
  stickerToken++; // annule un montage en attente
  if (!S.stickers) return;
  saveStickers();
  try { S.stickers.destroy(); } catch {}
  S.stickers = null;
  el.stageStickers.innerHTML = '';
}

async function mountStickers() {
  destroyStickers();
  const p = current();
  if (!p) return;
  const token = stickerToken;
  const mod = await loadStickers();
  // la photo a pu changer pendant le chargement du module
  if (token !== stickerToken || current() !== p || S.screen !== 'editor') return;
  if (!mod || !mod.createStickerLayer) return;
  let layer = null;
  try {
    layer = mod.createStickerLayer({
      layer: el.stageStickers,
      stickers: (p.stickers || []).map((s) => ({ ...s })),
      onChange: (list) => {
        if (Array.isArray(list)) p.stickers = list;
        else if (layer) { try { p.stickers = layer.getStickers(); } catch {} }
        p.cache = null;
      },
    });
  } catch (err) { console.warn('stickers', err); return; }
  S.stickers = layer;
}

function safeStickers(layer) {
  try { return layer.getStickers() || []; } catch { return []; }
}

// Bouton Stickers : feuille de choix -> sticker posé au centre de la photo
async function openStickers() {
  const mod = await loadStickers();
  if (!mod || !mod.openStickerPicker) { toast('Stickers not available · ใช้สติกเกอร์ไม่ได้', true); return; }
  if (!S.stickers) await mountStickers();
  try {
    mod.openStickerPicker({
      onPick: (item) => {
        if (!item || !S.stickers || S.screen !== 'editor') return;
        try { S.stickers.add(item); } catch (err) { console.warn('stickers', err); }
        const p = current();
        if (p) { p.stickers = safeStickers(S.stickers); p.cache = null; }
      },
    });
  } catch (err) {
    console.warn('stickers', err);
    toast('Oops, try again · ลองใหม่อีกครั้ง', true);
  }
}
el.btnStickers.addEventListener('click', openStickers);

function mountEditor() {
  destroyEditor();
  const p = current();
  if (!p || !S.bar) return;
  let ed = null;
  ed = createLabelEditor({
    layer: el.stageLayer,
    barId: S.bar.id,
    labels: p.labels.map((l) => ({ ...l })),
    onChange: (labels) => {
      if (Array.isArray(labels)) p.labels = labels;
      else if (ed) { try { p.labels = ed.getLabels(); } catch {} }
      p.cache = null;
    },
  });
  S.editor = ed;
  if (p.faces) { try { ed.setFaces(p.faces); } catch {} }
  mountStickers();
}

function showPhoto() {
  const p = current();
  if (!p) return;
  // Sauvegarde les étiquettes de la photo précédente avant de recréer l'éditeur
  destroyEditor();
  layoutStage();
  placeLogo();
  el.stagePhoto.classList.add('is-loading');
  el.stagePhoto.onload = () => {
    el.stagePhoto.classList.remove('is-loading');
    runFaces(p);
  };
  el.stagePhoto.src = p.url;
  mountEditor();
  updateStripActive();
  updateFacesPill();
  if (el.stagePhoto.complete && el.stagePhoto.naturalWidth && el.stagePhoto.src === p.url) {
    el.stagePhoto.classList.remove('is-loading');
    runFaces(p);
  }
}

// Détection lancée une seule fois par photo ; l'éditeur reste utilisable pendant ce temps
async function runFaces(p) {
  if (p.faces || p.facesPending) return;
  p.facesPending = true;
  updateFacesPill();
  let faces = [];
  try {
    const mod = await loadFaces();
    if (mod && mod.detectFaces) {
      // source : l'<img> affichée (orientation EXIF déjà appliquée)
      const src = current() === p ? el.stagePhoto : await loadImg(p.url);
      faces = (await mod.detectFaces(src)) || [];
    }
  } catch { faces = []; }
  p.faces = faces;
  p.facesPending = false;
  updateFacesPill();
  if (current() === p && S.editor) { try { S.editor.setFaces(faces); } catch {} }
}

function updateFacesPill() {
  const p = current();
  el.facesPill.hidden = !(p && p.facesPending && S.screen === 'editor');
}

// ---------- Miniatures ----------
function renderStrip() {
  el.strip.innerHTML = '';
  S.photos.forEach((p, i) => {
    const b = document.createElement('div');
    b.className = 'thumb';
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.dataset.id = p.id;
    b.innerHTML = `<img alt="" src="${p.thumb}"><span class="thumb-badge">${i + 1}</span>
      <button class="thumb-remove" type="button" aria-label="Remove photo / ลบรูป">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>
      </button>`;
    b.addEventListener('click', (e) => {
      if (e.target.closest('.thumb-remove')) { removePhoto(p); return; }
      selectPhoto(p);
    });
    el.strip.appendChild(b);
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'thumb thumb-add';
  add.setAttribute('aria-label', 'Add photos / เพิ่มรูป');
  add.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  add.addEventListener('click', () => el.fileInput.click());
  el.strip.appendChild(add);
  const pad = document.createElement('span');
  pad.className = 'strip-pad';
  el.strip.appendChild(pad);

  el.actionsAll.hidden = S.photos.length < 2;
  el.btnDownloadAll.querySelector('span').firstChild.textContent = `Download all (${S.photos.length})`;
  // la hauteur dispo a changé -> recalcul du stage
  requestAnimationFrame(layoutStage);
}

function updateStripActive() {
  const p = current();
  el.strip.querySelectorAll('.thumb[data-id]').forEach((t) => {
    const on = p && String(p.id) === t.dataset.id;
    t.classList.toggle('is-active', on);
    if (on) t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
}

function selectPhoto(p) {
  const i = S.photos.indexOf(p);
  if (i < 0 || i === S.cur) return;
  destroyEditor(); // sauvegarde les étiquettes AVANT de changer de photo
  S.cur = i;
  showPhoto();
}

function removePhoto(p) {
  const i = S.photos.indexOf(p);
  if (i < 0) return;
  const labels = current() === p && S.editor ? safeLabels(S.editor) : p.labels;
  const stickers = stickersFor(p);
  if ((labels.length || stickers.length) && !confirm('Remove this photo? · ลบรูปนี้?')) return;
  const wasCurrent = i === S.cur;
  if (wasCurrent) destroyEditor(); else { saveLabels(); saveStickers(); }
  S.photos.splice(i, 1);
  URL.revokeObjectURL(p.url);
  if (p.thumb !== p.url) URL.revokeObjectURL(p.thumb);
  if (!S.photos.length) {
    S.cur = -1;
    el.stagePhoto.removeAttribute('src');
    show('photos');
    return;
  }
  if (i < S.cur || (wasCurrent && S.cur >= S.photos.length)) S.cur = Math.max(0, S.cur - 1);
  renderStrip();
  if (wasCurrent) showPhoto(); else updateStripActive();
}

function safeLabels(ed) {
  try { return ed.getLabels() || []; } catch { return []; }
}

// ---------- Export ----------
function labelsFor(p) {
  return p === current() && S.editor ? safeLabels(S.editor) : p.labels;
}

function stickersFor(p) {
  return (p === current() && S.stickers ? safeStickers(S.stickers) : p.stickers) || [];
}

function fileName(p) {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${S.bar.id}-${ymd}-${S.photos.indexOf(p) + 1}.jpg`;
}

// Rendu à la résolution native (EXIF respecté) : photo -> étiquettes -> stickers -> logo / carte Live
async function renderPhoto(p) {
  const labels = labelsFor(p);
  const stickers = stickersFor(p);
  const key = S.bar.id + '|' + S.mode + '|' + JSON.stringify(labels) + '|' + JSON.stringify(stickers.map((t) => [t.id, t.x, t.y, t.w, t.rot])); // pas les src (dataURL longues)
  if (p.cache && p.cache.key === key) return p.cache.blob;

  let src, W, H;
  try {
    src = await createImageBitmap(p.file, { imageOrientation: 'from-image' });
    W = src.width; H = src.height;
  } catch {
    src = await loadImg(p.url);
    W = src.naturalWidth; H = src.naturalHeight;
  }
  // Garde-fou mémoire : réduit seulement au-delà de la limite canvas iOS
  const scale = W * H > MAX_PIXELS ? Math.sqrt(MAX_PIXELS / (W * H)) : 1;
  const cw = Math.floor(W * scale), ch = Math.floor(H * scale);

  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  if (src.close) src.close();

  await ensureFont();
  drawLabels(ctx, labels, cw, ch);
  if (stickers.length) {
    const mod = await loadStickers();
    if (mod && mod.drawStickers) await mod.drawStickers(ctx, stickers, cw, ch);
  }
  if (S.mode === 'live') {
    const card = await liveCard(S.bar);
    const r = logoRect(cw, ch, card.height / card.width);
    ctx.drawImage(card, r.x, r.y, r.w, r.h);
  } else {
    await drawBarLogo(ctx, S.bar, cw, ch);
  }

  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  canvas.width = canvas.height = 0; // libère la mémoire
  if (!blob) throw new Error('export');
  p.cache = { key, blob };
  return blob;
}

async function photoFile(p) {
  const blob = await renderPhoto(p);
  return new File([blob], fileName(p), { type: 'image/jpeg', lastModified: Date.now() });
}

function saveFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Verrou pendant un export + état visuel du bouton
async function withBusy(btn, fn) {
  if (S.busy) return;
  S.busy = true;
  btn.classList.add('is-busy');
  try { await fn(); }
  catch (err) {
    if (!(err && err.name === 'AbortError')) {
      console.error(err);
      toast('Oops, try again · ลองใหม่อีกครั้ง', true);
    }
  } finally {
    S.busy = false;
    btn.classList.remove('is-busy');
  }
}

async function downloadCurrent() {
  const p = current();
  if (!p) return;
  saveFile(await photoFile(p));
  toast('Saved ✓ · บันทึกแล้ว');
}

async function downloadAll() {
  saveLabels(); saveStickers();
  const n = S.photos.length;
  const label = el.btnDownloadAll.querySelector('span').firstChild;
  try {
    for (let i = 0; i < n; i++) {
      label.textContent = `${i + 1} / ${n}…`;
      saveFile(await photoFile(S.photos[i]));
      if (i < n - 1) await sleep(700); // petit délai entre chaque téléchargement
    }
  } finally {
    label.textContent = `Download all (${S.photos.length})`;
  }
  toast(`Saved ${n} ✓ · บันทึกแล้ว`);
}

// Partage natif ; si le délai de génération a fait expirer le geste utilisateur,
// on demande de retaper (les fichiers sont alors en cache, donc instantanés).
async function shareFiles(files, fallback) {
  const canShareFiles = navigator.share && navigator.canShare && navigator.canShare({ files });
  if (!canShareFiles) { await fallback(); return; }
  try {
    await navigator.share({ files });
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    if (err && err.name === 'NotAllowedError') { toast('Tap Share again · แตะแชร์อีกครั้ง'); return; }
    throw err;
  }
}

async function shareCurrent() {
  const p = current();
  if (!p) return;
  const file = await photoFile(p);
  await shareFiles([file], async () => { saveFile(file); toast('Saved ✓ · บันทึกแล้ว'); });
}

async function shareAll() {
  saveLabels(); saveStickers();
  const files = [];
  for (const p of S.photos) files.push(await photoFile(p));
  if (navigator.share && navigator.canShare && navigator.canShare({ files })) {
    await shareFiles(files, async () => {});
  } else {
    // Repli : téléchargements un par un
    for (let i = 0; i < files.length; i++) {
      saveFile(files[i]);
      if (i < files.length - 1) await sleep(700);
    }
    toast(`Saved ${files.length} ✓ · บันทึกแล้ว`);
  }
}

el.btnDownload.addEventListener('click', () => withBusy(el.btnDownload, downloadCurrent));
el.btnShare.addEventListener('click', () => withBusy(el.btnShare, shareCurrent));
el.btnDownloadAll.addEventListener('click', () => withBusy(el.btnDownloadAll, downloadAll));
el.btnShareAll.addEventListener('click', () => withBusy(el.btnShareAll, shareAll));

// ---------- Redimensionnement / rotation ----------
let rafId = 0;
const relayout = () => { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(layoutStage); };
if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(el.stageWrap);
el.stageLogo.addEventListener('load', placeLogo); // ratio réel du logo connu après chargement
window.addEventListener('resize', relayout);
window.addEventListener('orientationchange', () => setTimeout(relayout, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', relayout);

// Avertit avant de quitter si des photos sont en cours
window.addEventListener('beforeunload', (e) => {
  if (S.photos.some((p) => labelsFor(p).length || stickersFor(p).length)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ---------- Micro-animation : onde au tap ----------
const RIPPLE_SEL = '.btn, .bar-tile';
const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
document.addEventListener('pointerdown', (e) => {
  if (reduceMotion.matches || (e.button && e.button !== 0)) return;
  const host = e.target.closest && e.target.closest(RIPPLE_SEL);
  if (!host) return;
  const r = host.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.left = `${e.clientX - r.left}px`;
  dot.style.top = `${e.clientY - r.top}px`;
  host.appendChild(dot);
  setTimeout(() => dot.remove(), 650);
}, { passive: true });

// ---------- Démarrage ----------
function init() {
  let saved = null;
  try { saved = localStorage.getItem(STORE_BAR); } catch {}
  const bar = saved && getBar(saved);
  if (bar) {
    S.bar = bar;
    updateBarUI();
    show('photos');
  } else {
    renderHome();
    show('home');
  }
  // précharge le module visages en tâche de fond (n'interfère pas avec l'UI)
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => { loadFaces(); loadStickers(); });
}

init();
