import { state } from './state.js';
import { getGround, worldToCell, resize } from './scene.js';
import { moveCursor, setCursorTo, updateCursorHUD, triggerCursorAction } from './cursor.js';
import { setMode } from './ui.js';
import { placeBuilding, updatePreview, eraseAt, selectBuilding } from './building.js';

let isPanning = false;
let panStart = { x: 0, y: 0 };
let spaceHeld = false;
let spacePanUsed = false; // true khi vào pan bằng Space + chuột (để keyup Space không trigger action)

export function setupEvents() {
  const canvas = document.getElementById('three-canvas');
  if (!canvas) return;

  canvas.addEventListener('mousemove', (e) => {
    if (isPanning) {
      state.camera.position.x -= (e.clientX - panStart.x) * 0.044;
      state.camera.position.z -= (e.clientY - panStart.y) * 0.044;
      panStart = { x: e.clientX, y: e.clientY };
      return;
    }
    const wp = getGround(e);
    if (!wp) return;
    const { col, row } = worldToCell(wp.x, wp.z);
    if (col >= 0 && col < state.GRID_COLS && row >= 0 && row < state.GRID_ROWS) {
      setCursorTo(col, row);
      if (state.currentMode === 'place') updatePreview(col, row);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && spaceHeld) {
      isPanning = true;
      spacePanUsed = true;
      panStart = { x: e.clientX, y: e.clientY };
      updatePanCursor();
      e.preventDefault();
      return;
    }
    if (e.button === 1 || e.button === 2) {
      isPanning = true;
      panStart = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      return;
    }
    const wp = getGround(e);
    if (!wp) return;
    const { col, row } = worldToCell(wp.x, wp.z);
    if (col < 0 || col >= state.GRID_COLS || row < 0 || row >= state.GRID_ROWS) return;
    setCursorTo(col, row);
    triggerCursorAction();
  });

  canvas.addEventListener('mouseup', () => {
    isPanning = false;
    updatePanCursor();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function updatePanCursor() {
    if (!canvas) return;
    if (isPanning) canvas.style.cursor = 'grabbing';
    else if (spaceHeld) canvas.style.cursor = 'grab';
    else canvas.style.cursor = '';
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      const f = e.deltaY > 0 ? 1.12 : 0.88;
      state.camera.left *= f;
      state.camera.right *= f;
      state.camera.top *= f;
      state.camera.bottom *= f;
      state.camera.updateProjectionMatrix();
      e.preventDefault();
    },
    { passive: false }
  );

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === ' ') {
      spaceHeld = true;
      updatePanCursor();
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      moveCursor(0, -1);
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      moveCursor(0, 1);
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      moveCursor(-1, 0);
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      moveCursor(1, 0);
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter') {
      triggerCursorAction();
      e.preventDefault();
      return;
    }
    if (e.key === 'p' || e.key === 'P') setMode('place');
    if (e.key === 'e' || e.key === 'E') setMode('erase');
    if (e.key === 'x' || e.key === 'X') setMode('select');
    if (e.key === 'd' || e.key === 'D') import('./ui.js').then((m) => m.toggleDebug());
    if (e.key === 'Delete') import('./building.js').then((m) => m.deleteSelected());
  });

  window.addEventListener('keyup', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === ' ') {
      if (!spacePanUsed) triggerCursorAction();
      spaceHeld = false;
      spacePanUsed = false;
      isPanning = false;
      updatePanCursor();
      e.preventDefault();
    }
  });
}
