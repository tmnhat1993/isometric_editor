import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { state } from './state.js';
import { buildProceduralGroup } from './procedural.js';
import { createBuildingMesh } from './building.js';
import { updateUI, notify } from './ui.js';

// 1x1 gray PNG data URL — dùng khi GLB tham chiếu texture ngoài (blob-relative không load được)
const FALLBACK_TEXTURE_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function createGlbLoaderWithFallbackTextures() {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith('blob:')) return url;
    if (url.includes('/Textures/') || url.includes('/textures/')) return FALLBACK_TEXTURE_DATA_URL;
    return url;
  });
  return new GLTFLoader(manager);
}

const gltfLoader = createGlbLoaderWithFallbackTextures();

/** @param {THREE.Object3D} scene
 *  @param {string|number} [colorHex] - Base color (vd. '#6b9fff'). Mặc định 0x888888. */
function applyNeutralMaterialTint(scene, colorHex) {
  let hex = 0x888888;
  if (colorHex != null) {
    if (typeof colorHex === 'number') hex = colorHex;
    else if (typeof colorHex === 'string' && colorHex.startsWith('#')) hex = parseInt(colorHex.slice(1), 16);
  }
  scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (m.color) m.color.setHex(hex);
      if (m.emissive) m.emissive.setHex(0x000000);
      m.map = null;
      m.emissiveMap = null;
    });
  });
}

let editingBtId = null;
let procLayers = [];
let selectedLayerId = null;
let currentModelMode = 'procedural';
let glbDataUrl = null;
let glbBound = false; // module-level so binding survives regardless of DOM
let prevScene, prevCamera, prevRenderer, prevAnimId, prevGroup = null;
let prevIsDragging = false, prevLastMouse = { x: 0, y: 0 }, prevTheta = 40, prevPhi = 50;

export function openBuildingEditor(btId) {
  editingBtId = btId;
  const title = document.getElementById('beModalTitle');
  const name = document.getElementById('beName');
  const emoji = document.getElementById('beEmoji');
  const sizeW = document.getElementById('beSizeW');
  const sizeD = document.getElementById('beSizeD');
  const height = document.getElementById('beHeight');
  const color = document.getElementById('beColor');
  const colorHex = document.getElementById('beColorHex');
  const glbFileName = document.getElementById('glbFileName');
  const glbScale = document.getElementById('glbScale');
  const glbOffsetY = document.getElementById('glbOffsetY');
  const glbRotY = document.getElementById('glbRotY');
  const glbControls = document.getElementById('glbControls');

  if (btId) {
    const bt = state.buildingTypes.find((b) => b.id === btId);
    if (title) title.textContent = 'EDIT: ' + bt.name;
    if (name) name.value = bt.name;
    if (emoji) emoji.value = bt.emoji;
    if (sizeW) sizeW.value = bt.sizeW;
    if (sizeD) sizeD.value = bt.sizeD;
    if (height) height.value = bt.height;
    if (color) color.value = bt.color;
    if (colorHex) colorHex.value = bt.color;
    procLayers = JSON.parse(JSON.stringify(bt.procedureDef || []));
    currentModelMode = bt.modelMode || 'procedural';
    glbDataUrl = bt.glbDataUrl || null;
    if (glbFileName) glbFileName.textContent = bt.glbFileName || 'model.glb';
    if (glbScale) glbScale.value = bt.glbScale || 1;
    if (glbOffsetY) glbOffsetY.value = bt.glbOffsetY || 0;
    if (glbRotY) glbRotY.value = bt.glbRotY || 0;
  } else {
    if (title) title.textContent = 'NEW BUILDING TYPE';
    if (name) name.value = 'New Building';
    if (emoji) emoji.value = '🏗';
    if (sizeW) sizeW.value = 2;
    if (sizeD) sizeD.value = 2;
    if (height) height.value = 3;
    if (color) color.value = '#6b9fff';
    if (colorHex) colorHex.value = '#6b9fff';
    procLayers = [{ id: 'l_' + Date.now(), type: 'box', label: 'Main Body', wx: 0.8, wy: 1, wz: 0.8, ox: 0, oy: 0.5, oz: 0, color: '#6b9fff', roughness: 0.6, metalness: 0.05 }];
    currentModelMode = 'procedural';
    glbDataUrl = null;
    if (glbFileName) glbFileName.textContent = '';
    if (glbControls) glbControls.style.display = 'none';
    if (glbScale) glbScale.value = 1;
    if (glbOffsetY) glbOffsetY.value = 0;
    if (glbRotY) glbRotY.value = 0;
  }
  selectedLayerId = null;
  const modal = document.getElementById('buildingEditorModal');
  if (modal) modal.classList.add('open');
  setModelMode(currentModelMode);
  renderLayerList();
  initProcPreview();
  refreshProcPreview();
  bindGlbOnce();
  bindProcInputsOnce();
}

function bindProcInputsOnce() {
  const ids = ['beSizeW', 'beSizeD', 'beHeight', 'beColor', 'beColorHex', 'glbScale', 'glbOffsetY', 'glbRotY'];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el || el._procBound) return;
    el._procBound = true;
    el.addEventListener('input', () => {
      if (id === 'beColor' && document.getElementById('beColorHex')) document.getElementById('beColorHex').value = el.value;
      if (id === 'beColorHex' && document.getElementById('beColor')) document.getElementById('beColor').value = el.value;
      refreshProcPreview();
    });
  });
}

function bindGlbOnce() {
  if (glbBound) return;
  const zone = document.getElementById('glbDropZone');
  const input = document.getElementById('glbFileInput');
  if (!zone || !input) return;
  glbBound = true;
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag');
    const f = e.dataTransfer?.files?.[0];
    if (f) handleGlbFile(f);
  });
  zone.addEventListener('click', (e) => {
    e.preventDefault();
    // Trigger file dialog in next tick so we're still in user gesture context (helps some browsers)
    setTimeout(() => input.click(), 0);
  });
  input.addEventListener('change', function () {
    const file = this.files?.[0];
    if (file) handleGlbFile(file);
    this.value = ''; // allow re-selecting same file
  });
}

export function closeBuildingEditor() {
  document.getElementById('buildingEditorModal')?.classList.remove('open');
  destroyProcPreview();
}

export function setModelMode(mode) {
  currentModelMode = mode;
  const mmProc = document.getElementById('mmProcedural');
  const mmGlb = document.getElementById('mmGlb');
  const procSection = document.getElementById('procSection');
  const glbSection = document.getElementById('glbSection');
  const layerParamPanel = document.getElementById('layerParamPanel');
  if (mmProc) mmProc.classList.toggle('active', mode === 'procedural');
  if (mmGlb) mmGlb.classList.toggle('active', mode === 'glb');
  if (procSection) procSection.style.display = mode === 'procedural' ? 'block' : 'none';
  if (glbSection) glbSection.style.display = mode === 'glb' ? 'block' : 'none';
  if (layerParamPanel) { layerParamPanel.style.display = mode === 'procedural' ? 'flex' : 'none'; layerParamPanel.style.flexDirection = 'column'; }
  if (mode === 'glb') bindGlbOnce();
  refreshProcPreview();
}

export function selectLayer(id) {
  selectedLayerId = id;
  renderLayerList();
  renderLayerParams();
}

export function addLayer(type) {
  const defs = { box: { wx: 0.8, wy: 0.5, wz: 0.8, ox: 0, oy: 0.5, oz: 0 }, cylinder: { rx: 0.12, ry: 0.5, rz: 0.12, ox: 0, oy: 0.5, oz: 0 }, cone: { rx: 0.18, ry: 0.5, rz: 0.18, ox: 0, oy: 0.5, oz: 0 }, sphere: { rx: 0.25, ry: 0.3, rz: 0.25, ox: 0, oy: 0.5, oz: 0 }, roof: { wx: 0.9, wy: 0.35, wz: 0.9, ox: 0, oy: 0.88, oz: 0 } };
  const colorEl = document.getElementById('beColor');
  const l = { id: 'l_' + Date.now(), type, label: type[0].toUpperCase() + type.slice(1), color: colorEl ? colorEl.value : '#6b9fff', roughness: 0.6, metalness: 0.05, ...defs[type] };
  procLayers.push(l);
  selectedLayerId = l.id;
  renderLayerList();
  renderLayerParams();
  refreshProcPreview();
}

export function deleteLayer(id) {
  procLayers = procLayers.filter((l) => l.id !== id);
  if (selectedLayerId === id) { selectedLayerId = null; const panel = document.getElementById('layerParams'); if (panel) panel.innerHTML = '<div class="empty-list">Select a layer</div>'; }
  renderLayerList();
  refreshProcPreview();
}

export function moveLayer(id, dir) {
  const i = procLayers.findIndex((l) => l.id === id), ni = i + dir;
  if (ni < 0 || ni >= procLayers.length) return;
  [procLayers[i], procLayers[ni]] = [procLayers[ni], procLayers[i]];
  renderLayerList();
  refreshProcPreview();
}

export function updateLayerField(id, field, value) {
  const l = procLayers.find((l) => l.id === id);
  if (!l) return;
  l[field] = isNaN(parseFloat(value)) ? value : parseFloat(value);
  refreshProcPreview();
}

export function renderLayerList() {
  const c = document.getElementById('layerList');
  if (!c) return;
  if (!procLayers.length) { c.innerHTML = '<div class="empty-list">No layers — add shapes below</div>'; return; }
  c.innerHTML = procLayers.map((l, i) => `
    <div class="layer-item ${l.id === selectedLayerId ? 'selected-layer' : ''}" data-layer-id="${l.id}">
      <span class="layer-type-badge shape-${l.type === 'cylinder' ? 'cyl' : l.type}">${l.type.toUpperCase().slice(0, 3)}</span>
      <span class="layer-name">${l.label || l.type}</span>
      ${i > 0 ? `<span class="move-up" data-id="${l.id}">↑</span>` : '<span style="width:12px"></span>'}
      ${i < procLayers.length - 1 ? `<span class="move-down" data-id="${l.id}">↓</span>` : '<span style="width:12px"></span>'}
      <span class="layer-del" data-id="${l.id}">✕</span>
    </div>`).join('');
  c.querySelectorAll('.layer-item').forEach((node) => {
    node.addEventListener('click', (e) => { if (!e.target.closest('.move-up') && !e.target.closest('.move-down') && !e.target.closest('.layer-del')) selectLayer(node.getAttribute('data-layer-id')); });
  });
  c.querySelectorAll('.move-up').forEach((n) => n.addEventListener('click', (e) => { e.stopPropagation(); moveLayer(n.getAttribute('data-id'), -1); }));
  c.querySelectorAll('.move-down').forEach((n) => n.addEventListener('click', (e) => { e.stopPropagation(); moveLayer(n.getAttribute('data-id'), 1); }));
  c.querySelectorAll('.layer-del').forEach((n) => n.addEventListener('click', (e) => { e.stopPropagation(); deleteLayer(n.getAttribute('data-id')); }));
}

export function renderLayerParams() {
  const panel = document.getElementById('layerParams');
  const layer = procLayers.find((l) => l.id === selectedLayerId);
  if (!panel) return;
  if (!layer) { panel.innerHTML = '<div class="empty-list">Select a layer to edit</div>'; return; }
  let sizeHtml = '';
  if (layer.type === 'box' || layer.type === 'roof') {
    sizeHtml = `<div class="proc-section-title">SIZE (0→1 = fraction of tile)</div><div class="param-grid">
      <div class="param-item"><div class="param-label">Width X</div><input class="param-input" type="number" step="0.05" value="${layer.wx ?? 0.8}" data-layer="${layer.id}" data-field="wx"></div>
      <div class="param-item"><div class="param-label">Height Y</div><input class="param-input" type="number" step="0.05" value="${layer.wy ?? 0.5}" data-layer="${layer.id}" data-field="wy"></div>
      <div class="param-item"><div class="param-label">Depth Z</div><input class="param-input" type="number" step="0.05" value="${layer.wz ?? 0.8}" data-layer="${layer.id}" data-field="wz"></div>
    </div>`;
  } else if (layer.type === 'cylinder' || layer.type === 'cone') {
    sizeHtml = `<div class="proc-section-title">SIZE</div><div class="param-grid">
      <div class="param-item"><div class="param-label">Radius X</div><input class="param-input" type="number" step="0.02" value="${layer.rx ?? 0.12}" data-layer="${layer.id}" data-field="rx"></div>
      <div class="param-item"><div class="param-label">Height Y</div><input class="param-input" type="number" step="0.05" value="${layer.ry ?? 0.5}" data-layer="${layer.id}" data-field="ry"></div>
      <div class="param-item"><div class="param-label">Radius Z</div><input class="param-input" type="number" step="0.02" value="${layer.rz ?? 0.12}" data-layer="${layer.id}" data-field="rz"></div>
    </div>`;
  } else if (layer.type === 'sphere') {
    sizeHtml = `<div class="proc-section-title">RADIUS</div><div class="param-grid">
      <div class="param-item"><div class="param-label">Scale X</div><input class="param-input" type="number" step="0.02" value="${layer.rx ?? 0.25}" data-layer="${layer.id}" data-field="rx"></div>
      <div class="param-item"><div class="param-label">Scale Y</div><input class="param-input" type="number" step="0.02" value="${layer.ry ?? 0.3}" data-layer="${layer.id}" data-field="ry"></div>
      <div class="param-item"><div class="param-label">Scale Z</div><input class="param-input" type="number" step="0.02" value="${layer.rz ?? 0.25}" data-layer="${layer.id}" data-field="rz"></div>
    </div>`;
  }
  panel.innerHTML = `
    <div class="proc-section-title">IDENTITY</div>
    <div class="param-item" style="margin-bottom:7px"><div class="param-label">Label</div><input class="param-input" value="${layer.label || ''}" data-layer="${layer.id}" data-field="label" style="width:100%"></div>
    ${sizeHtml}
    <div class="proc-section-title">OFFSET</div>
    <div class="param-grid">
      <div class="param-item"><div class="param-label">Offset X</div><input class="param-input" type="number" step="0.05" value="${layer.ox ?? 0}" data-layer="${layer.id}" data-field="ox"></div>
      <div class="param-item"><div class="param-label">Offset Y</div><input class="param-input" type="number" step="0.05" value="${layer.oy ?? 0.5}" data-layer="${layer.id}" data-field="oy"></div>
      <div class="param-item"><div class="param-label">Offset Z</div><input class="param-input" type="number" step="0.05" value="${layer.oz ?? 0}" data-layer="${layer.id}" data-field="oz"></div>
    </div>
    <div class="proc-section-title">MATERIAL</div>
    <div class="param-item" style="margin-bottom:7px"><div class="param-label">Color</div><input type="color" style="width:100%;height:26px;border:1px solid var(--border);background:none;cursor:pointer" value="${layer.color || '#6b9fff'}" data-layer="${layer.id}" data-field="color"></div>
    <div class="param-item" style="margin-bottom:5px"><div class="param-label">Roughness <span class="roughVal" style="color:var(--accent)">${Math.round((layer.roughness ?? 0.6) * 100)}%</span></div><input type="range" min="0" max="1" step="0.05" value="${layer.roughness ?? 0.6}" data-layer="${layer.id}" data-field="roughness"></div>
    <div class="param-item"><div class="param-label">Metalness <span class="metalVal" style="color:var(--accent)">${Math.round((layer.metalness ?? 0) * 100)}%</span></div><input type="range" min="0" max="1" step="0.05" value="${layer.metalness ?? 0}" data-layer="${layer.id}" data-field="metalness"></div>`;
  panel.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('input', () => { updateLayerField(inp.getAttribute('data-layer'), inp.getAttribute('data-field'), inp.value); });
    if (inp.getAttribute('data-field') === 'roughness') inp.addEventListener('input', () => { const v = panel.querySelector('.roughVal'); if (v) v.textContent = Math.round(inp.value * 100) + '%'; });
    if (inp.getAttribute('data-field') === 'metalness') inp.addEventListener('input', () => { const v = panel.querySelector('.metalVal'); if (v) v.textContent = Math.round(inp.value * 100) + '%'; });
  });
}

function initProcPreview() {
  const canvas = document.getElementById('procPreviewCanvas');
  destroyProcPreview();
  if (!canvas) return;
  prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  prevRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  prevRenderer.setClearColor(0x070911);
  prevRenderer.shadowMap.enabled = true;
  prevScene = new THREE.Scene();
  prevCamera = new THREE.OrthographicCamera(-4, 4, 4, -4, -50, 50);
  prevCamera.position.set(8, 8, 8);
  prevCamera.lookAt(0, 0, 0);
  prevScene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const dl = new THREE.DirectionalLight(0xffffff, 0.9);
  dl.position.set(5, 10, 5);
  dl.castShadow = true;
  prevScene.add(dl);
  prevScene.add(new THREE.DirectionalLight(0x8090ff, 0.3));
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshLambertMaterial({ color: 0x161a26 }));
  gp.rotation.x = -Math.PI / 2;
  gp.position.y = -0.01;
  prevScene.add(gp);
  prevScene.add(new THREE.GridHelper(10, 10, 0x252a3d, 0x1e2438));
  canvas.onmousedown = (e) => { prevIsDragging = true; prevLastMouse = { x: e.clientX, y: e.clientY }; };
  canvas.onmouseup = () => (prevIsDragging = false);
  canvas.onmousemove = (e) => {
    if (!prevIsDragging) return;
    prevTheta += (e.clientX - prevLastMouse.x) * 0.5;
    prevPhi = Math.max(8, Math.min(88, prevPhi - (e.clientY - prevLastMouse.y) * 0.5));
    prevLastMouse = { x: e.clientX, y: e.clientY };
    updatePreviewCam();
  };
  canvas.onwheel = (e) => { const f = e.deltaY > 0 ? 1.1 : 0.9; prevCamera.left *= f; prevCamera.right *= f; prevCamera.top *= f; prevCamera.bottom *= f; prevCamera.updateProjectionMatrix(); e.preventDefault(); };
  updatePreviewCam();
  function loop() { prevAnimId = requestAnimationFrame(loop); prevRenderer.render(prevScene, prevCamera); }
  loop();
}

function updatePreviewCam() {
  const r = 12, phi = (prevPhi * Math.PI) / 180, theta = (prevTheta * Math.PI) / 180;
  prevCamera.position.set(r * Math.sin(theta) * Math.cos(phi), r * Math.sin(phi), r * Math.cos(theta) * Math.cos(phi));
  prevCamera.lookAt(0, 0, 0);
}

export function procPreviewReset() {
  prevTheta = 40;
  prevPhi = 50;
  updatePreviewCam();
}

function destroyProcPreview() {
  if (prevAnimId) cancelAnimationFrame(prevAnimId);
  if (prevRenderer) { prevRenderer.dispose(); prevRenderer = null; }
  prevScene = null;
  prevCamera = null;
  prevGroup = null;
}

export function refreshProcPreview() {
  if (!prevScene) return;
  if (prevGroup) { if (prevGroup._pivot) prevScene.remove(prevGroup._pivot); else prevScene.remove(prevGroup); prevGroup = null; }
  const sW = parseFloat(document.getElementById('beSizeW')?.value) || 2;
  const sD = parseFloat(document.getElementById('beSizeD')?.value) || 2;
  const h = parseFloat(document.getElementById('beHeight')?.value) || 3;
  const c = document.getElementById('beColor')?.value || '#6b9fff';
  const tW = sW * 1.8, tD = sD * 1.8;
  if (currentModelMode === 'procedural') {
    prevGroup = buildProceduralGroup({ id: '__prev', procedureDef: procLayers, color: c }, tW, h, tD);
  } else {
    prevGroup = new THREE.Group();
    const ph = new THREE.Mesh(new THREE.BoxGeometry(tW * 0.8, h, tD * 0.8), new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 0.5 }));
    ph.position.y = h / 2;
    ph.name = '_glbPlaceholder';
    prevGroup.add(ph);
    if (glbDataUrl) {
      loadGlbIntoPreview(prevGroup, tW, h, tD, ph);
    }
  }
  const pivot = new THREE.Group();
  pivot.add(prevGroup);
  const box = new THREE.Box3().setFromObject(prevGroup);
  const ctr = box.getCenter(new THREE.Vector3());
  pivot.position.set(-ctr.x, -box.min.y, -ctr.z);
  prevScene.add(pivot);
  prevGroup._pivot = pivot;
  const maxDim = Math.max(tW, tD, h) * 0.72;
  prevCamera.left = -maxDim;
  prevCamera.right = maxDim;
  prevCamera.top = maxDim;
  prevCamera.bottom = -maxDim;
  prevCamera.updateProjectionMatrix();
}

function loadGlbIntoPreview(containerGroup, tW, tH, tD, placeholderMesh) {
  try {
    const b64 = glbDataUrl.split(',')[1];
    if (!b64) return;
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const scale = parseFloat(document.getElementById('glbScale')?.value) || 1;
    const offsetY = parseFloat(document.getElementById('glbOffsetY')?.value) || 0;
    const rotY = parseFloat(document.getElementById('glbRotY')?.value) || 0;
    const origWarn = console.warn;
    console.warn = (msg) => { if (typeof msg !== 'string' || !msg.includes('KHR_texture_transform')) origWarn.apply(console, arguments); };
    const baseColor = document.getElementById('beColor')?.value || document.getElementById('beColorHex')?.value;
    gltfLoader.load(url, (gltf) => {
      console.warn = origWarn;
      if (!containerGroup._pivot || !prevScene.children.includes(containerGroup._pivot)) return;
      const model = gltf.scene;
      applyNeutralMaterialTint(model, baseColor);
      const box = new THREE.Box3().setFromObject(model);
      const sz = box.getSize(new THREE.Vector3());
      const s = (Math.min(tW, tD) * 0.85 / Math.max(sz.x, sz.z)) * scale;
      model.scale.setScalar(s);
      model.position.y = offsetY;
      model.rotation.y = (rotY * Math.PI) / 180;
      model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      containerGroup.remove(placeholderMesh);
      containerGroup.add(model);
      URL.revokeObjectURL(url);
    }, undefined, (err) => {
      console.warn = origWarn;
      console.error('Preview GLB load error', err);
    });
  } catch (e) { console.warn('Preview GLB error', e); }
}

export function handleGlbFile(file) {
  if (!file || file.size > 5 * 1024 * 1024) { alert('File too large (max 5MB)'); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    glbDataUrl = e.target.result;
    const fn = document.getElementById('glbFileName');
    const controls = document.getElementById('glbControls');
    if (fn) fn.textContent = file.name;
    if (controls) { controls.style.display = 'flex'; controls.style.flexDirection = 'column'; }
    notify('GLB loaded: ' + file.name);
    refreshProcPreview();
  };
  reader.readAsDataURL(file);
}

export function saveBuildingType() {
  const name = document.getElementById('beName')?.value?.trim();
  if (!name) { alert('Name required'); return; }
  const bt = {
    id: editingBtId || name.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now(),
    name,
    emoji: document.getElementById('beEmoji')?.value,
    sizeW: parseInt(document.getElementById('beSizeW')?.value, 10),
    sizeD: parseInt(document.getElementById('beSizeD')?.value, 10),
    height: parseFloat(document.getElementById('beHeight')?.value),
    color: document.getElementById('beColor')?.value,
    modelMode: currentModelMode,
    procedureDef: JSON.parse(JSON.stringify(procLayers)),
    glbDataUrl: currentModelMode === 'glb' ? glbDataUrl : null,
    glbFileName: currentModelMode === 'glb' ? document.getElementById('glbFileName')?.textContent : null,
    glbScale: parseFloat(document.getElementById('glbScale')?.value) || 1,
    glbOffsetY: parseFloat(document.getElementById('glbOffsetY')?.value) || 0,
    glbRotY: parseFloat(document.getElementById('glbRotY')?.value) || 0,
  };
  if (editingBtId) {
    const idx = state.buildingTypes.findIndex((b) => b.id === editingBtId);
    if (idx >= 0) state.buildingTypes[idx] = bt;
    Object.values(state.mapState.placed).filter((p) => p.typeId === editingBtId).forEach((p) => {
      if (state.placedMeshes[p.id]) { state.scene.remove(state.placedMeshes[p.id].group); delete state.placedMeshes[p.id]; }
      const el = document.getElementById(`debug_${p.id}`);
      if (el) el.remove();
      createBuildingMesh(p);
    });
    notify('Updated: ' + name);
  } else { state.buildingTypes.push(bt); notify('Added: ' + name); }
  closeBuildingEditor();
  updateUI();
}
