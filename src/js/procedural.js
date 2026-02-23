import * as THREE from 'three';

/**
 * Build a THREE.Group from procedural layer definitions (normalized tile space).
 */
export function buildProceduralGroup(bt, tileW, tileH, tileD) {
  const group = new THREE.Group();
  if (!bt.procedureDef || !bt.procedureDef.length) return group;
  for (const layer of bt.procedureDef) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(layer.color || bt.color),
      roughness: layer.roughness ?? 0.6,
      metalness: layer.metalness ?? 0.05,
    });
    const px = (layer.ox ?? 0) * tileW, py = (layer.oy ?? 0.5) * tileH, pz = (layer.oz ?? 0) * tileD;
    let mesh;
    if (layer.type === 'box') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry((layer.wx ?? 0.8) * tileW, (layer.wy ?? 0.5) * tileH, (layer.wz ?? 0.8) * tileD), mat);
      mesh.position.set(px, py, pz);
    } else if (layer.type === 'roof') {
      mesh = makeRoofMesh((layer.wx ?? 0.9) * tileW, (layer.wy ?? 0.4) * tileH, (layer.wz ?? 0.9) * tileD, mat);
      mesh.position.set(px, py, pz);
    } else if (layer.type === 'cylinder') {
      const r = Math.max((layer.rx ?? 0.1) * tileW, (layer.rz ?? 0.1) * tileD);
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, (layer.ry ?? 0.5) * tileH, 18), mat);
      mesh.position.set(px, py, pz);
    } else if (layer.type === 'cone') {
      const r = Math.max((layer.rx ?? 0.15) * tileW, (layer.rz ?? 0.15) * tileD);
      mesh = new THREE.Mesh(new THREE.ConeGeometry(r, (layer.ry ?? 0.5) * tileH, 16), mat);
      mesh.position.set(px, py, pz);
    } else if (layer.type === 'sphere') {
      const r = Math.max((layer.rx ?? 0.25) * tileW, (layer.ry ?? 0.3) * tileH, (layer.rz ?? 0.25) * tileD) * 0.85;
      mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
      mesh.position.set(px, py, pz);
    }
    if (mesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.layerId = layer.id;
      group.add(mesh);
    }
  }
  const edgeGeo = new THREE.BoxGeometry(tileW * 0.88, tileH * 0.88, tileD * 0.88);
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(edgeGeo), new THREE.LineBasicMaterial({ color: new THREE.Color(bt.color), transparent: true, opacity: 0.25 }));
  line.position.y = tileH * 0.44;
  group.add(line);
  return group;
}

export function makeRoofMesh(w, h, d, mat) {
  const hw = w / 2, hd = d / 2;
  const verts = new Float32Array([-hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd, 0, h, -hd, 0, h, hd]);
  const idx = new Uint16Array([0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0, 0, 1, 2, 0, 2, 3]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  const pivot = new THREE.Group();
  pivot.add(mesh);
  pivot._isMeshProxy = true;
  pivot.castShadow = true;
  pivot.receiveShadow = true;
  return pivot;
}
