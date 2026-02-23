import * as THREE from 'three';
import { state } from './state.js';

let cursorCol = 0, cursorRow = 0;
let cursorGroup = null;
let cursorPhase = 0;
let lastCursorT = 0;

export function buildCursorMesh() {
  if (cursorGroup) {
    state.scene.remove(cursorGroup);
    cursorGroup = null;
  }
  cursorGroup = new THREE.Group();
  const S = state.TILE_SIZE * 0.5;
  const ARM = S * 0.38;
  const GAP = S * 0.08;
  const Y = 0.06;
  const corners = [
    { x: -S + GAP, z: -S + GAP, dx: 1, dz: 1 },
    { x: S - GAP, z: -S + GAP, dx: -1, dz: 1 },
    { x: -S + GAP, z: S - GAP, dx: 1, dz: -1 },
    { x: S - GAP, z: S - GAP, dx: -1, dz: -1 },
  ];
  const mat = () => new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  for (const c of corners) {
    const gh = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(c.x, Y, c.z),
      new THREE.Vector3(c.x + c.dx * ARM, Y, c.z),
    ]);
    cursorGroup.add(new THREE.Line(gh, mat()));
    const gv = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(c.x, Y, c.z),
      new THREE.Vector3(c.x, Y, c.z + c.dz * ARM),
    ]);
    cursorGroup.add(new THREE.Line(gv, mat()));
  }
  const fillGeo = new THREE.PlaneGeometry(state.TILE_SIZE - 0.12, state.TILE_SIZE - 0.12);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.04, depthWrite: false });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.03;
  cursorGroup.add(fill);
  state.scene.add(cursorGroup);
  setCursorWorldPos();
}

function setCursorWorldPos() {
  if (!cursorGroup) return;
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  cursorGroup.position.set(
    -W / 2 + cursorCol * state.TILE_SIZE + state.TILE_SIZE / 2,
    0,
    -D / 2 + cursorRow * state.TILE_SIZE + state.TILE_SIZE / 2
  );
}

export function moveCursor(dc, dr) {
  const nc = Math.max(0, Math.min(state.GRID_COLS - 1, cursorCol + dc));
  const nr = Math.max(0, Math.min(state.GRID_ROWS - 1, cursorRow + dr));
  cursorCol = nc;
  cursorRow = nr;
  setCursorWorldPos();
  updateCursorHUD();
  cursorPhase = 0;
}

export function setCursorTo(col, row) {
  cursorCol = Math.max(0, Math.min(state.GRID_COLS - 1, col));
  cursorRow = Math.max(0, Math.min(state.GRID_ROWS - 1, row));
  setCursorWorldPos();
  updateCursorHUD();
}

export function updateCursorHUD() {
  const hudCoord = document.getElementById('hudCoord');
  const hudTile = document.getElementById('hudTile');
  const hudDetail = document.getElementById('hudDetail');
  if (hudCoord) hudCoord.textContent = `( ${cursorCol}, ${cursorRow} )`;
  const id = state.mapState.grid[`${cursorCol},${cursorRow}`];
  if (id && state.mapState.placed[id]) {
    const p = state.mapState.placed[id];
    if (hudTile) hudTile.textContent = p.emoji + ' ' + p.name;
    if (hudDetail) {
      hudDetail.style.display = 'block';
      hudDetail.textContent = `ID    : ${p.id}\nOrigin: [${p.col}, ${p.row}]\nSize  : ${p.sizeW} × ${p.sizeD} tiles\nHeight: ${p.height} u`;
    }
  } else {
    if (hudTile) hudTile.textContent = 'EMPTY';
    if (hudDetail) hudDetail.style.display = 'none';
  }
}

export function animateCursor(nowMs) {
  if (!cursorGroup) return;
  const dt = (nowMs - lastCursorT) / 1000;
  lastCursorT = nowMs;
  cursorPhase = (cursorPhase + dt) % 1.2;
  const cycle = cursorPhase % 0.93;
  const visible = cycle < 0.75;
  const alpha = visible ? 1 : 0;
  const fillAlpha = visible ? 0.05 : 0;
  cursorGroup.children.forEach((c) => {
    if (c.isLine && c.material) c.material.opacity = alpha;
    if (c.isMesh && c.material) c.material.opacity = fillAlpha;
  });
  const dot = document.getElementById('cursorBlink');
  if (dot) dot.style.opacity = visible ? 1 : 0;
}

export function triggerCursorAction() {
  const col = cursorCol, row = cursorRow;
  if (state.currentMode === 'place') {
    import('./building.js').then((m) => m.placeBuilding(col, row));
  } else if (state.currentMode === 'erase') {
    import('./building.js').then((m) => m.eraseAt(col, row));
  } else if (state.currentMode === 'select') {
    const id = state.mapState.grid[`${col},${row}`];
    import('./building.js').then((m) => m.selectBuilding(id || null));
  }
}
