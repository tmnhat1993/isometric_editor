import * as THREE from 'three';
import { state } from './state.js';
import { buildCursorMesh, animateCursor } from './cursor.js';
import { updateAllDebugLabels } from './building.js';
import { setupEvents } from './events.js';

export function initThree() {
  const canvas = document.getElementById('three-canvas');
  const wrap = document.getElementById('canvasWrap');
  state.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  state.renderer.setPixelRatio(window.devicePixelRatio);
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  state.renderer.setClearColor(0x0a0c10);
  state.scene = new THREE.Scene();
  const aspect = wrap.clientWidth / wrap.clientHeight, fs = 30;
  state.camera = new THREE.OrthographicCamera(fs * aspect / -2, fs * aspect / 2, fs / 2, fs / -2, -200, 200);
  state.camera.position.set(20, 20, 20);
  state.camera.lookAt(0, 0, 0);
  state.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dl = new THREE.DirectionalLight(0xffffff, 0.88);
  dl.position.set(15, 25, 12);
  dl.castShadow = true;
  dl.shadow.mapSize.set(2048, 2048);
  state.scene.add(dl);
  const dl2b = new THREE.DirectionalLight(0x8090ff, 0.2);
  dl2b.position.set(-10, 8, -10);
  state.scene.add(dl2b);
  state.raycaster = new THREE.Raycaster();
  buildGrid();
  setupEvents();
  resize();
  animate(0);
}

export function buildGrid() {
  if (state.gridHelper) state.scene.remove(state.gridHelper);
  Object.values(state.gridTileMeshes).forEach(m => state.scene.remove(m));
  state.gridTileMeshes = {};
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  for (let c = 0; c < state.GRID_COLS; c++) {
    for (let r = 0; r < state.GRID_ROWS; r++) {
      const geo = new THREE.PlaneGeometry(state.TILE_SIZE - 0.06, state.TILE_SIZE - 0.06);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x161a26 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(-W / 2 + c * state.TILE_SIZE + state.TILE_SIZE / 2, 0, -D / 2 + r * state.TILE_SIZE + state.TILE_SIZE / 2);
      m.receiveShadow = true;
      m.userData = { type: 'tile', col: c, row: r };
      state.scene.add(m);
      state.gridTileMeshes[`${c},${r}`] = m;
    }
  }
  state.gridHelper = new THREE.GridHelper(W, state.GRID_COLS, 0x252a3d, 0x1e2438);
  state.gridHelper.position.y = 0.01;
  state.scene.add(state.gridHelper);
  buildCursorMesh();
}

export function resize() {
  const wrap = document.getElementById('canvasWrap');
  const w = wrap.clientWidth, h = wrap.clientHeight;
  state.renderer.setSize(w, h);
  const aspect = w / h, fs = state.camera.top - state.camera.bottom;
  state.camera.left = (fs * aspect) / -2;
  state.camera.right = (fs * aspect) / 2;
  state.camera.updateProjectionMatrix();
}

export function getGround(e) {
  const canvas = document.getElementById('three-canvas');
  const rect = canvas.getBoundingClientRect();
  const mouse = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  state.raycaster.setFromCamera(mouse, state.camera);
  const tgt = new THREE.Vector3();
  state.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tgt);
  return tgt;
}

export function worldToCell(wx, wz) {
  const W = state.GRID_COLS * state.TILE_SIZE, D = state.GRID_ROWS * state.TILE_SIZE;
  return { col: Math.floor((wx + W / 2) / state.TILE_SIZE), row: Math.floor((wz + D / 2) / state.TILE_SIZE) };
}

export function animate(nowMs = 0) {
  requestAnimationFrame(animate);
  animateCursor(nowMs || 0);
  state.renderer.render(state.scene, state.camera);
  updateAllDebugLabels();
}
