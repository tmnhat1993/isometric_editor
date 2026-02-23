# ISO Map Editor — Dev

Editor isometric map builder (ES6 modules + SCSS), build bằng Vite.

## Cấu trúc

- `index.html` — Entry HTML (không nhúng CSS/JS)
- `src/`
  - `main.js` — Entry: import SCSS + gọi `initApp()`
  - `scss/` — Biến, layout, panels, modal, building-editor
  - `js/` — Modules: state, scene, cursor, building, ui, events, building-editor-modal, export-import, app
- `isometric-builder.html` — Bản single-file gốc (vanilla, không build)
- `docs/DOC_COMPLIANCE.md` — Đối chiếu tính năng với tài liệu dự án

## Scripts

```bash
npm install
npm run dev    # Dev server (hot reload)
npm run build  # Build ra dist/
npm run preview # Xem bản build
```

## Yêu cầu

- Node 18+
- Three.js 0.128.0 (dependency)
