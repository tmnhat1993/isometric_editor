import { state } from './state.js';
import { resize, buildGrid } from './scene.js';
import { deleteBuilding, clearPreview, selectBuilding } from './building.js';

export function setMode(mode) {
  state.currentMode = mode;
  clearPreview();
  if (mode !== 'select') selectBuilding(null);
  ['place', 'erase', 'select'].forEach((m) => {
    const btn = document.getElementById('btn' + m[0].toUpperCase() + m.slice(1));
    if (btn) btn.classList.toggle('active', m === mode);
  });
  const ind = document.getElementById('modeIndicator');
  if (ind) {
    ind.className = `mode-indicator ${mode}`;
    ind.textContent = `MODE: ${mode.toUpperCase()}`;
  }
}

export function toggleDebug() {
  state.debugMode = !state.debugMode;
  const btn = document.getElementById('btnToggleDebug');
  if (btn) btn.textContent = `DEBUG: ${state.debugMode ? 'ON' : 'OFF'}`;
  Object.keys(state.mapState.placed).forEach((id) => {
    const el = document.getElementById(`debug_${id}`);
    if (el) el.style.display = state.debugMode ? 'block' : 'none';
  });
}

export function applyGridConfig() {
  const cols = parseInt(document.getElementById('cfgCols')?.value, 10) || 12;
  const rows = parseInt(document.getElementById('cfgRows')?.value, 10) || 12;
  const tile = parseFloat(document.getElementById('cfgTileSize')?.value) || 2;
  if (Object.keys(state.mapState.placed).length && !confirm('Changing grid clears buildings. Continue?')) return;
  Object.keys(state.mapState.placed).forEach((id) => deleteBuilding(id));
  state.GRID_COLS = cols;
  state.GRID_ROWS = rows;
  state.TILE_SIZE = tile;
  buildGrid();
  resize();
  updateUI();
}

export function updateUI() {
  renderBuildingPalette();
  renderPlacedList();
  updateStats();
}

export function renderBuildingPalette() {
  const el = document.getElementById('buildingList');
  if (!el) return;
  el.innerHTML = state.buildingTypes.map((bt) => `
    <div class="building-item ${state.selectedBuildingType === bt.id ? 'selected' : ''}" data-building-id="${bt.id}">
      <div class="building-preview">${bt.emoji}</div>
      <div class="building-info">
        <div class="building-name">${bt.name}</div>
        <div class="building-size">${bt.sizeW}×${bt.sizeD} · h${bt.height}</div>
        <div class="building-model-tag ${bt.modelMode === 'glb' ? 'tag-glb' : 'tag-procedural'}">${bt.modelMode === 'glb' ? 'GLB' : 'PROC ' + (bt.procedureDef?.length || 0) + 'L'}</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">
        <div class="building-color" style="background:${bt.color}"></div>
        <div style="font-size:10px;color:var(--text-dim);cursor:pointer" title="Edit model" data-edit-id="${bt.id}">✎</div>
      </div>
    </div>`).join('');
  el.querySelectorAll('.building-item').forEach((node) => {
    node.addEventListener('click', (e) => {
      const id = node.getAttribute('data-building-id');
      if (e.target.closest('[data-edit-id]')) {
        e.stopPropagation();
        window.openBuildingEditor(id);
      } else if (id) {
        window.selectBuildingType(id);
      }
    });
  });
}

export function renderPlacedList() {
  const el = document.getElementById('placedList');
  if (!el) return;
  const items = Object.values(state.mapState.placed);
  if (!items.length) {
    el.innerHTML = '<div class="empty-list">No buildings placed</div>';
    return;
  }
  el.innerHTML = items.map((p) => `
    <div class="placed-item ${state.selectedPlacedId === p.id ? 'selected' : ''}" data-placed-id="${p.id}">
      <span>${p.emoji}</span><span style="flex:1">${p.name}</span>
      <span style="color:var(--text-dim)">[${p.col},${p.row}]</span>
      <span class="placed-item-del" data-delete-id="${p.id}">✕</span>
    </div>`).join('');
  el.querySelectorAll('.placed-item').forEach((node) => {
    node.addEventListener('click', (e) => {
      if (e.target.closest('.placed-item-del')) {
        e.stopPropagation();
        window.deleteBuilding(e.target.getAttribute('data-delete-id'));
      } else {
        window.selectBuilding(node.getAttribute('data-placed-id'));
        setMode('select');
      }
    });
  });
}

export function updateStats() {
  const statCount = document.getElementById('statCount');
  const statOcc = document.getElementById('statOcc');
  if (statCount) statCount.textContent = Object.keys(state.mapState.placed).length;
  if (statOcc) statOcc.textContent = Math.round(Object.keys(state.mapState.grid).length / (state.GRID_COLS * state.GRID_ROWS) * 100) + '%';
}

export function notify(msg, dur = 2200) {
  const n = document.getElementById('notif');
  if (!n) return;
  n.textContent = msg;
  n.classList.add('show');
  setTimeout(() => n.classList.remove('show'), dur);
}
