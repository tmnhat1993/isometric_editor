import { state } from './state.js';
import { updateUI } from './ui.js';
import { deleteBuilding, createBuildingMesh } from './building.js';

export function buildMapExportJSON() {
  return {
    version: '2.0.0',
    meta: { created: new Date().toISOString(), tool: 'ISO Map Editor v2', gridCols: state.GRID_COLS, gridRows: state.GRID_ROWS },
    config: { cols: state.GRID_COLS, rows: state.GRID_ROWS, tileSize: state.TILE_SIZE },
    buildingTypes: state.buildingTypes,
    buildings: Object.values(state.mapState.placed),
  };
}

export function openExportMapModal() {
  let m = document.getElementById('exportMapModal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'exportMapModal';
    m.className = 'modal-overlay';
    m.innerHTML = `
      <div class="modal" style="width:620px">
        <div class="modal-header">
          <div class="modal-title">⬇ EXPORT MAP JSON</div>
          <button class="btn close-export-btn">✕</button>
        </div>
        <div class="modal-body">
          <div style="font-size:9px;color:var(--text-dim);margin-bottom:10px;line-height:1.8">
            This JSON contains your complete map — building types, procedural definitions, placed objects, and grid config.
            Use <code style="color:var(--accent)">iso-map-renderer.js</code> to load it into any Three.js project.
          </div>
          <textarea class="json-out" id="exportMapOut" readonly style="height:340px"></textarea>
        </div>
        <div class="modal-footer">
          <button class="btn success copy-export-btn">COPY</button>
          <button class="btn success download-export-btn">DOWNLOAD .json</button>
          <button class="btn close-export-btn">CLOSE</button>
        </div>
      </div>`;
    m.querySelector('.close-export-btn').addEventListener('click', () => m.classList.remove('open'));
    m.querySelectorAll('.close-export-btn').forEach((b) => b.addEventListener('click', () => m.classList.remove('open')));
    m.querySelector('.copy-export-btn').addEventListener('click', () => {
      navigator.clipboard.writeText(document.getElementById('exportMapOut').value).then(() => import('./ui.js').then((u) => u.notify('Copied!')));
    });
    m.querySelector('.download-export-btn').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([document.getElementById('exportMapOut').value], { type: 'application/json' }));
      a.download = 'isomap-' + Date.now() + '.json';
      a.click();
      import('./ui.js').then((u) => u.notify('Downloaded!'));
    });
    document.body.appendChild(m);
  }
  document.getElementById('exportMapOut').value = JSON.stringify(buildMapExportJSON(), null, 2);
  m.classList.add('open');
}

export function openModal() {
  document.getElementById('modalOverlay')?.classList.add('open');
  switchTab('json');
}

export function closeModal() {
  document.getElementById('modalOverlay')?.classList.remove('open');
}

export function switchTab(tab) {
  state.currentExportTab = tab;
  const tabJson = document.getElementById('tabJson');
  const tabRenderer = document.getElementById('tabRenderer');
  const jsonOutput = document.getElementById('jsonOutput');
  if (tabJson) tabJson.classList.toggle('active', tab === 'json');
  if (tabRenderer) tabRenderer.classList.toggle('active', tab === 'renderer');
  if (jsonOutput) jsonOutput.value = tab === 'json' ? JSON.stringify(buildMapExportJSON(), null, 2) : buildRendererJS();
}

function buildRendererJS() {
  return `/** ISOMapRenderer v2 — generated */\nconst MAP_DATA = ${JSON.stringify(buildMapExportJSON(), null, 2)};\n/* ... rest of renderer class ... */`;
}

export function copyOutput() {
  const el = document.getElementById('jsonOutput');
  if (el) navigator.clipboard.writeText(el.value).then(() => import('./ui.js').then((u) => u.notify('Copied to clipboard!')));
}

export function downloadOutput() {
  const el = document.getElementById('jsonOutput');
  if (!el) return;
  const content = el.value;
  const fname = state.currentExportTab === 'json' ? 'map-data.json' : 'iso-map-renderer.js';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
  a.download = fname;
  a.click();
}

export function openImport() {
  document.getElementById('importModal')?.classList.add('open');
}

export function closeImport() {
  document.getElementById('importModal')?.classList.remove('open');
}

export function doImport() {
  try {
    const input = document.getElementById('importInput');
    if (!input) return;
    const data = JSON.parse(input.value);
    if (!data.config || !data.buildings) throw new Error('Invalid format');
    Object.keys(state.mapState.placed).forEach((id) => deleteBuilding(id));
    state.GRID_COLS = data.config.cols;
    state.GRID_ROWS = data.config.rows;
    state.TILE_SIZE = data.config.tileSize;
    const cfgCols = document.getElementById('cfgCols');
    const cfgRows = document.getElementById('cfgRows');
    const cfgTileSize = document.getElementById('cfgTileSize');
    if (cfgCols) cfgCols.value = state.GRID_COLS;
    if (cfgRows) cfgRows.value = state.GRID_ROWS;
    if (cfgTileSize) cfgTileSize.value = state.TILE_SIZE;
    if (data.buildingTypes) state.buildingTypes = data.buildingTypes;
    import('./scene.js').then((s) => s.buildGrid());
    import('./scene.js').then((s) => s.resize());
    for (const b of data.buildings) {
      for (let c = b.col; c < b.col + b.sizeW; c++) {
        for (let r = b.row; r < b.row + b.sizeD; r++) {
          state.mapState.grid[`${c},${r}`] = b.id;
          const t = state.gridTileMeshes[`${c},${r}`];
          if (t) t.material.color.set(0x1a2030);
        }
      }
      state.mapState.placed[b.id] = b;
      createBuildingMesh(b);
    }
    updateUI();
    closeImport();
    import('./ui.js').then((u) => u.notify(`Imported ${data.buildings.length} buildings`));
  } catch (err) {
    alert('Import failed: ' + err.message);
  }
}
