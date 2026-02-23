/**
 * Shared editor state and default building types.
 */

export const state = {
  scene: null,
  camera: null,
  renderer: null,
  raycaster: null,
  gridHelper: null,
  GRID_COLS: 12,
  GRID_ROWS: 12,
  TILE_SIZE: 2,
  currentMode: 'place',
  selectedBuildingType: null,
  selectedPlacedId: null,
  debugMode: true,
  currentExportTab: 'json',
  mapState: { grid: {}, placed: {} },
  placedMeshes: {},
  gridTileMeshes: {},
  previewGroup: null,
  lastHoverCell: { col: -1, row: -1 },
  idCounter: 1,
  buildingTypes: getDefaultBuildingTypes(),
};

function getDefaultBuildingTypes() {
  return [
    { id: 'residential', name: 'Residential', emoji: '🏠', sizeW: 1, sizeD: 1, height: 2.5, color: '#4fffb0', modelMode: 'procedural', procedureDef: [{ id: 'l1', type: 'box', label: 'Main Body', wx: 0.78, wy: 1, wz: 0.78, ox: 0, oy: 0.5, oz: 0, color: '#4fffb0', roughness: 0.7, metalness: 0 }, { id: 'l2', type: 'roof', label: 'Roof', wx: 0.9, wy: 0.5, wz: 0.9, ox: 0, oy: 1.05, oz: 0, color: '#e07820', roughness: 0.5, metalness: 0 }, { id: 'l3', type: 'box', label: 'Door', wx: 0.15, wy: 0.25, wz: 0.05, ox: 0, oy: 0.125, oz: 0.41, color: '#6b3a18', roughness: 0.9, metalness: 0 }] },
    { id: 'block', name: 'Block', emoji: '▣', sizeW: 1, sizeD: 1, height: 1.5, color: '#6b9fff', modelMode: 'procedural', procedureDef: [{ id: 'l1', type: 'box', label: 'Box', wx: 0.9, wy: 1, wz: 0.9, ox: 0, oy: 0.5, oz: 0, color: '#6b9fff', roughness: 0.6, metalness: 0.05 }] },
  ];
}
