import * as THREE from 'three';
import { GROUND_Y } from './terrain.js';

// Cidade Plana: terreno totalmente plano, limpo e aberto,
// sem relevo, rios, lagos, árvores, casas, castelo ou NPCs.

const TILE_SIZE = 20;
const PLANE_SIZE = 1000;

function makeFlatCityTexture() {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base de concreto/pedra clara e neutra
  ctx.fillStyle = '#c8cccf';
  ctx.fillRect(0, 0, size, size);

  // Quadras suaves alternadas para dar noção de escala e movimento
  ctx.fillStyle = '#cfd3d6';
  ctx.fillRect(0, 0, size / 2, size / 2);
  ctx.fillRect(size / 2, size / 2, size / 2, size / 2);

  // Grade principal limpa (divisões de quadra)
  ctx.strokeStyle = 'rgba(92, 102, 112, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  ctx.strokeStyle = 'rgba(92, 102, 112, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(PLANE_SIZE / TILE_SIZE, PLANE_SIZE / TILE_SIZE);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPlanicie(scene) {
  const root = new THREE.Group();
  root.name = 'Cidade Plana';
  scene.add(root);

  const groundTex = makeFlatCityTexture();
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundTex,
    roughness: 0.94,
    metalness: 0.02
  });

  const groundGeo = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, 1, 1);
  groundGeo.rotateX(-Math.PI * 0.5);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(0, GROUND_Y, 0);
  ground.receiveShadow = true;
  root.add(ground);

  let baseTint = 0xe8e8e6;
  let nightFactor = 0;
  const _tintColor = new THREE.Color(baseTint);
  const _nightMul = new THREE.Color(0x9aa4b2);
  function applyGroundTint() {
    _tintColor.setHex(baseTint);
    if (nightFactor > 0.5) _tintColor.multiply(_nightMul);
    groundMat.color.copy(_tintColor);
  }
  applyGroundTint();

  return {
    root,
    circles: [],
    boxes: [],
    interactables: [],
    portalY: GROUND_Y,
    nature: null,
    setTint(hex) {
      if (typeof hex === 'number') {
        baseTint = hex;
        applyGroundTint();
      }
    },
    setNight(v) {
      nightFactor = Math.max(0, Math.min(1, Number(v) || 0));
      applyGroundTint();
    },
    setPerf() {},
    update(_dt, viewerPos = null) {
      if (viewerPos) {
        const sx = Math.round(viewerPos.x / TILE_SIZE) * TILE_SIZE;
        const sz = Math.round(viewerPos.z / TILE_SIZE) * TILE_SIZE;
        if (ground.position.x !== sx || ground.position.z !== sz) {
          ground.position.set(sx, GROUND_Y, sz);
        }
      }
    }
  };
}
