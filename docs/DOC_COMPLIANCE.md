# Đối chiếu Editor với Tài liệu (docs/README.md)

So sánh tính năng trong [docs/README.md](../../docs/README.md) với implementation hiện tại trong `editor/`.

---

## Tổng quan

| Nhóm tính năng | Đáp ứng | Ghi chú |
|----------------|---------|---------|
| Tactical Cursor (FFT-style) | **Đủ** | 4 góc nhấp nháy, WASD/Arrow, Click, Enter/Space, HUD |
| Building System | **Đủ** | 7 loại mặc định, Procedural + GLB |
| Procedural Model Editor | **Đủ** | 5 shape, preview 3D, PBR, thêm/xóa/sắp xếp layers |
| Tool Modes | **Đủ** | PLACE (P), ERASE (E), SELECT (S/X) |
| Export JSON | **Đủ** | Config grid, buildingTypes, buildings |

---

## Chi tiết từng mục

### 1. Tactical Cursor (FFT-style)

| Yêu cầu docs | Trạng thái | Vị trí trong code |
|--------------|------------|-------------------|
| Ô chọn với **4 góc trắng nhấp nháy** theo nhịp FFT | Có | `buildCursorMesh()`, `animateCursor()` — cycle on/off ~0.75s/0.18s |
| Điều khiển **WASD** hoặc **phím mũi tên** | Có | `setupEvents()` keydown: ArrowUp/Down/Left/Right, w/s/a/d |
| **Click chuột** để di chuyển cursor | Có | mousedown: `setCursorTo(col, row)` + `triggerCursorAction()` |
| **Enter** hoặc **Space** để xác nhận action | Có | keydown: `e.key === 'Enter' || e.key === ' '` → `triggerCursorAction()` |
| HUD hiển thị **(col, row)** và thông tin tile | Có | `cursorHud`, `hudCoord`, `hudTile`, `hudDetail`; `updateCursorHUD()` |

**Kết luận:** 100% đáp ứng.

---

### 2. Building System

| Yêu cầu docs | Trạng thái | Ghi chú |
|--------------|------------|---------|
| 7 loại building mặc định: Residential, Office Tower, Park, Shop, Factory, Hospital, Stadium | Có | Mảng `buildingTypes` với đủ 7 phần tử và `procedureDef` |
| Mỗi building từ **Procedural Layers** | Có | `buildProceduralGroup()`, `procedureDef` với box/cylinder/cone/sphere/roof |
| Hỗ trợ upload **GLB/GLTF** trong Editor | Có | Tab GLB, `glbDropZone`, `glbFileInput`, `loadGlbIntoGroup()`, base64 trong JSON |

**Kết luận:** 100% đáp ứng.

---

### 3. Procedural Model Editor

| Yêu cầu docs | Trạng thái | Ghi chú |
|--------------|------------|---------|
| 5 loại shape: **Box**, **Cylinder**, **Cone**, **Sphere**, **Roof** | Có | `addLayer('box'|'cylinder'|'cone'|'sphere'|'roof')`, `layer.type` |
| Preview 3D realtime với **mouse rotation** | Có | `initProcPreview()`, canvas `onmousedown/onmousemove/onmouseup`, `updatePreviewCam()` |
| PBR: **Color, Roughness, Metalness** | Có | `MeshStandardMaterial`, `renderLayerParams()` với color + range roughness/metalness |
| Thêm/xóa/sắp xếp layers | Có | `addLayer()`, `deleteLayer()`, `moveLayer(id, ±1)` với nút ↑↓ |

**Kết luận:** 100% đáp ứng.

---

### 4. Tool Modes

| Mode | Phím (docs) | Phím (code) | Ghi chú |
|------|-------------|-------------|---------|
| PLACE | P | P | Khớp |
| ERASE | E | E | Khớp |
| SELECT | S | **X** | Trong code dùng **X** để tránh trùng với S = di chuyển cursor xuống (WASD). Docs ghi S. |

**Kết luận:** Đáp ứng đủ; chỉ khác phím SELECT (S vs X).

---

### 5. Export JSON

| Yêu cầu docs | Trạng thái |
|--------------|------------|
| Nút **⬇ EXPORT MAP** | Có — `openExportMapModal()` |
| JSON chứa config grid (cols, rows, tileSize) | Có — `config: { cols, rows, tileSize }` |
| Building type definitions (kèm procedural layers) | Có — `buildingTypes` |
| Danh sách building đã đặt | Có — `buildings: Object.values(mapState.placed)` |

**Kết luận:** 100% đáp ứng.

---

### 6. Keyboard Shortcuts (docs)

| Phím | Chức năng docs | Trạng thái |
|------|----------------|------------|
| WASD / ↑↓←→ | Di chuyển cursor | Có |
| Enter / Space | Xác nhận action | Có (Space có trong code) |
| P / E / S | Place / Erase / Select | P, E có; Select = **X** trong code |
| D | Toggle debug labels | Có |
| Del | Xóa building đang chọn | Có |
| Scroll | Zoom | Có |
| Right/Mid drag | Pan camera | Có |

---

## Tóm tắt

- **Mức độ đáp ứng:** Gần như **100%** so với docs.
- **Khác biệt duy nhất:** SELECT mode — docs ghi phím **S**, code đang dùng **X** (để S dành cho “di chuyển xuống” trong WASD). Có thể cập nhật docs hoặc đổi code sang S và dùng phím khác cho “down” nếu muốn thống nhất.

Sau khi refactor (ES6 + SCSS, tách module), hành vi trên vẫn cần được giữ nguyên để tiếp tục đáp ứng tài liệu.
