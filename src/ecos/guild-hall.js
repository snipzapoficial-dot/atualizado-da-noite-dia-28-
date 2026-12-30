import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { loadAnimationLibrary, loadModelPrototype } from '../engine/gltf-cache.js';
import { GROUND_Y } from './terrain.js';
import { getValley } from './guild-data.js';

// Salão da Guilda + Praça Elemental + Atendente feminina atrás do balcão.
// Posição centralizada em (0, -18) olhando para +Z (de frente para o jogador em 0, 4).
export const GUILD_CENTER = Object.freeze({ x: 0, z: -18 });
export const GUILD_DOOR_Z = -10;
export const GUILD_WIDTH = 22;
export const GUILD_DEPTH = 16;

function colorCss(hex) {
  return '#' + (hex >>> 0).toString(16).padStart(6, '0');
}

function makeEmblemPath(ctx, type, cx, cy, r) {
  ctx.beginPath();
  if (type === 'wind') {
    // Estrela de quatro pontas / asas de aurora
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.25, cy - r * 0.25, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.25, cy + r * 0.25, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.25, cy + r * 0.25, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.25, cy - r * 0.25, cx, cy - r);
    ctx.closePath();
  } else if (type === 'water') {
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + r * 0.9, cy - r * 0.1, cx + r * 0.78, cy + r, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.78, cy + r, cx - r * 0.9, cy - r * 0.1, cx, cy - r);
    ctx.closePath();
  } else if (type === 'rock') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.78, cy - r * 0.2);
    ctx.lineTo(cx + r * 0.48, cy + r * 0.92);
    ctx.lineTo(cx - r * 0.48, cy + r * 0.92);
    ctx.lineTo(cx - r * 0.78, cy - r * 0.2);
    ctx.closePath();
  } else if (type === 'sand') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.46;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (type === 'fire') {
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.85, cy - r * 0.1, cx + r * 0.55, cy + r * 0.72);
    ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.55, cy + r * 0.72);
    ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.1, cx, cy - r);
    ctx.closePath();
  } else {
    // Pata da selva
    ctx.arc(cx, cy + r * 0.28, r * 0.42, 0, Math.PI * 2);
  }
}

function makeBannerTexture(valley, withTitle = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  const bg = colorCss(valley.banner);
  const gold = colorCss(valley.trim);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 384);

  // Moldura dourada
  ctx.strokeStyle = gold;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 356);
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 204, 332);

  // Emblema central
  ctx.fillStyle = gold;
  makeEmblemPath(ctx, valley.emblem, 128, withTitle ? 142 : 180, withTitle ? 62 : 76);
  ctx.fill();

  if (valley.emblem === 'beast') {
    const pads = [[-48, -32], [-18, -56], [18, -56], [48, -32]];
    const py = withTitle ? 142 : 180;
    for (const [ox, oy] of pads) {
      ctx.beginPath();
      ctx.ellipse(128 + ox, py + oy, 14, 19, ox * 0.008, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nome da guilda
  if (withTitle) {
    ctx.fillStyle = '#fff5dc';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const parts = valley.guildName.split(' ');
    if (parts.length >= 2) {
      ctx.fillText(parts[0], 128, 258);
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillStyle = '#ffe5a3';
      ctx.fillText(parts.slice(1).join(' '), 128, 294);
    } else {
      ctx.fillText(valley.guildName, 128, 272);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCarpetTexture(valley) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorCss(valley.carpet);
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = colorCss(valley.trim);
  ctx.lineWidth = 12;
  ctx.strokeRect(16, 16, 224, 480);
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 192, 448);

  ctx.fillStyle = colorCss(valley.trim);
  ctx.globalAlpha = 0.85;
  makeEmblemPath(ctx, valley.emblem, 128, 256, 58);
  ctx.fill();
  if (valley.emblem === 'beast') {
    for (const [ox, oy] of [[-44, -28], [-16, -50], [16, -50], [44, -28]]) {
      ctx.beginPath();
      ctx.ellipse(128 + ox, 256 + oy, 12, 17, ox * 0.008, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeNoticeBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, 320, 200);
  const notes = [
    { x: 24, y: 24, w: 72, h: 86, rot: -0.05 },
    { x: 118, y: 18, w: 80, h: 98, rot: 0.04 },
    { x: 218, y: 30, w: 74, h: 82, rot: -0.03 },
    { x: 52, y: 114, w: 92, h: 66, rot: 0.03 },
    { x: 168, y: 122, w: 96, h: 62, rot: -0.04 }
  ];
  for (const n of notes) {
    ctx.save();
    ctx.translate(n.x + n.w / 2, n.y + n.h / 2);
    ctx.rotate(n.rot);
    ctx.fillStyle = '#efe0be';
    ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
    ctx.fillStyle = '#7e5c3b';
    ctx.fillRect(-n.w / 2 + 8, -n.h / 2 + 12, n.w - 16, 4);
    ctx.fillRect(-n.w / 2 + 8, -n.h / 2 + 24, n.w - 22, 3);
    ctx.fillRect(-n.w / 2 + 8, -n.h / 2 + 34, n.w - 18, 3);
    ctx.fillStyle = '#b9342b';
    ctx.beginPath();
    ctx.arc(0, -n.h / 2 + 5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFlagstoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b9094';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 4, rows = 4;
  const cw = 256 / cols, ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let col = -1; col <= cols; col++) {
      const shade = 152 + ((r * 13 + col * 29) & 15) - 7;
      ctx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade - 2})`;
      ctx.fillRect(col * cw + off + 3, r * ch + 3, cw - 6, ch - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGuildSignTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d1e14';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#d9b55e';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#fff0c7';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGuildHall(scene, world) {
  const root = new THREE.Group();
  root.name = 'GuildHallRoot';
  root.position.set(GUILD_CENTER.x, GROUND_Y, GUILD_CENTER.z);
  scene.add(root);

  const valleyPropsGroup = new THREE.Group();
  valleyPropsGroup.name = 'ValleyPlazaProps';
  root.add(valleyPropsGroup);

  const ownedBoxes = [];
  const ownedCircles = [];
  function addBoxCollider(lx, lz, halfW, halfD, height = 6) {
    const b = { x: GUILD_CENTER.x + lx, z: GUILD_CENTER.z + lz, halfW, halfD, height };
    world.groundBoxes.push(b);
    ownedBoxes.push(b);
  }
  function addCircleCollider(lx, lz, radius, height = 3) {
    const c = { x: GUILD_CENTER.x + lx, z: GUILD_CENTER.z + lz, radius, height };
    world.groundCircles.push(c);
    ownedCircles.push(c);
  }

  // Materiais base
  const flagstoneTex = makeFlagstoneTexture();
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe6f2f4, map: flagstoneTex, roughness: 0.9, metalness: 0.04 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, map: flagstoneTex, roughness: 0.85, metalness: 0.05 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xede3cf, roughness: 0.88, metalness: 0.02 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.82, metalness: 0.06 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78, metalness: 0.04 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x3a2517, roughness: 0.8, metalness: 0.06 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0x8a5c34, roughness: 0.72, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdcb45c, roughness: 0.3, metalness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.25, metalness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1f6e78, roughness: 0.65, metalness: 0.12 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const bigBannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02 });
  const windowGlowMat = new THREE.MeshStandardMaterial({ color: 0xdff5ff, emissive: 0x8cd7f5, emissiveIntensity: 0.48, roughness: 0.2, metalness: 0.1 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({ color: 0xffe8b0, emissive: 0xffa838, emissiveIntensity: 1.9, roughness: 0.2 });
  const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.1 });
  const boardTex = makeNoticeBoardTexture();
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: boardTex, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3e8c49, roughness: 0.85 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0x9b72f2, roughness: 0.8 });

  // --- Praça frontal e caminho até o spawn ---
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.05, 32), plazaMat);
  plaza.position.set(0, 0.025, 10);
  plaza.receiveShadow = true;
  root.add(plaza);

  const walkway = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.052, 22), floorMat);
  walkway.position.set(0, 0.026, 20);
  walkway.receiveShadow = true;
  root.add(walkway);

  // Estrada principal indo para o norte (direção dos acampamentos de missão)
  const northRoad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 44), floorMat);
  northRoad.position.set(0, 0.02, -32);
  northRoad.receiveShadow = true;
  root.add(northRoad);

  // Piso interno do salão
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(GUILD_WIDTH, 0.08, GUILD_DEPTH), floorMat);
  interiorFloor.position.set(0, 0.04, 0);
  interiorFloor.receiveShadow = true;
  root.add(interiorFloor);

  // Tapete elemental central leading straight to counter
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.02, 10.6), carpetMat);
  carpet.position.set(0, 0.095, 1.8);
  carpet.receiveShadow = true;
  root.add(carpet);

  // --- Paredes do Salão (porta frontal aberta de 7.6m de largura!) ---
  const W = GUILD_WIDTH;
  const D = GUILD_DEPTH;
  const H = 6.8;
  const wallT = 0.65;

  // Parede traseira
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, wallT), plasterMat);
  backWall.position.set(0, H / 2, -D / 2);
  backWall.castShadow = true; backWall.receiveShadow = true;
  root.add(backWall);
  addBoxCollider(0, -D / 2, W / 2, wallT / 2 + 0.1);

  // Base de pedra traseira
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 1.3, wallT + 0.22), stoneMat);
  backBase.position.set(0, 0.65, -D / 2);
  backBase.receiveShadow = true;
  root.add(backBase);

  // Paredes laterais (esquerda e direita)
  for (const s of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, D), plasterMat);
    sideWall.position.set(s * (W / 2), H / 2, 0);
    sideWall.castShadow = true; sideWall.receiveShadow = true;
    root.add(sideWall);
    const sideBase = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.22, 1.3, D + 0.2), stoneMat);
    sideBase.position.set(s * (W / 2), 0.65, 0);
    sideBase.receiveShadow = true;
    root.add(sideBase);
    addBoxCollider(s * (W / 2), 0, wallT / 2 + 0.1, D / 2);

    // Vigas verticais de madeira
    for (const wz of [-6, -2, 2, 6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, H, 0.32), woodDarkMat);
      beam.position.set(s * (W / 2 - 0.18), H / 2, wz);
      root.add(beam);
    }

    // Janelas altas iluminadas na lateral (especial direita como no conceito)
    for (const wz of [-4.2, 0, 4.2]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.1, 2.3), woodDarkMat);
      winFrame.position.set(s * (W / 2 - 0.28), 3.6, wz);
      root.add(winFrame);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.65, 1.85), windowGlowMat);
      winGlass.position.set(s * (W / 2 - 0.34), 3.6, wz);
      root.add(winGlass);
    }
  }

  // Parede frontal com abertura ampla no meio (x de -3.8 a +3.8)
  const frontSegW = (W - 7.6) / 2;
  for (const s of [-1, 1]) {
    const fWall = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, H, wallT), plasterMat);
    fWall.position.set(s * (3.8 + frontSegW / 2), H / 2, D / 2);
    fWall.castShadow = true; fWall.receiveShadow = true;
    root.add(fWall);
    const fBase = new THREE.Mesh(new THREE.BoxGeometry(frontSegW + 0.15, 1.35, wallT + 0.24), stoneMat);
    fBase.position.set(s * (3.8 + frontSegW / 2), 0.675, D / 2);
    root.add(fBase);
    addBoxCollider(s * (3.8 + frontSegW / 2), D / 2, frontSegW / 2, wallT / 2 + 0.1);

    // Coluna de pedra na entrada
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.9, 1.15), stoneMat);
    pillar.position.set(s * 3.85, 2.95, D / 2 + 0.12);
    pillar.castShadow = true; pillar.receiveShadow = true;
    root.add(pillar);
    const pillarCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.38, 1.35), goldMat);
    pillarCap.position.set(s * 3.85, 5.85, D / 2 + 0.12);
    root.add(pillarCap);

    // Janela frontal esquerda/direita
    const fw = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 0.25), woodDarkMat);
    fw.position.set(s * 7.4, 3.45, D / 2 + 0.28);
    root.add(fw);
    const fg = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.55, 0.18), windowGlowMat);
    fg.position.set(s * 7.4, 3.45, D / 2 + 0.36);
    root.add(fg);

    // Pilastra de canto externa
    const corner = new THREE.Mesh(new THREE.BoxGeometry(1.15, H + 0.4, 1.15), stoneMat);
    corner.position.set(s * (W / 2), (H + 0.4) / 2, D / 2);
    corner.castShadow = true;
    root.add(corner);
    const cornerBack = corner.clone();
    cornerBack.position.set(s * (W / 2), (H + 0.4) / 2, -D / 2);
    root.add(cornerBack);
  }

  // Viga superior da porta + placa da Guilda
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.6, 0.95), woodMat);
  lintel.position.set(0, 6.0, D / 2);
  lintel.castShadow = true;
  root.add(lintel);

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.18, 0.22), signMat);
  signBoard.position.set(0, 6.1, D / 2 + 0.56);
  root.add(signBoard);

  // Telhado de duas águas
  const roofSlopeW = W + 2.6;
  const roofHalfSpan = D / 2 + 1.8;
  const roofAngle = 0.46;
  const slopeLen = roofHalfSpan / Math.cos(roofAngle);
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, H + 0.2, 0);
  root.add(roofGroup);

  for (const s of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW, 0.42, slopeLen), roofMat);
    slope.position.set(0, Math.sin(roofAngle) * (slopeLen / 2) - 0.15, s * (roofHalfSpan / 2));
    slope.rotation.x = s * roofAngle;
    slope.castShadow = true; slope.receiveShadow = true;
    roofGroup.add(slope);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW + 0.4, 0.45, 0.55), goldMat);
  ridge.position.set(0, Math.sin(roofAngle) * slopeLen - 0.1, 0);
  roofGroup.add(ridge);

  // Frontão frontal em madeira
  const gableGeo = new THREE.ConeGeometry(D / 2 + 0.6, 4.1, 4);
  gableGeo.rotateY(Math.PI / 4);
  const gable = new THREE.Mesh(gableGeo, woodMat);
  gable.scale.set(W / (D + 0.8), 1, 0.14);
  gable.position.set(0, H + 1.75, D / 2 - 0.05);
  root.add(gable);

  // --- Emblema espada e escudo acima da entrada ---
  const crest = new THREE.Group();
  crest.position.set(0, 8.65, D / 2 + 0.72);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.92, 0.18, 6), goldMat);
  shield.rotation.x = Math.PI / 2;
  crest.add(shield);
  const shieldInner = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.72, 0.22, 6), roofMat);
  shieldInner.rotation.x = Math.PI / 2;
  crest.add(shieldInner);
  const crestSword = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.1), steelMat);
  crestSword.position.z = 0.14;
  crest.add(crestSword);
  const crestGuard = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.14), goldMat);
  crestGuard.position.set(0, -0.35, 0.14);
  crest.add(crestGuard);
  root.add(crest);

  // --- Estandartes externos que balançam ---
  const swayBanners = [];
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.5), woodDarkMat);
    pole.position.set(s * 5.2, 5.4, D / 2 + 0.8);
    root.add(pole);
    const pivot = new THREE.Group();
    pivot.position.set(s * 5.2, 5.32, D / 2 + 1.32);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), bannerMat);
    cloth.position.y = -1.3;
    pivot.add(cloth);
    root.add(pivot);
    swayBanners.push({ pivot, phase: s * 0.8 });

    // Bandeira interna no pilar lateral
    const inPivot = new THREE.Group();
    inPivot.position.set(s * 6.4, 5.4, -2.5);
    const inCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.15), bannerMat);
    inCloth.position.y = -1.07;
    inPivot.add(inCloth);
    root.add(inPivot);
    swayBanners.push({ pivot: inPivot, phase: s * 1.4 });
  }

  // Grande estandarte central atrás do balcão
  const mainBannerPivot = new THREE.Group();
  mainBannerPivot.position.set(0, 5.9, -D / 2 + 0.55);
  const mainBanner = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.9), bigBannerMat);
  mainBanner.position.y = -2.45;
  mainBannerPivot.add(mainBanner);
  root.add(mainBannerPivot);

  // --- Lanternas quentes (exterior + interior) ---
  const lanternLights = [];
  function addLantern(lx, ly, lz, withLight = false, intensity = 14, dist = 12) {
    const g = new THREE.Group();
    g.position.set(lx, ly, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 4), woodDarkMat);
    cap.position.y = 0.22;
    g.add(cap);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), lanternGlowMat);
    g.add(bulb);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.28), woodDarkMat);
    base.position.y = -0.2;
    g.add(base);
    root.add(g);
    if (withLight) {
      const pt = new THREE.PointLight(0xffb45c, intensity, dist, 1.5);
      pt.position.set(lx, ly, lz);
      root.add(pt);
      lanternLights.push({ pt, base: intensity, phase: Math.random() * Math.PI * 2 });
    }
  }
  addLantern(-4.5, 3.8, D / 2 + 0.85, false);
  addLantern(4.5, 3.8, D / 2 + 0.85, false);
  addLantern(-5.2, 3.8, -D / 2 + 0.9, false);
  addLantern(5.2, 3.8, -D / 2 + 0.9, false);

  // Lustre central no teto do salão (única luz principal interna para excelente performance)
  const chandChain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), goldMat);
  chandChain.position.set(0, 6.2, 0.4);
  root.add(chandChain);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.08, 8, 18), goldMat);
  chandRing.rotation.x = Math.PI / 2;
  chandRing.position.set(0, 5.4, 0.4);
  root.add(chandRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternGlowMat);
    bulb.position.set(Math.cos(a) * 1.3, 5.55, 0.4 + Math.sin(a) * 1.3);
    root.add(bulb);
  }
  const hallLight = new THREE.PointLight(0xffc980, 26, 22, 1.4);
  hallLight.position.set(0, 4.9, 0.4);
  root.add(hallLight);
  lanternLights.push({ pt: hallLight, base: 26, phase: 0 });

  // Vigas horizontais internas no teto
  for (const bz of [-4.5, 0, 4.5]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.4, 0.35), woodDarkMat);
    rafter.position.set(0, 6.5, bz);
    root.add(rafter);
  }

  // --- Balcão Curvo da Recepção + Estante atrás ---
  const counterGroup = new THREE.Group();
  counterGroup.position.set(0, 0, -4.6);
  const counterMain = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.12, 1.15), woodMat);
  counterMain.position.y = 0.56;
  counterMain.castShadow = true; counterMain.receiveShadow = true;
  counterGroup.add(counterMain);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 1.45), woodLightMat);
  counterTop.position.y = 1.16;
  counterTop.castShadow = true; counterTop.receiveShadow = true;
  counterGroup.add(counterTop);

  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.12, 2.0), woodMat);
    wing.position.set(s * 4.2, 0.56, -0.55);
    wing.rotation.y = s * -0.45;
    wing.castShadow = true; wing.receiveShadow = true;
    counterGroup.add(wing);
    const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 2.25), woodLightMat);
    wingTop.position.set(s * 4.2, 1.16, -0.55);
    wingTop.rotation.y = s * -0.45;
    counterGroup.add(wingTop);
  }

  // Pano frontal do balcão
  const frontCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.92), bannerMat);
  frontCloth.position.set(0, 0.62, 0.6);
  counterGroup.add(frontCloth);

  // Detalhes em cima do balcão: baú, livros e lampião
  const deskChest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.44), woodDarkMat);
  deskChest.position.set(-2.9, 1.44, 0);
  counterGroup.add(deskChest);
  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.46), goldMat);
  chestBand.position.set(-2.9, 1.46, 0);
  counterGroup.add(chestBand);
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.34), roofMat);
  book1.position.set(2.3, 1.28, 0.1);
  book1.rotation.y = 0.25;
  counterGroup.add(book1);
  const deskLantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), lanternGlowMat);
  deskLantern.position.set(3.2, 1.42, 0.12);
  counterGroup.add(deskLantern);
  root.add(counterGroup);
  addBoxCollider(0, -4.6, 4.3, 0.85, 1.3);

  // Estante de livros e pergaminhos atrás do balcão
  for (const sx of [-5.2, 5.2]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.1, 0.72), woodDarkMat);
    shelf.position.set(sx, 2.05, -D / 2 + 0.7);
    shelf.castShadow = true;
    root.add(shelf);
    for (let r = 0; r < 4; r++) {
      const books = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.42, 0.42), r % 2 === 0 ? roofMat : woodLightMat);
      books.position.set(sx, 0.85 + r * 0.86, -D / 2 + 0.82);
      root.add(books);
    }
  }

  // --- Quadro de Missões (interno esquerda + externo na praça) ---
  function buildNoticeBoard(lx, lz, rotY) {
    const bg = new THREE.Group();
    bg.position.set(lx, 0, lz);
    bg.rotation.y = rotY;
    for (const ps of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), woodDarkMat);
      post.position.set(ps, 1.55, 0);
      post.castShadow = true;
      bg.add(post);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.78, 0.18), woodMat);
    frame.position.set(0, 2.05, 0);
    frame.castShadow = true;
    bg.add(frame);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.48), boardMat);
    face.position.set(0, 2.05, 0.1);
    bg.add(face);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.26, 0.42), roofMat);
    topBar.position.set(0, 3.05, 0);
    bg.add(topBar);
    const bLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), lanternGlowMat);
    bLamp.position.set(0, 2.86, 0.36);
    bg.add(bLamp);
    root.add(bg);
  }
  buildNoticeBoard(-8.2, 1.2, Math.PI * 0.36);
  addCircleCollider(-8.2, 1.2, 1.3, 3);
  buildNoticeBoard(-6.5, D / 2 + 2.8, 0.18);
  addCircleCollider(-6.5, D / 2 + 2.8, 1.3, 3);

  // --- Mesas e Bancos da Taverna (lado direito do salão) ---
  for (const tz of [-0.6, 3.8]) {
    const tbl = new THREE.Group();
    tbl.position.set(6.8, 0, tz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.5), woodLightMat);
    top.position.y = 0.82;
    top.castShadow = true; top.receiveShadow = true;
    tbl.add(top);
    for (const ls of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 1.2), woodDarkMat);
      leg.position.set(ls, 0.39, 0);
      tbl.add(leg);
    }
    for (const bs of [-1.15, 1.15]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 0.44), woodMat);
      bench.position.set(0, 0.44, bs);
      tbl.add(bench);
    }
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 1.56), bannerMat);
    runner.position.set(0, 0.82, 0);
    tbl.add(runner);
    const tLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), lanternGlowMat);
    tLamp.position.set(0.75, 1.03, 0);
    tbl.add(tLamp);
    root.add(tbl);
    addBoxCollider(6.8, tz, 1.85, 1.2, 1.1);
  }

  // Vasos de plantas perto da entrada e do balcão
  for (const [px, pz] of [[-4.8, -4.6], [4.8, -4.6], [-5.2, D / 2 - 1.3], [5.2, D / 2 - 1.3]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.65, 8), woodMat);
    pot.position.set(px, 0.33, pz);
    root.add(pot);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), foliageMat);
    bush.position.set(px, 0.96, pz);
    root.add(bush);
    const blooms = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), flowerMat);
    blooms.position.set(px + 0.18, 1.25, pz + 0.16);
    root.add(blooms);
  }

  // --- Atendente Feminina atrás do Balcão (Female_Ranger.gltf) ---
  const receptionistWrap = new THREE.Group();
  receptionistWrap.position.set(0, 0.08, -6.05);
  root.add(receptionistWrap);
  let receptionistMixer = null;
  let receptionistLoaded = false;

  loadModelPrototype('/models/hero/Female_Ranger.gltf')
    .then(async (gltf) => {
      if (receptionistLoaded) return;
      receptionistLoaded = true;
      const model = cloneSkeleton(gltf.scene);
      const box = new THREE.Box3().setFromObject(model);
      const h = box.getSize(new THREE.Vector3()).y || 1;
      model.scale.multiplyScalar(1.74 / h);
      model.updateMatrixWorld(true);
      // Gira para olhar para +Z (entrada do salão / jogador)
      let foot = null, ball = null;
      model.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
        if (!foot && o.isBone && /foot_l$/i.test(o.name)) foot = o;
        if (!ball && o.isBone && /ball_l$/i.test(o.name)) ball = o;
      });
      if (foot && ball) {
        const fp = foot.getWorldPosition(new THREE.Vector3());
        const bp = ball.getWorldPosition(new THREE.Vector3());
        if (bp.z - fp.z < -0.02) { model.rotation.y += Math.PI; model.updateMatrixWorld(true); }
      }
      const gBox = new THREE.Box3().setFromObject(model);
      model.position.y -= gBox.min.y;
      receptionistWrap.add(model);

      try {
        const clips = await loadAnimationLibrary('/models/hero/ual1.glb');
        const idleClip = clips.find((c) => /Idle_Loop/i.test(c.name)) || clips.find((c) => /Idle/i.test(c.name));
        if (idleClip) {
          receptionistMixer = new THREE.AnimationMixer(model);
          const act = receptionistMixer.clipAction(idleClip);
          act.play();
        }
      } catch {
        // Sem animação: segue em pé atrás do balcão
      }
    })
    .catch(() => {
      // Fallback estilizado simples caso o arquivo demore/falhe
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.1, 8), roofMat);
      body.position.y = 0.8;
      receptionistWrap.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf1c7a6 }));
      head.position.y = 1.54;
      receptionistWrap.add(head);
    });

  // --- Decorações temáticas ao redor da praça (trocam com o vale!) ---
  const animSpinners = [];
  function rebuildValleyProps(valley) {
    while (valleyPropsGroup.children.length) {
      const ch = valleyPropsGroup.children[0];
      valleyPropsGroup.remove(ch);
    }
    animSpinners.length = 0;

    if (valley.id === 'vento') {
      // Moinhos de vento brancos ao lado da guilda
      for (const s of [-1, 1]) {
        const mill = new THREE.Group();
        mill.position.set(s * 20, 0, -4);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.8, 12.5, 8), plasterMat);
        tower.position.y = 6.25;
        tower.castShadow = true;
        mill.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 8), roofMat);
        cap.position.y = 13.9;
        mill.add(cap);
        const hub = new THREE.Group();
        hub.position.set(0, 11.4, 1.9);
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Group();
          blade.rotation.z = (i * Math.PI) / 2;
          const sail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.08), new THREE.MeshStandardMaterial({ color: 0xf2fbff, roughness: 0.7 }));
          sail.position.y = 2.85;
          blade.add(sail);
          hub.add(blade);
        }
        mill.add(hub);
        valleyPropsGroup.add(mill);
        animSpinners.push({ obj: hub, speed: 0.6 * s });
      }
    } else if (valley.id === 'agua') {
      // Fontes e canais turquesa na praça
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x35a8d8, emissive: 0x10557a, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.35 });
      for (const s of [-1, 1]) {
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 16), stoneMat);
        basin.position.set(s * 12.5, 0.32, 13.5);
        valleyPropsGroup.add(basin);
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.72, 16), waterMat);
        pool.position.set(s * 12.5, 0.32, 13.5);
        valleyPropsGroup.add(pool);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 2.4, 10), stoneMat);
        spout.position.set(s * 12.5, 1.35, 13.5);
        valleyPropsGroup.add(spout);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), windowGlowMat);
        orb.position.set(s * 12.5, 2.75, 13.5);
        valleyPropsGroup.add(orb);
      }
    } else if (valley.id === 'rocha') {
      // Pilares monumentais de pedra com runas douradas e braseiros
      for (const s of [-1, 1]) {
        const ob = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.8, 2.2), stoneMat);
        ob.position.set(s * 15, 4.4, 11);
        ob.castShadow = true;
        valleyPropsGroup.add(ob);
        const band = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.45, 2.5), goldMat);
        band.position.set(s * 15, 6.2, 11);
        valleyPropsGroup.add(band);
        const fire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), lanternGlowMat);
        fire.position.set(s * 15, 9.25, 11);
        valleyPropsGroup.add(fire);
      }
    } else if (valley.id === 'areia') {
      // Arcos de arenito e tendas âmbar
      const tentMat = new THREE.MeshStandardMaterial({ color: 0xc9692d, roughness: 0.85 });
      for (const s of [-1, 1]) {
        const archPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.5, 1.4), plasterMat);
        archPillar.position.set(s * 13.5, 2.75, 12.5);
        valleyPropsGroup.add(archPillar);
        const tent = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 4), tentMat);
        tent.position.set(s * 15.5, 1.6, 5.5);
        tent.rotation.y = Math.PI / 4;
        valleyPropsGroup.add(tent);
      }
      const palmTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 5.6, 6), woodLightMat);
      palmTrunk.position.set(11.8, 2.8, 17);
      valleyPropsGroup.add(palmTrunk);
      const palmCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), foliageMat);
      palmCrown.position.set(11.8, 5.8, 17);
      palmCrown.scale.set(1.2, 0.55, 1.2);
      valleyPropsGroup.add(palmCrown);
    } else if (valley.id === 'fogo') {
      // Braseiros de basalto e chamas vivas
      const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff6224, emissive: 0xff3b0d, emissiveIntensity: 2.2, roughness: 0.3 });
      for (const s of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 2.1, 8), woodDarkMat);
        base.position.set(s * 8.5, 1.05, 13.5);
        valleyPropsGroup.add(base);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.9, 7), lavaMat);
        flame.position.set(s * 8.5, 2.95, 13.5);
        valleyPropsGroup.add(flame);
        const sp = new THREE.Mesh(new THREE.BoxGeometry(1.9, 6.2, 1.9), stoneMat);
        sp.position.set(s * 15.5, 3.1, 2);
        valleyPropsGroup.add(sp);
      }
    } else if (valley.id === 'animal') {
      // Totens da selva e copas verdes exuberantes
      for (const s of [-1, 1]) {
        const totem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 5.8, 7), woodLightMat);
        totem.position.set(s * 11, 2.9, 13);
        valleyPropsGroup.add(totem);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.1), woodMat);
        head.position.set(s * 11, 6.0, 13);
        valleyPropsGroup.add(head);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.25), windowGlowMat);
        eye.position.set(s * 11, 6.1, 13.45);
        valleyPropsGroup.add(eye);
      }
      for (const [tx, tz, sc] of [[-16, 6, 1.2], [16, 6, 1.1], [-18, -8, 1.3], [18, -8, 1.25]]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.55 * sc, 3.8 * sc, 7), woodMat);
        trunk.position.set(tx, 1.9 * sc, tz);
        valleyPropsGroup.add(trunk);
        const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 * sc, 0), foliageMat);
        canopy.position.set(tx, 4.8 * sc, tz);
        valleyPropsGroup.add(canopy);
      }
    }
  }

  let currentValley = getValley('vento');
  let bannerTex = null;
  let bigBannerTex = null;
  let carpetTex = null;
  let signTex = null;

  function setValley(valleyId) {
    currentValley = getValley(valleyId);
    roofMat.color.setHex(currentValley.roof);
    plazaMat.color.setHex(currentValley.plazaTint);
    goldMat.color.setHex(currentValley.trim);

    bannerTex?.dispose();
    bigBannerTex?.dispose();
    carpetTex?.dispose();
    signTex?.dispose();

    bannerTex = makeBannerTexture(currentValley, false);
    bigBannerTex = makeBannerTexture(currentValley, true);
    carpetTex = makeCarpetTexture(currentValley);
    signTex = makeGuildSignTexture(currentValley.guildName);

    bannerMat.map = bannerTex;
    bannerMat.needsUpdate = true;
    bigBannerMat.map = bigBannerTex;
    bigBannerMat.needsUpdate = true;
    carpetMat.map = carpetTex;
    carpetMat.needsUpdate = true;
    signMat.map = signTex;
    signMat.needsUpdate = true;

    rebuildValleyProps(currentValley);
  }
  setValley('vento');

  // --- Pontos de interação (Balcão, Quadro interno, Quadro externo) ---
  const interactables = [
    {
      id: 'guild-counter',
      kind: 'guild',
      tab: 'missions',
      x: GUILD_CENTER.x,
      z: GUILD_CENTER.z - 2.6,
      radius: 4.2,
      label: 'Falar com a Atendente da Guilda'
    },
    {
      id: 'guild-board-in',
      kind: 'guild',
      tab: 'missions',
      x: GUILD_CENTER.x - 6.8,
      z: GUILD_CENTER.z + 1.8,
      radius: 3.4,
      label: 'Abrir Quadro de Missões'
    },
    {
      id: 'guild-board-out',
      kind: 'guild',
      tab: 'recruit',
      x: GUILD_CENTER.x - 6.5,
      z: GUILD_CENTER.z + D / 2 + 4.4,
      radius: 3.4,
      label: 'Recrutar Exército na Guilda'
    }
  ];

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    for (const b of swayBanners) {
      b.pivot.rotation.x = Math.sin(elapsed * 1.45 + b.phase) * 0.065;
    }
    mainBannerPivot.rotation.x = Math.sin(elapsed * 0.9) * 0.02;
    for (const sp of animSpinners) {
      sp.obj.rotation.z += sp.speed * dt;
    }
    for (const l of lanternLights) {
      l.pt.intensity = l.base * (0.94 + Math.sin(elapsed * 3.8 + l.phase) * 0.06);
    }
    if (receptionistMixer) {
      receptionistMixer.update(dt);
    } else {
      receptionistWrap.rotation.y = Math.sin(elapsed * 0.65) * 0.08;
    }
  }

  function dispose() {
    world.groundBoxes = world.groundBoxes.filter((b) => !ownedBoxes.includes(b));
    world.groundCircles = world.groundCircles.filter((c) => !ownedCircles.includes(c));
    scene.remove(root);
  }

  return {
    root,
    interactables,
    setValley,
    update,
    dispose,
    get valley() { return currentValley; },
    getReceptionistPos: () => ({ x: GUILD_CENTER.x, z: GUILD_CENTER.z - 6.05 })
  };
}
