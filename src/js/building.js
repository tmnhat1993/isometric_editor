import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { state } from './state.js';
import { buildProceduralGroup } from './procedural.js';

// Khi GLB load từ blob URL, texture ngoài (Textures/colormap.png...) resolve sai → dùng fallback 1x1.
// Fallback hiện là 1x1 trắng: material trong GLB có baseColorFactor (thường mặc định đỏ/magenta trong
// nhiều DCC tool). Nếu texture thật không load được, baseColorFactor lộ ra → model trông đỏ. Texture
// trắng giúp kết quả = baseColor (nếu baseColor đỏ thì vẫn đỏ). Cách đúng: export GLB với "Embed textures".
const FALLBACK_TEXTURE_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const gltfLoadingManager = new THREE.LoadingManager();
gltfLoadingManager.setURLModifier((url) => {
  if (!url.startsWith('blob:')) return url;
  if (url.includes('/Textures/') || url.includes('/textures/')) return FALLBACK_TEXTURE_DATA_URL;
  return url;
});
const gltfLoader = new GLTFLoader(gltfLoadingManager);

/** @param {THREE.Object3D} scene
 *  @param {string|number} [colorHex] - Base color cho material (vd. '#6b9fff' hoặc 0x6b9fff). Mặc định 0x888888. */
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

function notify(msg, dur = 4000) {
  const n = document.getElementById('notif');
  if (!n) return;
  n.textContent = msg;
  n.classList.add('show');
  setTimeout(() => n.classList.remove('show'), dur);
}

export function createBuildingMesh(placed) {
  const bt = state.buildingTypes.find(b => b.id === placed.typeId);
  if (!bt) return;
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  const tW = placed.sizeW * state.TILE_SIZE, tD = placed.sizeD * state.TILE_SIZE, tH = placed.height;
  let group;
  if (bt.modelMode === 'glb' && bt.glbDataUrl) {
    group = new THREE.Group();
    loadGlbIntoGroup(bt, group, tW, tH, tD);
  } else {
    group = buildProceduralGroup(bt, tW, tH, tD);
  }
  group.position.set(-W / 2 + placed.col * state.TILE_SIZE + tW / 2, 0, -D / 2 + placed.row * state.TILE_SIZE + tD / 2);
  group.userData = { id: placed.id };
  state.scene.add(group);
  state.placedMeshes[placed.id] = { group };
  if (state.debugMode) createDebugLabel(placed);
}

function loadGlbIntoGroup(bt, group, tW, tH, tD) {
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(tW * 0.8, tH, tD * 0.8),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(bt.color), roughness: 0.5, transparent: true, opacity: 0.5 })
  );
  ph.position.y = tH / 2;
  group.add(ph);
  try {
    const b64 = bt.glbDataUrl.split(',')[1];
    if (!b64) throw new Error('Invalid glbDataUrl');
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const origWarn = console.warn;
    console.warn = (msg) => { if (typeof msg !== 'string' || !msg.includes('KHR_texture_transform')) origWarn.apply(console, arguments); };
    gltfLoader.load(url, (gltf) => {
      console.warn = origWarn;
      group.remove(ph);
      const model = gltf.scene;
      applyNeutralMaterialTint(model, bt.color);
      const box = new THREE.Box3().setFromObject(model);
      const sz = box.getSize(new THREE.Vector3());
      const scale = (Math.min(tW, tD) * 0.85 / Math.max(sz.x, sz.z)) * (bt.glbScale || 1);
      model.scale.setScalar(scale);
      model.position.y = bt.glbOffsetY || 0;
      model.rotation.y = ((bt.glbRotY || 0) * Math.PI) / 180;
      model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      group.add(model);
      URL.revokeObjectURL(url);
    }, undefined, (err) => {
      console.warn = origWarn;
      console.error('GLB load error', err);
      notify('Failed to load GLB: ' + (err.message || 'unknown error'), 4000);
    });
  } catch (e) {
    console.warn('GLB error', e);
    notify('GLB error: ' + (e.message || 'invalid data'), 4000);
  }
}

export function canFitBuilding(col, row, sW, sD, exId) {
  if (col < 0 || row < 0 || col + sW > state.GRID_COLS || row + sD > state.GRID_ROWS) return false;
  for (let c = col; c < col + sW; c++) {
    for (let r = row; r < row + sD; r++) {
      const k = `${c},${r}`;
      if (state.mapState.grid[k] && state.mapState.grid[k] !== exId) return false;
    }
  }
  return true;
}

export function placeBuilding(col, row) {
  const bt = state.buildingTypes.find(b => b.id === state.selectedBuildingType);
  if (!bt || !canFitBuilding(col, row, bt.sizeW, bt.sizeD, null)) return;
  const id = `bld_${state.idCounter++}`;
  for (let c = col; c < col + bt.sizeW; c++) {
    for (let r = row; r < row + bt.sizeD; r++) {
      state.mapState.grid[`${c},${r}`] = id;
      const t = state.gridTileMeshes[`${c},${r}`];
      if (t) t.material.color.set(0x1a2030);
    }
  }
  const placed = { id, typeId: bt.id, col, row, sizeW: bt.sizeW, sizeD: bt.sizeD, height: bt.height, name: bt.name, emoji: bt.emoji, color: bt.color };
  state.mapState.placed[id] = placed;
  createBuildingMesh(placed);
  import('./ui.js').then((m) => m.updateUI());
}

export function updatePreview(col, row) {
  clearPreview();
  if (state.currentMode !== 'place' || !state.selectedBuildingType) return;
  const bt = state.buildingTypes.find(b => b.id === state.selectedBuildingType);
  if (!bt) return;
  state.previewGroup = new THREE.Group();
  const ok = canFitBuilding(col, row, bt.sizeW, bt.sizeD, null);
  const col3 = ok ? 0x4fffb0 : 0xff4444;
  const tW = bt.sizeW * state.TILE_SIZE, tD = bt.sizeD * state.TILE_SIZE;
  const ghost = buildProceduralGroup(bt, tW, bt.height, tD);
  ghost.traverse((c) => {
    if (c.isMesh && c.material) {
      c.material = c.material.clone();
      c.material.transparent = true;
      c.material.opacity = 0.35;
    }
  });
  state.previewGroup.add(ghost);
  const fp = new THREE.Mesh(
    new THREE.BoxGeometry(tW - 0.06, 0.03, tD - 0.06),
    new THREE.MeshBasicMaterial({ color: col3, transparent: true, opacity: 0.18 })
  );
  state.previewGroup.add(fp);
  const out = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(tW - 0.04, 0.02, tD - 0.04)),
    new THREE.LineBasicMaterial({ color: col3, transparent: true, opacity: 0.7 })
  );
  state.previewGroup.add(out);
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  state.previewGroup.position.set(-W / 2 + col * state.TILE_SIZE + tW / 2, 0.02, -D / 2 + row * state.TILE_SIZE + tD / 2);
  state.scene.add(state.previewGroup);
}

export function clearPreview() {
  if (state.previewGroup) {
    state.scene.remove(state.previewGroup);
    state.previewGroup = null;
  }
}

export function eraseAt(col, row) {
  const id = state.mapState.grid[`${col},${row}`];
  if (id) deleteBuilding(id);
}

export function deleteBuilding(id) {
  const p = state.mapState.placed[id];
  if (!p) return;
  for (let c = p.col; c < p.col + p.sizeW; c++) {
    for (let r = p.row; r < p.row + p.sizeD; r++) {
      delete state.mapState.grid[`${c},${r}`];
      const t = state.gridTileMeshes[`${c},${r}`];
      if (t) t.material.color.set(0x161a26);
    }
  }
  if (state.placedMeshes[id]) {
    state.scene.remove(state.placedMeshes[id].group);
    delete state.placedMeshes[id];
  }
  const el = document.getElementById(`debug_${id}`);
  if (el) el.remove();
  delete state.mapState.placed[id];
  if (state.selectedPlacedId === id) {
    state.selectedPlacedId = null;
    const si = document.getElementById('selectedInfo');
    if (si) si.style.display = 'none';
  }
  import('./ui.js').then((m) => m.updateUI());
}

export function deleteSelected() {
  if (state.selectedPlacedId) deleteBuilding(state.selectedPlacedId);
}

export function clearAll() {
  if (!Object.keys(state.mapState.placed).length) return;
  if (!confirm('Clear all buildings?')) return;
  Object.keys(state.mapState.placed).forEach((id) => deleteBuilding(id));
  import('./ui.js').then((m) => m.updateUI());
}

export function selectBuilding(id) {
  if (state.selectedPlacedId && state.placedMeshes[state.selectedPlacedId]) setHighlight(state.selectedPlacedId, false);
  state.selectedPlacedId = id;
  if (id) {
    setHighlight(id, true);
    const p = state.mapState.placed[id];
    const bt = state.buildingTypes.find(b => b.id === p.typeId);
    const selectedInfo = document.getElementById('selectedInfo');
    const selectedDetail = document.getElementById('selectedDetail');
    if (selectedInfo) selectedInfo.style.display = 'block';
    if (selectedDetail) selectedDetail.innerHTML = `<b style="color:var(--text)">${p.emoji} ${p.name}</b><br>ID: <span style="color:var(--accent)">${p.id}</span><br>Position: col <b>${p.col}</b>, row <b>${p.row}</b><br>Footprint: ${p.sizeW}×${p.sizeD} tiles<br>Height: ${p.height} units<br>Model: <span style="color:${bt?.modelMode === 'glb' ? 'var(--accent)' : 'var(--accent4)'}">${bt?.modelMode === 'glb' ? 'GLB File' : 'Procedural (' + (bt?.procedureDef?.length || 0) + ' layers)'}</span>`;
  } else {
    const selectedInfo = document.getElementById('selectedInfo');
    if (selectedInfo) selectedInfo.style.display = 'none';
  }
  import('./ui.js').then((m) => m.updateUI());
}

function setHighlight(id, on) {
  if (!state.placedMeshes[id]) return;
  state.placedMeshes[id].group.traverse((c) => {
    if (c.isMesh && c.material && c.material.emissive) c.material.emissive.set(on ? 0x1a2a18 : 0x000000);
  });
}

export function createDebugLabel(placed) {
  const el = document.createElement('div');
  el.className = 'debug-badge';
  el.id = `debug_${placed.id}`;
  const bt = state.buildingTypes.find(b => b.id === placed.typeId);
  const tag = bt?.modelMode === 'glb' ? '[GLB]' : '[PROC]';
  el.innerHTML = `${placed.emoji} ${tag} [${placed.col},${placed.row}]<br>${placed.name} ${placed.sizeW}×${placed.sizeD} h:${placed.height}`;
  document.getElementById('canvasWrap').appendChild(el);
  updateDebugLabelPos(placed.id);
}

export function updateDebugLabelPos(id) {
  const p = state.mapState.placed[id];
  if (!p) return;
  const el = document.getElementById(`debug_${id}`);
  if (!el) return;
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  const wp = new THREE.Vector3(-W / 2 + p.col * state.TILE_SIZE + (p.sizeW * state.TILE_SIZE) / 2, p.height + 0.4, -D / 2 + p.row * state.TILE_SIZE + (p.sizeD * state.TILE_SIZE) / 2);
  const rect = document.getElementById('three-canvas').getBoundingClientRect();
  wp.project(state.camera);
  el.style.left = (wp.x * 0.5 + 0.5) * rect.width + 'px';
  el.style.top = (-wp.y * 0.5 + 0.5) * rect.height + 'px';
  el.style.display = state.debugMode ? 'block' : 'none';
}

export function updateAllDebugLabels() {
  Object.keys(state.mapState.placed).forEach((id) => updateDebugLabelPos(id));
}
