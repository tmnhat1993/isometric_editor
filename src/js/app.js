import { initThree, buildGrid } from './scene.js';
import { buildCursorMesh, updateCursorHUD } from './cursor.js';
import { updateUI, setMode, toggleDebug, applyGridConfig, notify } from './ui.js';
import { clearAll, selectBuilding, deleteBuilding } from './building.js';
import { openExportMapModal, openModal, openImport, closeImport, doImport } from './export-import.js';
import {
  openBuildingEditor,
  closeBuildingEditor,
  setModelMode,
  addLayer,
  selectLayer,
  moveLayer,
  deleteLayer,
  updateLayerField,
  procPreviewReset,
  saveBuildingType,
  refreshProcPreview,
} from './building-editor-modal.js';
import { switchTab, copyOutput, downloadOutput, closeModal } from './export-import.js';
import { state } from './state.js';

export function initApp() {
  initThree();
  buildCursorMesh();
  updateCursorHUD();
  updateUI();
  state.selectedBuildingType = 'residential';
  updateUI();

  // Global handlers for header and tool buttons
  window.toggleDebug = toggleDebug;
  window.openExportMapModal = openExportMapModal;
  window.openModal = openModal;
  window.openImport = openImport;
  window.clearAll = clearAll;
  window.applyGridConfig = applyGridConfig;
  window.setMode = setMode;
  window.openBuildingEditor = openBuildingEditor;
  window.selectBuildingType = (id) => {
    state.selectedBuildingType = id;
    if (state.currentMode !== 'place') setMode('place');
    updateUI();
  };
  window.selectBuilding = selectBuilding;
  window.deleteBuilding = deleteBuilding;
  window.editSelectedType = () => {
    if (state.selectedPlacedId) openBuildingEditor(state.mapState.placed[state.selectedPlacedId].typeId);
  };
  window.deleteSelected = () => deleteBuilding(state.selectedPlacedId);

  // Export/Import modals
  document.getElementById('exportMapModal')?.querySelector('.close-export-btn')?.addEventListener('click', () => document.getElementById('exportMapModal')?.classList.remove('open'));
  document.getElementById('modalOverlay')?.querySelector('.btn')?.addEventListener('click', () => document.getElementById('modalOverlay')?.classList.remove('open'));
  document.getElementById('importModal')?.querySelectorAll('.btn').forEach((b, i) => { if (b.textContent.includes('CANCEL')) b.addEventListener('click', closeImport); else if (b.textContent.includes('IMPORT')) b.addEventListener('click', doImport); });

  // Building editor modal
  window.closeBuildingEditor = closeBuildingEditor;
  window.setModelMode = setModelMode;
  window.addLayer = addLayer;
  window.selectLayer = selectLayer;
  window.moveLayer = moveLayer;
  window.deleteLayer = deleteLayer;
  window.updateLayerField = updateLayerField;
  window.procPreviewReset = procPreviewReset;
  window.saveBuildingType = saveBuildingType;
  window.refreshProcPreview = refreshProcPreview;
  window.switchTab = switchTab;
  window.copyOutput = copyOutput;
  window.downloadOutput = downloadOutput;
  window.closeModal = closeModal;
}
