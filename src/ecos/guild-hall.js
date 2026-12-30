import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { loadAnimationLibrary, loadModelPrototype } from '../engine/gltf-cache.js';
import { GROUND_Y } from './terrain.js';
import { getValley } from './guild-data.js';

// Salão da Guilda + Praça Elemental + Atendente estilizada atrás do balcão.
// Posição centralizada em (0, -18) olhando para +Z (de frente para o jogador em 0, 4).
export const GUILD_CENTER = Object.freeze({ x: 0, z: -18 });
export const GUILD_DOOR_Z = -10;
export const GUILD_WIDTH = 22;
export const GUILD_DEPTH = 16;

function colorCss(hex) {
  return '#' + (hex >>> 0).toString(16).padStart(6, '0');
}

function shadeHex(hex, factor) {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function configureTexture(canvas, rx = 1, ry = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (rx !== 1 || ry !== 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
  }
  return tex;
}

// --- Emblemas e texturas procedurais ---

function makeEmblemPath(ctx, type, cx, cy, r) {
  ctx.beginPath();
  if (type === 'wind') {
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.24, cy - r * 0.24, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.24, cy + r * 0.24, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.24, cy + r * 0.24, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.24, cy - r * 0.24, cx, cy - r);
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
    ctx.arc(cx, cy + r * 0.28, r * 0.42, 0, Math.PI * 2);
  }
}

function drawWingedEmblem(ctx, type, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * r * 0.42, cy + r * 0.08);
    ctx.quadraticCurveTo(cx + s * r * 1.05, cy - r * 0.2, cx + s * r * 1.38, cy - r * 0.56);
    ctx.quadraticCurveTo(cx + s * r * 1.15, cy - r * 0.02, cx + s * r * 1.08, cy + r * 0.06);
    ctx.quadraticCurveTo(cx + s * r * 1.02, cy + r * 0.24, cx + s * r * 0.84, cy + r * 0.22);
    ctx.quadraticCurveTo(cx + s * r * 0.72, cy + r * 0.44, cx + s * r * 0.45, cy + r * 0.34);
    ctx.closePath();
    ctx.fill();
  }
  makeEmblemPath(ctx, type, cx, cy, r);
  ctx.fill();
  if (type === 'beast') {
    for (const [ox, oy] of [[-0.78, -0.52], [-0.29, -0.9], [0.29, -0.9], [0.78, -0.52]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r, r * 0.21, r * 0.28, ox * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function makeWoodTexture(baseHex, grainHex, rx = 2, ry = 1, planks = 6) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorCss(baseHex);
  ctx.fillRect(0, 0, 256, 256);
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    ctx.fillStyle = shadeHex(baseHex, 0.9 + ((p * 37) % 15) * 0.015);
    ctx.fillRect(0, y0, 256, ph - 1);
    ctx.strokeStyle = colorCss(grainHex);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = 0.2 + (i % 3) * 0.08;
      ctx.beginPath();
      const sy = y0 + 3 + ((i * 7 + p * 5) % Math.max(4, Math.floor(ph - 6)));
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(85, sy + Math.sin(i + p) * 4, 170, sy - Math.cos(i) * 4, 256, sy);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = shadeHex(grainHex, 0.6);
    ctx.fillRect(0, y0 + ph - 2, 256, 2);
  }
  ctx.globalAlpha = 1;
  return configureTexture(c, rx, ry);
}

function makePlasterTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d7c7ae';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41) % 256;
    const r = 10 + (i % 5) * 7;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 108, 78, 0.10)' : 'rgba(248, 238, 218, 0.12)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(62,46,30,0.16)');
  grad.addColorStop(0.18, 'rgba(0,0,0,0)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(62,46,30,0.20)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return configureTexture(c, 2, 1);
}

function makeStoneWallTexture(rx = 3, ry = 1.5) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e5256';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 6, rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4, cw = 256 / cols, off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 0.88 + (((r * 19 + col * 31) & 15) / 15) * 0.2;
      const x = col * cw + off + 2, y = r * rh + 2, w = cw - 4, h = rh - 4;
      ctx.fillStyle = shadeHex(0x9a9b99, shade);
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,248,236,0.14)';
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(28,30,32,0.28)';
      ctx.fillRect(x, y + h - 3, w, 3);
    }
  }
  return configureTexture(c, rx, ry);
}

function makeRoofShingleTexture(baseHex, trimHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = shadeHex(baseHex, 0.5);
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8, cols = 8, rh = 256 / rows, cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off, y = r * rh;
      const tone = 0.65 + (((r * 23 + col * 17) & 15) / 15) * 0.28;
      ctx.fillStyle = shadeHex(baseHex, tone);
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + cw - 1, y);
      ctx.lineTo(x + cw - 1, y + rh * 0.7);
      ctx.quadraticCurveTo(x + cw / 2, y + rh + 4, x + 1, y + rh * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.34)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = shadeHex(trimHex, 0.5);
      ctx.globalAlpha = 0.12;
      ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + cw - 3, y + 3); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  return configureTexture(c, 5, 3);
}

// Pedras de piso medievais ricas e contrastadas (sem aspecto lavado!)
function makeFlagstoneTexture(baseHex, groutHex, rx = 8, ry = 6) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorCss(groutHex);
  ctx.fillRect(0, 0, 256, 256);
  const cols = 4, rows = 4, cw = 256 / cols, ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let col = -1; col <= cols; col++) {
      const shade = 0.85 + (((r * 13 + col * 29) & 15) / 15) * 0.24;
      const x = col * cw + off + 3, y = r * ch + 3;
      const w = cw - 6, h = ch - 6;
      ctx.fillStyle = shadeHex(baseHex, shade);
      ctx.fillRect(x, y, w, h);
      // Chanfro sutil para dar relevo realista
      ctx.fillStyle = 'rgba(255,244,224,0.14)';
      ctx.fillRect(x, y, w, 3);
      ctx.fillRect(x, y, 3, h);
      ctx.fillStyle = 'rgba(30,24,18,0.26)';
      ctx.fillRect(x, y + h - 4, w, 4);
      ctx.fillRect(x + w - 4, y, 4, h);
      // Grão sutil na pedra
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = s % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(x + 6 + ((r * 17 + col * 11 + s * 19) % Math.max(8, w - 18)), y + 8 + ((s * 23 + r * 7) % Math.max(8, h - 18)), 10, 6);
      }
    }
  }
  return configureTexture(c, rx, ry);
}

function makeStainedWindowTexture(valley) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#4499d4');
  grad.addColorStop(0.55, '#9edbff');
  grad.addColorStop(0.85, '#dff3ff');
  grad.addColorStop(1, '#ffe8ba');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  ctx.fillStyle = 'rgba(46, 98, 138, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 300); ctx.lineTo(50, 248); ctx.lineTo(105, 282);
  ctx.lineTo(165, 218); ctx.lineTo(220, 270); ctx.lineTo(256, 242);
  ctx.lineTo(256, 384); ctx.lineTo(0, 384);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = shadeHex(valley.banner, 0.72);
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 0, 22, 384);
  ctx.fillRect(234, 0, 22, 384);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#2d2219';
  ctx.lineWidth = 6;
  for (let x = 64; x < 256; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 384); ctx.stroke(); }
  for (let y = 64; y < 384; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(38,28,20,0.52)';
  for (let y = 0; y < 384; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y); ctx.lineTo(x + 64, y + 32);
      ctx.lineTo(x + 32, y + 64); ctx.lineTo(x, y + 32);
      ctx.closePath(); ctx.stroke();
    }
  }
  return configureTexture(c);
}

function makePaintingTexture(valley) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 192;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#3b6d9e');
  sky.addColorStop(0.6, '#c9ae85');
  sky.addColorStop(1, '#e6b873');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#fff0bf';
  ctx.beginPath(); ctx.arc(192, 54, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#505e70';
  ctx.beginPath();
  ctx.moveTo(0, 128); ctx.lineTo(48, 72); ctx.lineTo(95, 112);
  ctx.lineTo(148, 60); ctx.lineTo(205, 108); ctx.lineTo(256, 82);
  ctx.lineTo(256, 192); ctx.lineTo(0, 192);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shadeHex(valley.banner, 0.58);
  ctx.beginPath();
  ctx.moveTo(0, 150); ctx.quadraticCurveTo(95, 118, 175, 148);
  ctx.quadraticCurveTo(222, 160, 256, 134);
  ctx.lineTo(256, 192); ctx.lineTo(0, 192);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#36261d';
  ctx.fillRect(108, 86, 16, 46);
  ctx.beginPath(); ctx.moveTo(104, 86); ctx.lineTo(116, 68); ctx.lineTo(128, 86);
  ctx.closePath(); ctx.fill();
  return configureTexture(c);
}

// Estandarte profundo e majestoso (cores ricas para NÃO estourar sob a luz do dia!)
function makeBannerTexture(valley, withTitle = false) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 480;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 320, 480);

  const gold = shadeHex(valley.trim, 0.85);
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(312, 0); ctx.lineTo(312, 388);
  ctx.lineTo(160, 470); ctx.lineTo(8, 388);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, 470);
  grad.addColorStop(0, shadeHex(valley.banner, 0.66));
  grad.addColorStop(0.55, shadeHex(valley.banner, 0.52));
  grad.addColorStop(1, shadeHex(valley.banner, 0.36));
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let y = 8; y < 460; y += 8) {
    ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(310, y); ctx.stroke();
  }

  ctx.strokeStyle = gold;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(22, 14); ctx.lineTo(298, 14); ctx.lineTo(298, 378);
  ctx.lineTo(160, 452); ctx.lineTo(22, 378);
  ctx.closePath(); ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 28); ctx.lineTo(284, 28); ctx.lineTo(284, 368);
  ctx.lineTo(160, 434); ctx.lineTo(36, 368);
  ctx.closePath(); ctx.stroke();

  drawWingedEmblem(ctx, valley.emblem, 160, withTitle ? 162 : 208, withTitle ? 72 : 88, gold);

  if (withTitle) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const parts = valley.guildName.split(' ');
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    if (parts.length >= 2) {
      ctx.fillStyle = '#f5e4bc';
      ctx.font = 'bold 42px Georgia, serif';
      ctx.fillText(parts[0], 160, 290);
      ctx.fillStyle = '#e7c677';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText(parts.slice(1).join(' '), 160, 342);
    } else {
      ctx.fillStyle = '#f5e4bc';
      ctx.font = 'bold 42px Georgia, serif';
      ctx.fillText(valley.guildName, 160, 316);
    }
    ctx.shadowBlur = 0;
  }

  return configureTexture(c);
}

// Tapete denso, petrol-teal profundo e ouro antigo
function makeCarpetTexture(valley) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 640;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(160, 320, 35, 160, 320, 380);
  grad.addColorStop(0, shadeHex(valley.carpet, 0.62));
  grad.addColorStop(1, shadeHex(valley.carpet, 0.36));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 640);

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 640; i += 6) {
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(320, i); ctx.stroke();
  }

  const gold = shadeHex(valley.trim, 0.78);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 284, 604);
  ctx.lineWidth = 4;
  ctx.strokeRect(38, 38, 244, 564);

  for (const [cx, cy] of [[42, 42], [278, 42], [42, 598], [278, 598]]) {
    ctx.fillStyle = gold;
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.88;
  drawWingedEmblem(ctx, valley.emblem, 160, 320, 74, gold);
  ctx.globalAlpha = 1;
  return configureTexture(c);
}

function makeNoticeBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 448; c.height = 280;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#472c18';
  ctx.fillRect(0, 0, 448, 280);
  for (let y = 0; y < 280; y += 56) {
    ctx.fillStyle = y % 112 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,210,150,0.04)';
    ctx.fillRect(0, y, 448, 54);
    ctx.fillStyle = 'rgba(15,8,4,0.45)';
    ctx.fillRect(0, y + 54, 448, 2);
  }
  const notes = [
    { x: 24, y: 26, w: 96, h: 118, rot: -0.06, icon: 'boar' },
    { x: 146, y: 18, w: 118, h: 140, rot: 0.04, icon: 'imp' },
    { x: 294, y: 28, w: 110, h: 110, rot: -0.03, icon: 'herb' },
    { x: 64, y: 158, w: 122, h: 96, rot: 0.03, icon: 'herb' },
    { x: 214, y: 164, w: 126, h: 92, rot: -0.05, icon: 'peak' },
    { x: 356, y: 152, w: 72, h: 100, rot: 0.06, icon: 'text' }
  ];
  for (const n of notes) {
    ctx.save();
    ctx.translate(n.x + n.w / 2, n.y + n.h / 2);
    ctx.rotate(n.rot);
    ctx.fillStyle = 'rgba(12,6,2,0.45)';
    ctx.fillRect(-n.w / 2 + 4, -n.h / 2 + 5, n.w, n.h);
    const pg = ctx.createLinearGradient(0, -n.h / 2, 0, n.h / 2);
    pg.addColorStop(0, '#d8c399');
    pg.addColorStop(1, '#baa072');
    ctx.fillStyle = pg;
    ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
    ctx.fillStyle = '#472e19';
    ctx.fillRect(-n.w / 2 + 12, -n.h / 2 + 16, n.w - 24, 5);
    ctx.fillStyle = '#6a4b2f';
    ctx.fillRect(-n.w / 2 + 12, n.h / 2 - 22, n.w - 28, 3);
    ctx.fillRect(-n.w / 2 + 12, n.h / 2 - 14, n.w - 38, 3);
    ctx.fillStyle = '#3f2918';
    if (n.icon === 'boar' || n.icon === 'imp') {
      ctx.beginPath(); ctx.arc(0, -2, 18, 0, Math.PI * 2); ctx.fill();
      if (n.icon === 'imp') {
        ctx.beginPath();
        ctx.moveTo(-14, -14); ctx.lineTo(-22, -30); ctx.lineTo(-4, -18);
        ctx.moveTo(14, -14); ctx.lineTo(22, -30); ctx.lineTo(4, -18);
        ctx.fill();
      }
    } else if (n.icon === 'peak') {
      ctx.beginPath();
      ctx.moveTo(-28, 16); ctx.lineTo(-6, -18); ctx.lineTo(12, 6); ctx.lineTo(28, -10); ctx.lineTo(36, 16);
      ctx.closePath(); ctx.fill();
    } else if (n.icon === 'herb') {
      ctx.strokeStyle = '#3e5427'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -18); ctx.stroke();
      ctx.fillStyle = '#4c672f';
      ctx.beginPath(); ctx.ellipse(-10, -4, 9, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, 4, 9, 4, 0.5, 0, Math.PI * 2); ctx.fill();
    } else {
      for (let i = 0; i < 4; i++) ctx.fillRect(-n.w / 2 + 12, -16 + i * 10, n.w - 26, 3);
    }
    ctx.fillStyle = '#9c241e';
    ctx.beginPath(); ctx.arc(0, -n.h / 2 + 7, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  return configureTexture(c);
}

function makeGuildSignTexture(valley) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 112);
  bg.addColorStop(0, '#332115'); bg.addColorStop(1, '#1d120b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 112);
  const gold = shadeHex(valley.trim, 0.85);
  ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.strokeRect(8, 8, 496, 96);
  ctx.lineWidth = 2; ctx.strokeRect(18, 18, 476, 76);
  ctx.fillStyle = gold;
  for (const [rx, ry] of [[24, 24], [488, 24], [24, 88], [488, 88]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
  }
  drawWingedEmblem(ctx, valley.emblem, 58, 56, 18, gold);
  drawWingedEmblem(ctx, valley.emblem, 454, 56, 18, gold);
  ctx.fillStyle = '#f2e0b4';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 6;
  ctx.fillText(valley.guildName, 256, 58);
  ctx.shadowBlur = 0;
  return configureTexture(c);
}

function makeLedgerTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bfa67a';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = 'rgba(68,46,24,0.45)';
  ctx.fillRect(126, 0, 4, 160);
  ctx.fillStyle = '#3f2a16';
  for (let p = 0; p < 2; p++) {
    const ox = p * 128 + 16;
    for (let y = 20; y < 140; y += 14) {
      ctx.fillRect(ox, y, 92 - ((y * 7 + p * 13) % 24), 4);
    }
  }
  ctx.fillStyle = '#9c241e';
  ctx.beginPath(); ctx.arc(212, 128, 10, 0, Math.PI * 2); ctx.fill();
  return configureTexture(c);
}

function makeReceptionistFaceTexture(blink = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const skin = ctx.createRadialGradient(256, 250, 30, 256, 256, 256);
  skin.addColorStop(0, '#f5cfb5');
  skin.addColorStop(0.65, '#e8b899');
  skin.addColorStop(1, '#d19878');
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 512, 512);

  for (const sx of [162, 350]) {
    const b = ctx.createRadialGradient(sx, 304, 4, sx, 304, 44);
    b.addColorStop(0, 'rgba(218, 96, 86, 0.44)');
    b.addColorStop(1, 'rgba(218, 96, 86, 0)');
    ctx.fillStyle = b;
    ctx.beginPath(); ctx.arc(sx, 304, 44, 0, Math.PI * 2); ctx.fill();
  }

  ctx.strokeStyle = '#602b14';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(138, 198); ctx.quadraticCurveTo(182, 174, 222, 196); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(290, 196); ctx.quadraticCurveTo(330, 174, 374, 198); ctx.stroke();

  for (const [ex, dir] of [[182, -1], [330, 1]]) {
    if (blink) {
      ctx.strokeStyle = '#24140e';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(ex - 38, 252); ctx.quadraticCurveTo(ex, 268, ex + 38, 252); ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff6ef';
    ctx.beginPath(); ctx.ellipse(ex, 250, 36, 40, 0, 0, Math.PI * 2); ctx.fill();
    const iris = ctx.createLinearGradient(ex, 214, ex, 286);
    iris.addColorStop(0, '#0f3d3e');
    iris.addColorStop(0.45, '#1f8a7d');
    iris.addColorStop(1, '#68d4b6');
    ctx.fillStyle = iris;
    ctx.beginPath(); ctx.ellipse(ex, 254, 25, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0e1d1f';
    ctx.beginPath(); ctx.ellipse(ex, 254, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex - 8 * dir, 238, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + 9 * dir, 266, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1f120d';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(ex, 252, 39, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(155, 96, 68, 0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(254, 278); ctx.quadraticCurveTo(246, 302, 256, 307); ctx.stroke();

  ctx.strokeStyle = '#a6443a';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(212, 344); ctx.quadraticCurveTo(256, 386, 300, 344); ctx.stroke();
  ctx.fillStyle = 'rgba(208, 96, 88, 0.38)';
  ctx.beginPath(); ctx.ellipse(256, 360, 29, 13, 0, 0, Math.PI); ctx.fill();

  return configureTexture(c);
}

// --- Props compostos ---

function makePottedPlant(woodMat, goldMat, foliageMat, flowerMat, scale = 1, withFlowers = true) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.27, 0.56, 10), woodMat);
  pot.position.y = 0.28;
  pot.castShadow = true; pot.receiveShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.042, 7, 14), goldMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.54;
  g.add(rim);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0x332013, roughness: 0.95 })
  );
  soil.position.y = 0.54;
  g.add(soil);
  const leafGeo = new THREE.PlaneGeometry(0.38, 0.56);
  const dblLeafMat = foliageMat.clone();
  dblLeafMat.side = THREE.DoubleSide;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.2;
    const tilt = 0.35 + (i % 3) * 0.26;
    const leaf = new THREE.Mesh(leafGeo, dblLeafMat);
    leaf.position.set(Math.cos(a) * 0.16, 0.78 + (i % 2) * 0.08, Math.sin(a) * 0.16);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = tilt;
    g.add(leaf);
  }
  if (withFlowers) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = 0.12 + (i % 3) * 0.08;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), flowerMat);
      fl.position.set(Math.cos(a) * r, 1.03 + (i % 2) * 0.14, Math.sin(a) * r);
      g.add(fl);
    }
  }
  return g;
}

function makeBarrel(woodMat, ironMat, scale = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), woodMat);
  body.position.y = 0.525;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const bulge = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.55, 12), woodMat);
  bulge.position.y = 0.525;
  g.add(bulge);
  for (const hy of [0.22, 0.83]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.03, 6, 16), ironMat);
    hoop.rotation.x = Math.PI / 2; hoop.position.y = hy;
    g.add(hoop);
  }
  return g;
}

function makeCrate(woodMat, woodDarkMat, size = 0.82) {
  const g = new THREE.Group();
  const rimH = 0.085;
  // Corpo interno ligeiramente recuado na vertical para evitar Z-fighting com as faixas de topo/base.
  const box = new THREE.Mesh(new THREE.BoxGeometry(size, size - 0.02, size), woodMat);
  box.position.y = size / 2;
  box.castShadow = true; box.receiveShadow = true;
  g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(size - 0.04, 0.03, size - 0.04), woodMat);
  lid.position.y = size - 0.015;
  lid.receiveShadow = true;
  g.add(lid);
  for (const y of [rimH / 2, size - rimH / 2 - 0.008]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(size + 0.05, rimH, size + 0.05), woodDarkMat);
    band.position.y = y;
    band.castShadow = true; band.receiveShadow = true;
    g.add(band);
  }
  const midH = size - rimH * 2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const batten = new THREE.Mesh(new THREE.BoxGeometry(0.065, midH, 0.065), woodDarkMat);
      batten.position.set(sx * (size * 0.5 + 0.004), size / 2, sz * (size * 0.5 + 0.004));
      g.add(batten);
    }
  }
  return g;
}

function makeCageLantern(ironMat, glowMat, scale = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 6), ironMat);
  base.position.y = 0.03;
  g.add(base);
  const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.26, 6), glowMat);
  flame.position.y = 0.19;
  g.add(flame);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.3, 0.022), ironMat);
    bar.position.set(Math.cos(a) * 0.125, 0.2, Math.sin(a) * 0.125);
    g.add(bar);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), ironMat);
  cap.position.y = 0.39;
  g.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10), ironMat);
  ring.position.y = 0.48;
  g.add(ring);
  return g;
}

function makeIvyGarland(length, count, mat) {
  const g = new THREE.Group();
  const leafGeo = new THREE.PlaneGeometry(0.24, 0.34);
  const dMat = mat.clone();
  dMat.side = THREE.DoubleSide;
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const leaf = new THREE.Mesh(leafGeo, dMat);
    const side = i % 2 === 0 ? 1 : -1;
    leaf.position.set(side * 0.1 + Math.sin(i * 1.9) * 0.06, -t * length, Math.cos(i * 2.3) * 0.08);
    leaf.rotation.set(0.35 + (i % 3) * 0.12, side * 0.55 + Math.sin(i) * 0.4, side * 0.4);
    leaf.scale.setScalar(0.8 + (1 - t) * 0.4);
    g.add(leaf);
  }
  return g;
}

// --- Visual refinado da atendente (xale aberto nos ombros + blusa creme + rosto expressivo + trança + aljava) ---
function attachStylizedReceptionistOutfit(model, wrap, valleyBannerColor, valleyGoldColor) {
  let headBone = null;
  let spineBone = null;
  model.traverse((o) => {
    if (o.isMesh) {
      if (/Head_Hood/i.test(o.name)) {
        o.visible = false;
      } else if (o.material?.color) {
        // Harmoniza levemente o tom da armadura para não estourar sob o sol
        o.material = o.material.clone();
        o.material.color.setHex(0xd4c6b4);
      }
    }
    if (!headBone && o.isBone && /^Head$/i.test(o.name)) headBone = o;
    if (!spineBone && o.isBone && /^spine_03$/i.test(o.name)) spineBone = o;
  });

  wrap.updateMatrixWorld(true);
  const wrapWorldQuat = wrap.getWorldQuaternion(new THREE.Quaternion());

  const capeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(valleyBannerColor).multiplyScalar(0.62),
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(valleyGoldColor).multiplyScalar(0.8),
    roughness: 0.48,
    metalness: 0.62
  });
  const blouseMat = new THREE.MeshStandardMaterial({
    color: 0xd6c6ad,
    roughness: 0.96,
    metalness: 0.0
  });

  if (spineBone) {
    const spineAnchor = new THREE.Group();
    const sWorldQ = spineBone.getWorldQuaternion(new THREE.Quaternion());
    spineAnchor.quaternion.copy(sWorldQ.clone().invert().multiply(wrapWorldQuat));
    spineBone.add(spineAnchor);

    // Xale/manto ABERTO na frente ajustado aos ombros sem atravessar as ombreiras
    const shawl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.215, 0.14, 16, 1, true, Math.PI * 0.26, Math.PI * 1.48),
      capeMat
    );
    shawl.scale.set(1.04, 1, 0.8);
    shawl.position.set(0, 0.082, -0.025);
    shawl.castShadow = true;
    spineAnchor.add(shawl);

    const trimArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.008, 6, 18, Math.PI * 1.48),
      trimMat
    );
    trimArc.scale.set(1.04, 0.8, 1);
    trimArc.rotation.x = Math.PI / 2;
    trimArc.rotation.z = Math.PI * 0.74;
    trimArc.position.set(0, 0.015, -0.025);
    spineAnchor.add(trimArc);

    const hoodFold = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.028, 8, 16, Math.PI * 1.15),
      capeMat
    );
    hoodFold.rotation.x = Math.PI / 2 + 0.2;
    hoodFold.rotation.z = Math.PI * 0.92;
    hoodFold.position.set(0, 0.155, -0.048);
    spineAnchor.add(hoodFold);

    // Blusa fosca creme em V + broche discreto sem reflexo estourado
    const blouse = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.105, 6), blouseMat);
    blouse.rotation.x = Math.PI;
    blouse.scale.set(1.05, 1, 0.44);
    blouse.position.set(0, 0.095, 0.098);
    spineAnchor.add(blouse);

    const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), trimMat);
    brooch.scale.set(0.85, 1.2, 0.36);
    brooch.position.set(0, 0.108, 0.118);
    spineAnchor.add(brooch);

    // Capa curta caída atrás das costas
    const backCape = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.025), capeMat);
    backCape.position.set(0, -0.13, -0.145);
    backCape.rotation.x = 0.08;
    spineAnchor.add(backCape);

    // Aljava com flechas sobre o ombro (evocando o conceito)
    const quiver = new THREE.Group();
    quiver.position.set(-0.17, 0.17, -0.14);
    quiver.rotation.set(0.14, 0, 0.34);
    const qBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.035, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x4f2c17, roughness: 0.78 })
    );
    quiver.add(qBody);
    const qRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 6, 10), trimMat);
    qRim.rotation.x = Math.PI / 2; qRim.position.y = 0.16;
    quiver.add(qRim);
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0xbfa068, roughness: 0.7 });
    const fletchMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.85 });
    for (const [ax, az, tilt] of [[-0.017, 0.008, -0.06], [0, -0.012, 0.02], [0.018, 0.006, 0.08]]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.26, 5), shaftMat);
      shaft.position.set(ax, 0.23, az); shaft.rotation.z = tilt;
      quiver.add(shaft);
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.07, 3), fletchMat);
      fletch.position.set(ax, 0.36, az); fletch.rotation.z = tilt;
      quiver.add(fletch);
    }
    spineAnchor.add(quiver);
  }

  let headAnchor = null;
  const faceTex = makeReceptionistFaceTexture(false);
  const faceBlinkTex = makeReceptionistFaceTexture(true);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 });

  if (headBone) {
    headAnchor = new THREE.Group();
    const hWorldQ = headBone.getWorldQuaternion(new THREE.Quaternion());
    headAnchor.quaternion.copy(hWorldQ.clone().invert().multiply(wrapWorldQuat));
    headAnchor.scale.setScalar(1.22); // Proporção estilizada um pouco mais expressiva!
    headBone.add(headAnchor);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b899, roughness: 0.68, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x8a3d1f, roughness: 0.58, metalness: 0.05 });
    const hairHiMat = new THREE.MeshStandardMaterial({ color: 0xaa532b, roughness: 0.52, metalness: 0.05 });

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.14, 10), skinMat);
    neck.position.set(0, 0.01, 0);
    headAnchor.add(neck);

    const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 16), skinMat);
    headBase.scale.set(0.95, 1.09, 0.96);
    headBase.position.set(0, 0.145, 0.01);
    headBase.castShadow = true;
    headAnchor.add(headBase);

    // Calota frontal com rosto pintado diretamente para +Z (sem rotação extra!)
    const facePatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.1205, 24, 18, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.18, Math.PI * 0.64),
      faceMat
    );
    facePatch.scale.set(0.955, 1.095, 0.955);
    facePatch.position.set(0, 0.145, 0.01);
    headAnchor.add(facePatch);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), skinMat);
    nose.scale.set(0.9, 0.85, 1.15);
    nose.position.set(0, 0.132, 0.122);
    headAnchor.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
      ear.scale.set(0.55, 1.1, 0.7);
      ear.position.set(s * 0.108, 0.135, -0.005);
      headAnchor.add(ear);
    }

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.134, 18, 14), hairMat);
    crown.scale.set(1.04, 1.06, 1.06);
    crown.position.set(0, 0.172, -0.012);
    crown.castShadow = true;
    headAnchor.add(crown);

    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.106, 0.19, 12), hairMat);
    backHair.scale.set(1.04, 1, 0.78);
    backHair.position.set(0, 0.08, -0.062);
    headAnchor.add(backHair);

    for (const s of [-1, 1]) {
      const bang = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), hairHiMat);
      bang.scale.set(1.08, 0.58, 0.62);
      bang.position.set(s * 0.048, 0.222, 0.082);
      bang.rotation.z = s * -0.4;
      headAnchor.add(bang);

      const sideLock = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.02, 0.22, 8), hairMat);
      sideLock.position.set(s * 0.102, 0.112, 0.038);
      sideLock.rotation.z = s * 0.12;
      sideLock.rotation.x = 0.08;
      headAnchor.add(sideLock);
    }

    // Trança grossa charmosa sobre o ombro direito
    const braid = new THREE.Group();
    braid.position.set(0.11, 0.078, 0.048);
    braid.rotation.set(0.24, 0, -0.14);
    for (let i = 0; i < 6; i++) {
      const r = 0.027 - i * 0.0024;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), i % 2 === 0 ? hairMat : hairHiMat);
      bead.scale.set(1, 0.9, 0.85);
      bead.position.set(i % 2 === 0 ? -0.004 : 0.004, -i * 0.036, 0);
      braid.add(bead);
    }
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0055, 6, 10), trimMat);
    hairTie.rotation.x = Math.PI / 2; hairTie.position.y = -0.205;
    braid.add(hairTie);
    headAnchor.add(braid);

    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.008, 6, 20, Math.PI * 0.95), trimMat);
    circlet.rotation.x = Math.PI / 2 - 0.16;
    circlet.rotation.z = Math.PI * 0.025;
    circlet.position.set(0, 0.248, 0.018);
    headAnchor.add(circlet);
  }

  return {
    capeMat,
    trimMat,
    headAnchor,
    headRestQuat: headAnchor ? headAnchor.quaternion.clone() : null,
    faceMat,
    faceTex,
    faceBlinkTex
  };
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
  const valleyBoxes = [];
  const valleyCircles = [];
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
  function addValleyBoxCollider(lx, lz, halfW, halfD, height = 6) {
    const b = { x: GUILD_CENTER.x + lx, z: GUILD_CENTER.z + lz, halfW, halfD, height };
    world.groundBoxes.push(b);
    valleyBoxes.push(b);
  }
  function addValleyCircleCollider(lx, lz, radius, height = 3) {
    const c = { x: GUILD_CENTER.x + lx, z: GUILD_CENTER.z + lz, radius, height };
    world.groundCircles.push(c);
    valleyCircles.push(c);
  }
  function clearValleyColliders() {
    if (valleyBoxes.length) {
      world.groundBoxes = world.groundBoxes.filter((b) => !valleyBoxes.includes(b));
      valleyBoxes.length = 0;
    }
    if (valleyCircles.length) {
      world.groundCircles = world.groundCircles.filter((c) => !valleyCircles.includes(c));
      valleyCircles.length = 0;
    }
  }

  // --- Texturas procedurais base (calibradas para luz solar forte sem estourar!) ---
  const plazaTex = makeFlagstoneTexture(0xb0a89b, 0x69635a, 10, 8);
  const floorTex = makeFlagstoneTexture(0x988e80, 0x524a40, 8, 6);
  const plasterTex = makePlasterTexture();
  const stoneTex = makeStoneWallTexture(3, 1.5);
  const stoneColTex = makeStoneWallTexture(1, 2.5);
  const woodTex = makeWoodTexture(0x5a361d, 0x2c170b, 2, 1, 5);
  const woodDarkTex = makeWoodTexture(0x361f11, 0x180d06, 1, 1, 4);
  const woodLightTex = makeWoodTexture(0x7a4b29, 0x452712, 2, 1, 6);
  const boardTex = makeNoticeBoardTexture();
  const ledgerTex = makeLedgerTexture();

  // --- Materiais ---
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: plazaTex, roughness: 0.9, metalness: 0.03,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
  });
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd2, map: plazaTex, roughness: 0.9, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: floorTex, roughness: 0.86, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });
  const thresholdMat = new THREE.MeshStandardMaterial({
    color: 0xbcb3a4, map: stoneTex, roughness: 0.85, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.94, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: plasterTex, roughness: 0.92, metalness: 0.01 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneTex, roughness: 0.86, metalness: 0.05 });
  const stoneColMat = new THREE.MeshStandardMaterial({ color: 0xded8ce, map: stoneColTex, roughness: 0.84, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodTex, roughness: 0.78, metalness: 0.04 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodDarkTex, roughness: 0.8, metalness: 0.06 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodLightTex, roughness: 0.7, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc29b48, roughness: 0.32, metalness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3439, roughness: 0.5, metalness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xbac4cf, roughness: 0.28, metalness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.1 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.88, alphaTest: 0.45, side: THREE.DoubleSide
  });
  const bigBannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.88, alphaTest: 0.45, side: THREE.DoubleSide
  });
  const runnerSolidMat = new THREE.MeshStandardMaterial({ color: 0x164a56, roughness: 0.9 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xdff5ff, emissive: 0x7ac7ed, emissiveIntensity: 0.48, roughness: 0.22, metalness: 0.08
  });
  const paintingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.04 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a, emissive: 0xff8c20, emissiveIntensity: 1.35, roughness: 0.24
  });
  const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.1 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: boardTex, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b803f, roughness: 0.84 });
  const ivyMat = new THREE.MeshStandardMaterial({ color: 0x3f8a39, roughness: 0.8 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0x865ce0, roughness: 0.78 });
  const whiteFlowerMat = new THREE.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.74 });

  const W = GUILD_WIDTH;
  const D = GUILD_DEPTH;
  const H = 7.2;
  const wallT = 0.72;

  // --- Piso 100% rente ao GROUND_Y (ZERO afundamento de botas e ZERO Z-fighting!) ---
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(40, 32), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.005, 11.5);
  plaza.receiveShadow = true;
  root.add(plaza);

  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 22), roadMat);
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.set(0, 0.008, D / 2 + 11.0);
  walkway.receiveShadow = true;
  root.add(walkway);

  const northRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 48), roadMat);
  northRoad.rotation.x = -Math.PI / 2;
  northRoad.position.set(0, 0.007, -D / 2 - 24.0);
  northRoad.receiveShadow = true;
  root.add(northRoad);

  const interiorFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.set(0, 0.012, 0);
  interiorFloor.receiveShadow = true;
  root.add(interiorFloor);

  // Soleira de pedra discreta exatamente na porta aberta
  const threshold = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.3), thresholdMat);
  threshold.rotation.x = -Math.PI / 2;
  threshold.position.set(0, 0.015, D / 2);
  threshold.receiveShadow = true;
  root.add(threshold);

  // Tapete elemental central (apenas 2cm acima de GROUND_Y!)
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 9.6), carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.02, 1.45);
  carpet.receiveShadow = true;
  root.add(carpet);

  // --- Janelas góticas em arco ---
  function addArchedWindow(x, y, z, rotY, winW, winH, withFlowerBox = false) {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const rectH = winH * 0.72;
    const archR = winW * 0.5;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, rectH, 0.34), woodDarkMat);
    sideL.position.set(-winW / 2, -winH * 0.14, 0);
    wg.add(sideL);
    const sideR = sideL.clone();
    sideR.position.x = winW / 2;
    wg.add(sideR);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.45, 0.22, 0.52), stoneColMat);
    sill.position.set(0, -winH * 0.5, 0.08);
    wg.add(sill);
    const archFrame = new THREE.Mesh(new THREE.TorusGeometry(archR + 0.04, 0.12, 8, 16, Math.PI), woodDarkMat);
    archFrame.position.set(0, rectH * 0.5 - winH * 0.14, 0.02);
    wg.add(archFrame);
    const glassRect = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.12, rectH), windowGlowMat);
    glassRect.position.set(0, -winH * 0.14, 0.02);
    wg.add(glassRect);
    const glassArch = new THREE.Mesh(new THREE.CircleGeometry(archR - 0.04, 16, 0, Math.PI), windowGlowMat);
    glassArch.position.set(0, rectH * 0.5 - winH * 0.14, 0.02);
    wg.add(glassArch);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, rectH + archR - 0.08, 0.1), woodDarkMat);
    midBar.position.set(0, archR * 0.4 - winH * 0.14, 0.03);
    wg.add(midBar);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.1, 0.08, 0.1), woodDarkMat);
    hBar.position.set(0, -winH * 0.14, 0.03);
    wg.add(hBar);
    if (withFlowerBox) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.28, 0.4), woodMat);
      box.position.set(0, -winH * 0.5 - 0.19, 0.34);
      box.castShadow = true; box.receiveShadow = true;
      wg.add(box);
      const boxRim = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.2, 0.055, 0.46), woodDarkMat);
      boxRim.position.set(0, -winH * 0.5 - 0.04, 0.34);
      wg.add(boxRim);
      const dblFoliage = foliageMat.clone();
      dblFoliage.side = THREE.DoubleSide;
      const leafGeo = new THREE.PlaneGeometry(0.28, 0.38);
      for (let i = -3; i <= 3; i++) {
        const bx = i * (winW * 0.125);
        for (let l = 0; l < 3; l++) {
          const leaf = new THREE.Mesh(leafGeo, dblFoliage);
          const a = (l / 3) * Math.PI * 2 + i * 0.7;
          leaf.position.set(bx + Math.cos(a) * 0.08, -winH * 0.5 + 0.1 + (l % 2) * 0.06, 0.34 + Math.sin(a) * 0.08);
          leaf.rotation.order = 'YXZ';
          leaf.rotation.y = a + i * 0.35;
          leaf.rotation.x = 0.45 + (l % 2) * 0.25;
          wg.add(leaf);
        }
        if (Math.abs(i) % 2 === 1 || i === 0) {
          const fMat = i === 0 ? whiteFlowerMat : flowerMat;
          for (let f = 0; f < 2; f++) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 6, 5), fMat);
            fl.position.set(bx + (f === 0 ? -0.05 : 0.06), -winH * 0.5 + 0.2 + f * 0.055, 0.36 + (f === 0 ? 0.07 : -0.04));
            wg.add(fl);
          }
        }
      }
    }
    root.add(wg);
  }

  // --- Parede traseira com lambris de madeira + pilastras de pedra ---
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, wallT), plasterMat);
  backWall.position.set(0, H / 2, -D / 2);
  backWall.castShadow = true; backWall.receiveShadow = true;
  root.add(backWall);
  addBoxCollider(0, -D / 2, W / 2, wallT / 2 + 0.18, H);

  const backBase = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 1.38, wallT + 0.24), stoneMat);
  backBase.position.set(0, 0.69, -D / 2);
  backBase.receiveShadow = true;
  root.add(backBase);

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 5.5, 0.2), woodDarkMat);
  backPanel.position.set(0, 2.75, -D / 2 + 0.42);
  root.add(backPanel);
  for (let px = -2.2; px <= 2.2; px += 1.1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.0, 0.24), woodMat);
    slat.position.set(px, 2.75, -D / 2 + 0.46);
    root.add(slat);
  }

  for (const s of [-1, 1]) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(1.15, H - 0.25, 1.15), stoneColMat);
    bp.position.set(s * 7.25, (H - 0.25) / 2, -D / 2 + 0.72);
    bp.castShadow = true; bp.receiveShadow = true;
    root.add(bp);
    const bCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 1.38), goldMat);
    bCap.position.set(s * 7.25, 5.7, -D / 2 + 0.72);
    root.add(bCap);
    const bBase = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.35), stoneMat);
    bBase.position.set(s * 7.25, 0.25, -D / 2 + 0.72);
    root.add(bBase);
    addBoxCollider(s * 7.25, -D / 2 + 0.72, 0.7, 0.7, H);
  }

  // --- Paredes laterais com enxaimel e janelas góticas ---
  for (const s of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, D), plasterMat);
    sideWall.position.set(s * (W / 2), H / 2, 0);
    sideWall.castShadow = true; sideWall.receiveShadow = true;
    root.add(sideWall);
    const sideBase = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.28, 1.38, D + 0.2), stoneMat);
    sideBase.position.set(s * (W / 2), 0.69, 0);
    sideBase.receiveShadow = true;
    root.add(sideBase);
    addBoxCollider(s * (W / 2), 0, wallT / 2 + 0.18, D / 2, H);

    // Viga de madeira de rodapé apoiada exatamente sobre a base de pedra (sem sobreposição/fresta!)
    const dadoBeam = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.32, 0.24, D + 0.08), woodDarkMat);
    dadoBeam.position.set(s * (W / 2), 1.5, 0);
    root.add(dadoBeam);
    for (const wy of [5.95, 6.95]) {
      const hBeam = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.18, 0.26, D + 0.08), woodDarkMat);
      hBeam.position.set(s * (W / 2), wy, 0);
      root.add(hBeam);
    }
    for (const wz of [-6.4, -2.15, 2.15, 6.4]) {
      const vBeam = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.22, H, 0.3), woodDarkMat);
      vBeam.position.set(s * (W / 2), H / 2, wz);
      root.add(vBeam);
    }
    for (const wz of [-4.25, 0, 4.25]) {
      addArchedWindow(s * (W / 2 - 0.41), 3.74, wz, s === 1 ? -Math.PI / 2 : Math.PI / 2, 2.25, 3.45, false);
      addArchedWindow(s * (W / 2 + 0.41), 3.74, wz, s === 1 ? Math.PI / 2 : -Math.PI / 2, 2.25, 3.45, true);
    }
  }

  // Raios de sol suaves entrando pelas janelas góticas da direita
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffdea0, transparent: true, opacity: 0.06,
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  for (const wz of [-4.25, 0, 4.25]) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.6), beamMat);
    ray.position.set(W / 2 - 3.3, 2.65, wz);
    ray.rotation.z = -0.8;
    root.add(ray);
  }

  // --- Parede frontal com portal em arco de pedra e enxaimel ---
  const frontSegW = (W - 7.6) / 2;
  for (const s of [-1, 1]) {
    const fWall = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, H, wallT), plasterMat);
    fWall.position.set(s * (3.8 + frontSegW / 2), H / 2, D / 2);
    fWall.castShadow = true; fWall.receiveShadow = true;
    root.add(fWall);
    const fBase = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, 1.38, wallT + 0.28), stoneMat);
    fBase.position.set(s * (3.8 + frontSegW / 2), 0.69, D / 2);
    fBase.receiveShadow = true;
    root.add(fBase);
    addBoxCollider(s * (3.8 + frontSegW / 2), D / 2, frontSegW / 2, wallT / 2 + 0.18, H);

    const fDado = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, 0.24, wallT + 0.32), woodDarkMat);
    fDado.position.set(s * (3.8 + frontSegW / 2), 1.5, D / 2);
    root.add(fDado);
    const fBeamH = new THREE.Mesh(new THREE.BoxGeometry(frontSegW + 0.12, 0.28, wallT + 0.2), woodDarkMat);
    fBeamH.position.set(s * (3.8 + frontSegW / 2), 5.95, D / 2);
    root.add(fBeamH);
    const fBrace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.0, wallT + 0.16), woodDarkMat);
    fBrace.position.set(s * 9.55, 5.2, D / 2);
    fBrace.rotation.z = s * 0.52;
    root.add(fBrace);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 5.85, 1.35), stoneColMat);
    pillar.position.set(s * 3.92, 2.925, D / 2 + 0.14);
    pillar.castShadow = true; pillar.receiveShadow = true;
    root.add(pillar);
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 1.62), stoneMat);
    pBase.position.set(s * 3.92, 0.26, D / 2 + 0.14);
    root.add(pBase);
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 1.56), goldMat);
    pCap.position.set(s * 3.92, 5.75, D / 2 + 0.14);
    root.add(pCap);
    addBoxCollider(s * 3.92, D / 2 + 0.14, 0.72, 0.82, 6.0);

    addArchedWindow(s * 7.55, 3.82, D / 2 + 0.41, 0, 2.3, 3.25, true);
    addArchedWindow(s * 7.55, 3.82, D / 2 - 0.41, Math.PI, 2.3, 3.25, false);

    for (const cz of [D / 2, -D / 2]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(1.22, H + 0.4, 1.22), stoneColMat);
      corner.position.set(s * (W / 2), (H + 0.4) / 2, cz);
      corner.castShadow = true;
      root.add(corner);
      for (let q = 0; q < 5; q++) {
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 1.38), stoneMat);
        quoin.position.set(s * (W / 2), 0.7 + q * 1.45, cz);
        root.add(quoin);
      }
      addBoxCollider(s * (W / 2), cz, 0.72, 0.72, H + 0.4);
    }
  }

  // Arco de pedra sobre o portal frontal
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const angle = Math.PI * (0.08 + t * 0.84);
    const isKey = i === 4;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(isKey ? 0.96 : 0.82, isKey ? 0.98 : 0.76, 1.28),
      isKey ? goldMat : stoneColMat
    );
    block.position.set(Math.cos(angle) * 3.95, 5.45 + Math.sin(angle) * 1.15, D / 2 + 0.16);
    block.rotation.z = angle - Math.PI / 2;
    block.castShadow = true;
    root.add(block);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.45, 1.05), woodDarkMat);
  lintel.position.set(0, 6.25, D / 2 + 0.08);
  lintel.castShadow = true;
  root.add(lintel);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 2.35), roofMat);
  awning.position.set(0, 5.88, D / 2 + 1.48);
  awning.rotation.x = 0.28;
  awning.castShadow = true; awning.receiveShadow = true;
  root.add(awning);

  for (const s of [-1, 1]) {
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 0.22), woodDarkMat);
    knee.position.set(s * 3.92, 5.15, D / 2 + 1.15);
    knee.rotation.x = 0.72;
    root.add(knee);
  }

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.38, 0.24), signMat);
  signBoard.position.set(0, 6.32, D / 2 + 0.72);
  root.add(signBoard);

  const frontIvyL = makeIvyGarland(1.8, 7, ivyMat);
  frontIvyL.position.set(-3.3, 5.75, D / 2 + 0.8);
  root.add(frontIvyL);
  const frontIvyR = makeIvyGarland(1.6, 6, ivyMat);
  frontIvyR.position.set(3.3, 5.75, D / 2 + 0.8);
  root.add(frontIvyR);

  // --- Telhado de duas águas com telhas, beiral, lucarnas, chaminé e campanário ---
  const roofSlopeW = W + 3.2;
  const roofHalfSpan = D / 2 + 2.15;
  const roofAngle = 0.48;
  const slopeLen = roofHalfSpan / Math.cos(roofAngle);
  const ridgeY = Math.sin(roofAngle) * slopeLen;
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, H + 0.12, 0);
  root.add(roofGroup);

  for (const s of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW, 0.44, slopeLen), roofMat);
    slope.position.set(0, Math.sin(roofAngle) * (slopeLen / 2) - 0.14, s * (roofHalfSpan / 2));
    slope.rotation.x = s * roofAngle;
    slope.castShadow = true; slope.receiveShadow = true;
    roofGroup.add(slope);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW + 0.16, 0.32, 0.22), woodDarkMat);
    fascia.position.set(0, -0.32, s * (roofHalfSpan - 0.08));
    roofGroup.add(fascia);
    for (let cx = -10.5; cx <= 10.5; cx += 2.1) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.55), woodDarkMat);
      tail.position.set(cx, -0.45, s * (roofHalfSpan - 0.25));
      roofGroup.add(tail);
    }

    for (const dx of [-6.8, 6.8]) {
      const dormer = new THREE.Group();
      dormer.position.set(dx, 1.55, s * 5.2);
      dormer.add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 2.2), plasterMat));
      const dRoof = new THREE.Mesh(new THREE.ConeGeometry(1.72, 1.35, 4), roofMat);
      dRoof.rotation.y = Math.PI / 4; dRoof.position.y = 1.52;
      dormer.add(dRoof);
      const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), windowGlowMat);
      dGlass.position.set(0, 0.05, s * 1.12);
      if (s === -1) dGlass.rotation.y = Math.PI;
      dormer.add(dGlass);
      roofGroup.add(dormer);
    }
  }

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW + 0.5, 0.48, 0.6), goldMat);
  ridge.position.set(0, ridgeY - 0.08, 0);
  roofGroup.add(ridge);
  for (const fx of [-roofSlopeW / 2 - 0.1, roofSlopeW / 2 + 0.1]) {
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), goldMat);
    finial.scale.set(0.65, 1.65, 0.65);
    finial.position.set(fx, ridgeY + 0.65, 0);
    roofGroup.add(finial);
  }

  // Campanário central
  const turret = new THREE.Group();
  turret.position.set(0, ridgeY - 0.2, 0);
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 1.6, 8), woodDarkMat);
  tBase.position.y = 0.8;
  turret.add(tBase);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.65, 6), woodMat);
    post.position.set(Math.cos(a) * 1.15, 2.35, Math.sin(a) * 1.15);
    turret.add(post);
  }
  const tBell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.65, 10), goldMat);
  tBell.position.y = 2.3;
  turret.add(tBell);
  const tSpire = new THREE.Mesh(new THREE.ConeGeometry(1.78, 3.2, 8), roofMat);
  tSpire.position.y = 4.65; tSpire.castShadow = true;
  turret.add(tSpire);
  const tOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
  tOrb.position.y = 6.5;
  turret.add(tOrb);
  roofGroup.add(turret);

  // Chaminé de pedra lateral
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.9, 6.2, 1.9), stoneColMat);
  chimney.position.set(-8.6, H + 2.4, -4.5); chimney.castShadow = true;
  root.add(chimney);
  const chCap = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.42, 2.45), stoneMat);
  chCap.position.set(-8.6, H + 5.6, -4.5);
  root.add(chCap);

  // Frontão frontal em enxaimel
  const gableGeo = new THREE.ConeGeometry(D / 2 + 0.6, 4.4, 4);
  gableGeo.rotateY(Math.PI / 4);
  const gable = new THREE.Mesh(gableGeo, plasterMat);
  gable.scale.set(W / (D + 0.8), 1, 0.14);
  gable.position.set(0, H + 2.05, D / 2 - 0.04);
  root.add(gable);
  for (const s of [-1, 1]) {
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 6.2, 0.36), woodDarkMat);
    gBeam.position.set(s * 2.8, H + 2.2, D / 2 + 0.36);
    gBeam.rotation.z = s * 0.92;
    root.add(gBeam);
  }

  // Brasão espada e escudo
  const crest = new THREE.Group();
  crest.position.set(0, 9.55, D / 2 + 0.78);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.0, 0.2, 6), goldMat);
  shield.rotation.x = Math.PI / 2; crest.add(shield);
  const shieldInner = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.78, 0.24, 6), roofMat);
  shieldInner.rotation.x = Math.PI / 2; crest.add(shieldInner);
  const crestSword = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, 0.12), steelMat);
  crestSword.position.z = 0.15; crest.add(crestSword);
  const crestGuard = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.16), goldMat);
  crestGuard.position.set(0, -0.36, 0.15); crest.add(crestGuard);
  root.add(crest);

  // --- Estandartes pontiagudos que balançam ---
  const swayBanners = [];
  function addHangingBanner(lx, ly, lz, bw, bh, rotY, phase, isMain = false) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, bw + 0.5, 8), goldMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(lx, ly + 0.05, lz);
    rod.rotation.y = rotY;
    root.add(rod);
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    pivot.rotation.y = rotY;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), isMain ? bigBannerMat : bannerMat);
    cloth.position.y = -bh / 2;
    pivot.add(cloth);
    root.add(pivot);
    swayBanners.push({ pivot, phase, amp: isMain ? 0.018 : 0.058 });
    return pivot;
  }

  addHangingBanner(-5.35, 5.45, D / 2 + 1.15, 1.55, 2.75, 0, -0.8);
  addHangingBanner(5.35, 5.45, D / 2 + 1.15, 1.55, 2.75, 0, 0.8);
  addHangingBanner(-7.25, 5.2, -3.5, 1.2, 2.25, 0, -1.2);
  addHangingBanner(7.25, 5.2, -3.5, 1.2, 2.25, 0, 1.2);
  addHangingBanner(W / 2 - 0.82, 5.3, 2.15, 0.95, 2.15, -Math.PI / 2, 0.4);
  addHangingBanner(W / 2 - 0.82, 5.3, -2.15, 0.95, 2.15, -Math.PI / 2, 1.5);
  // Grande estandarte central erguido com folga acima da cabeça da atendente!
  addHangingBanner(0, 6.62, -D / 2 + 0.72, 3.25, 4.35, 0, 0, true);

  const backIvyL = makeIvyGarland(2.9, 10, ivyMat);
  backIvyL.position.set(-2.15, 6.65, -D / 2 + 0.88);
  root.add(backIvyL);
  const backIvyR = makeIvyGarland(2.4, 9, ivyMat);
  backIvyR.position.set(2.15, 6.65, -D / 2 + 0.88);
  root.add(backIvyR);

  // --- Lanternas calibradas (calor aconchegante SEM estourar a cena!) ---
  const lanternLights = [];
  function addWallLantern(lx, ly, lz, bracketDir = 1) {
    const g = new THREE.Group();
    g.position.set(lx, ly, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.52), ironMat);
    arm.position.set(0, 0.46, bracketDir * -0.24);
    g.add(arm);
    const lan = makeCageLantern(ironMat, lanternGlowMat, 1.15);
    lan.position.y = -0.1;
    g.add(lan);
    root.add(g);
  }
  addWallLantern(-4.55, 4.15, D / 2 + 1.05, 1);
  addWallLantern(4.55, 4.15, D / 2 + 1.05, 1);
  addWallLantern(-7.25, 4.1, -D / 2 + 1.48, -1);
  addWallLantern(7.25, 4.1, -D / 2 + 1.48, -1);

  const clerkLight = new THREE.PointLight(0xffd59c, 3.2, 7.2, 1.75);
  clerkLight.position.set(0, 2.85, -2.85);
  root.add(clerkLight);
  lanternLights.push({ pt: clerkLight, base: 3.2, phase: 1.1 });

  // Lustre central em ferro e ouro
  const chandChain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 8), ironMat);
  chandChain.position.set(0, 6.45, 0.7);
  root.add(chandChain);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.085, 8, 22), goldMat);
  chandRing.rotation.x = Math.PI / 2; chandRing.position.set(0, 5.55, 0.7);
  root.add(chandRing);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.055, 0.055), ironMat);
    spoke.rotation.y = a;
    spoke.position.set(Math.cos(a) * 0.71, 5.55, 0.7 + Math.sin(a) * 0.71);
    root.add(spoke);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.28, 6), lanternGlowMat);
    bulb.position.set(Math.cos(a) * 1.42, 5.74, 0.7 + Math.sin(a) * 1.42);
    root.add(bulb);
  }
  const hallLight = new THREE.PointLight(0xffb45c, 9.5, 22, 1.6);
  hallLight.position.set(0, 5.05, 0.7);
  root.add(hallLight);
  lanternLights.push({ pt: hallLight, base: 9.5, phase: 0 });

  // Vigas arqueadas no teto
  for (const bz of [-4.6, 0, 4.6]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.44, 0.38), woodDarkMat);
    rafter.position.set(0, 6.85, bz);
    root.add(rafter);
    for (const s of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.35, 0.3), woodDarkMat);
      brace.position.set(s * (W / 2 - 1.25), 5.85, bz);
      brace.rotation.z = s * 0.68;
      root.add(brace);
    }
  }

  // --- Balcão Curvo Entalhado (altura 1.02m para enquadrar heroicamente a atendente!) ---
  const counterGroup = new THREE.Group();
  counterGroup.position.set(0, 0.011, -4.6);

  const counterPlinth = new THREE.Mesh(new THREE.BoxGeometry(8.35, 0.14, 1.12), woodDarkMat);
  counterPlinth.position.y = 0.07;
  counterGroup.add(counterPlinth);

  const counterMain = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.84, 1.0), woodMat);
  counterMain.position.y = 0.56;
  counterMain.castShadow = true; counterMain.receiveShadow = true;
  counterGroup.add(counterMain);

  // Painéis entalhados elegantes em relevo de nogueira (sem X laranja berrante!)
  for (const px of [-2.85, -1.45, 1.45, 2.85]) {
    const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.64, 0.06), woodDarkMat);
    frameOuter.position.set(px, 0.56, 0.51);
    counterGroup.add(frameOuter);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.07), woodMat);
    inner.position.set(px, 0.56, 0.515);
    counterGroup.add(inner);
    for (const sr of [-1, 1]) {
      const ridgeMold = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.08), woodDarkMat);
      ridgeMold.position.set(px, 0.56, 0.52);
      ridgeMold.rotation.z = sr * 1.05;
      counterGroup.add(ridgeMold);
    }
  }

  // Tampo largo quente e filete dourado fino
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.11, 1.24), woodLightMat);
  counterTop.position.y = 0.99;
  counterTop.castShadow = true; counterTop.receiveShadow = true;
  counterGroup.add(counterTop);
  const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(8.56, 0.035, 1.18), goldMat);
  counterTrim.position.y = 0.925;
  counterGroup.add(counterTrim);

  // Abas laterais anguladas formando balcão curvo (com rodapé e colisão firme)
  for (const s of [-1, 1]) {
    const wingPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 1.94), woodDarkMat);
    wingPlinth.position.set(s * 4.22, 0.07, -0.56);
    wingPlinth.rotation.y = s * -0.46;
    counterGroup.add(wingPlinth);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.84, 1.85), woodMat);
    wing.position.set(s * 4.22, 0.56, -0.56);
    wing.rotation.y = s * -0.46;
    wing.castShadow = true; wing.receiveShadow = true;
    counterGroup.add(wing);
    const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.11, 2.08), woodLightMat);
    wingTop.position.set(s * 4.22, 0.99, -0.56);
    wingTop.rotation.y = s * -0.46;
    wingTop.castShadow = true; wingTop.receiveShadow = true;
    counterGroup.add(wingTop);
  }

  // Pano frontal pontiagudo (sem esticar a ponta no topo do balcão!)
  const frontCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.92), bannerMat);
  frontCloth.position.set(0, 0.58, 0.64);
  counterGroup.add(frontCloth);
  const topCloth = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.018, 1.26), runnerSolidMat);
  topCloth.position.set(0, 1.052, 0);
  counterGroup.add(topCloth);
  for (const tx of [-0.56, 0.56]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 1.265), goldMat);
    stripe.position.set(tx, 1.053, 0);
    counterGroup.add(stripe);
  }

  // Objetos ricos e proporcionais sobre o balcão (y = 1.045)
  const deskY = 1.045;
  const deskChest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.38), woodDarkMat);
  deskChest.position.set(-2.95, deskY + 0.18, 0.04);
  counterGroup.add(deskChest);
  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.06, 0.41), goldMat);
  chestBand.position.set(-2.95, deskY + 0.2, 0.04);
  counterGroup.add(chestBand);

  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.12, 8), ironMat);
  inkwell.position.set(-1.95, deskY + 0.06, 0.16);
  counterGroup.add(inkwell);
  const quill = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.38, 5),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.72 })
  );
  quill.position.set(-1.92, deskY + 0.26, 0.12);
  quill.rotation.z = -0.32;
  counterGroup.add(quill);

  const ledger = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.045, 0.4),
    new THREE.MeshStandardMaterial({ map: ledgerTex, roughness: 0.88 })
  );
  ledger.position.set(-1.2, deskY + 0.022, 0.12);
  ledger.rotation.y = 0.08;
  counterGroup.add(ledger);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
  bell.position.set(1.12, deskY, 0.26);
  counterGroup.add(bell);

  for (const [bx, by, bz, col, rot] of [
    [1.92, deskY + 0.04, 0.1, 0x1c4b57, 0.18],
    [1.89, deskY + 0.12, 0.08, 0x6e2b20, -0.14]
  ]) {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.3), new THREE.MeshStandardMaterial({ color: col, roughness: 0.82 }));
    book.position.set(bx, by, bz); book.rotation.y = rot;
    counterGroup.add(book);
  }

  const dLantern = makeCageLantern(ironMat, lanternGlowMat, 1.0);
  dLantern.position.set(2.72, deskY, 0.12);
  counterGroup.add(dLantern);

  const deskPlant = makePottedPlant(woodMat, goldMat, foliageMat, whiteFlowerMat, 0.68, true);
  deskPlant.position.set(3.55, deskY, 0.06);
  counterGroup.add(deskPlant);

  root.add(counterGroup);
  addBoxCollider(0, -4.6, 4.35, 0.68, 1.15);
  // Colisores rentes às abas anguladas laterais do balcão
  for (const s of [-1, 1]) {
    for (const [ox, oz, rad] of [[3.95, -4.55, 0.64], [4.25, -5.16, 0.64], [4.55, -5.82, 0.64]]) {
      addCircleCollider(s * ox, oz, rad, 1.15);
    }
  }

  // Estrado discreto atrás do balcão para elevar sutilmente a atendente (sem atravessar a mesa!)
  const clerkStep = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.15), woodDarkMat);
  clerkStep.position.set(0, 0.11, -5.82);
  clerkStep.receiveShadow = true;
  root.add(clerkStep);
  addBoxCollider(0, -5.82, 1.25, 0.62, 1.6);

  // --- Estantes abertas com nichos profundos (livros & pergaminhos totalmente visíveis!) ---
  const bookPalette = [0x1c4d59, 0x732d22, 0x35592b, 0x8f6b28, 0x482c59, 0x5c381f];
  for (const sx of [-4.65, 4.65]) {
    const isRight = sx > 0;
    const rows = isRight ? 3 : 5;
    const shelfH = isRight ? 2.95 : 4.75;
    const shelfW = 3.55;
    // Fundo recuado da estante
    const back = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.16), woodDarkMat);
    back.position.set(sx, shelfH / 2, -D / 2 + 0.48);
    root.add(back);
    // Laterais + topo + prateleiras avançando para +Z
    for (const sSide of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, shelfH, 0.68), woodDarkMat);
      side.position.set(sx + sSide * (shelfW / 2 - 0.09), shelfH / 2, -D / 2 + 0.76);
      root.add(side);
    }
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(shelfW + 0.12, 0.16, 0.76), woodMat);
    topCap.position.set(sx, shelfH + 0.04, -D / 2 + 0.76);
    root.add(topCap);

    for (let r = 0; r < rows; r++) {
      const sy = 0.56 + r * 0.86;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(shelfW - 0.2, 0.08, 0.64), woodMat);
      plank.position.set(sx, sy - 0.04, -D / 2 + 0.76);
      root.add(plank);
      for (let b = 0; b < 8; b++) {
        if ((r + b) % 5 === 0) continue;
        const bh = 0.36 + ((r * 7 + b * 3) % 4) * 0.06;
        const bw = 0.22 + ((b * 5) % 3) * 0.04;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, 0.34),
          new THREE.MeshStandardMaterial({ color: bookPalette[(r + b) % bookPalette.length], roughness: 0.82 })
        );
        book.position.set(sx - 1.32 + b * 0.37, sy + bh / 2, -D / 2 + 0.78);
        root.add(book);
      }
      if (r === rows - 1) {
        for (let sc = 0; sc < 4; sc++) {
          const scroll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.065, 0.065, 0.44, 7),
            new THREE.MeshStandardMaterial({ color: 0xd9c298, roughness: 0.85 })
          );
          scroll.rotation.x = Math.PI / 2;
          scroll.position.set(sx - 1.15 + sc * 0.27, sy + 0.07, -D / 2 + 0.82);
          root.add(scroll);
        }
      }
    }
    addBoxCollider(sx, -D / 2 + 0.76, shelfW / 2 + 0.04, 0.42, shelfH);
  }

  // Quadro de paisagem emoldurado em ouro acima da estante direita
  const wallArtR = new THREE.Group();
  wallArtR.position.set(4.65, 4.45, -D / 2 + 0.54);
  wallArtR.add(new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.78, 0.12), goldMat));
  const artPlaneR = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 1.48), paintingMat);
  artPlaneR.position.z = 0.07;
  wallArtR.add(artPlaneR);
  root.add(wallArtR);

  // --- Quadro de Missões (interno esquerda + externo na praça) ---
  function buildNoticeBoard(lx, lz, rotY) {
    const bg = new THREE.Group();
    bg.position.set(lx, 0.01, lz);
    bg.rotation.y = rotY;
    for (const ps of [-1.38, 1.38]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.35, 0.26), woodDarkMat);
      post.position.set(ps, 1.675, 0); post.castShadow = true;
      bg.add(post);
      const pFoot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), stoneMat);
      pFoot.position.set(ps, 0.11, 0);
      bg.add(pFoot);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.98, 0.2), woodMat);
    frame.position.set(0, 2.08, 0); frame.castShadow = true;
    bg.add(frame);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.66), boardMat);
    face.position.set(0, 2.08, 0.11);
    bg.add(face);
    const crestArch = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.24, 16, 1, false, 0, Math.PI), woodLightMat);
    crestArch.rotation.x = Math.PI / 2; crestArch.rotation.z = Math.PI / 2;
    crestArch.position.set(0, 3.04, 0);
    bg.add(crestArch);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.26, 0.56), roofMat);
    topBar.position.set(0, 3.16, 0);
    bg.add(topBar);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
    emblem.position.set(0, 3.34, 0.18);
    bg.add(emblem);
    const bLamp = makeCageLantern(ironMat, lanternGlowMat, 0.9);
    bLamp.position.set(0.95, 2.75, 0.42);
    bg.add(bLamp);
    root.add(bg);
  }
  function addNoticeBoardColliders(lx, lz, rotY) {
    const dx = Math.cos(rotY);
    const dz = -Math.sin(rotY);
    for (const off of [-1.15, 0, 1.15]) {
      addCircleCollider(lx + dx * off, lz + dz * off, 0.44, 3.3);
    }
  }
  buildNoticeBoard(-8.2, 1.25, Math.PI * 0.36);
  addNoticeBoardColliders(-8.2, 1.25, Math.PI * 0.36);
  buildNoticeBoard(-6.6, D / 2 + 2.9, 0.2);
  addNoticeBoardColliders(-6.6, D / 2 + 2.9, 0.2);

  // Barris e caixotes (com colisão firme)
  const b1 = makeBarrel(woodMat, ironMat, 1.0); b1.position.set(-8.6, 0.012, -1.65); root.add(b1);
  addCircleCollider(-8.6, -1.65, 0.5, 1.1);
  const c1 = makeCrate(woodLightMat, woodDarkMat, 0.85); c1.position.set(-8.7, 0.012, 3.15); c1.rotation.y = 0.3; root.add(c1);
  addBoxCollider(-8.7, 3.15, 0.48, 0.48, 0.9);
  const bOut = makeBarrel(woodMat, ironMat, 1.05); bOut.position.set(5.8, 0.005, D / 2 + 2.3); root.add(bOut);
  addCircleCollider(5.8, D / 2 + 2.3, 0.54, 1.15);
  const cOut = makeCrate(woodLightMat, woodDarkMat, 0.78); cOut.position.set(6.75, 0.005, D / 2 + 2.55); cOut.rotation.y = -0.25; root.add(cOut);
  addBoxCollider(6.75, D / 2 + 2.55, 0.44, 0.44, 0.85);

  // --- Mesas e Bancos da Taverna (lado direito) ---
  for (const tz of [-0.8, 3.7]) {
    const tbl = new THREE.Group();
    tbl.position.set(6.75, 0.012, tz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 1.54), woodLightMat);
    top.position.y = 0.82; top.castShadow = true; top.receiveShadow = true;
    tbl.add(top);
    for (const ls of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 1.24), woodDarkMat);
      leg.position.set(ls, 0.39, 0);
      tbl.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.14), woodDarkMat);
    cross.position.y = 0.28; tbl.add(cross);
    for (const bs of [-1.14, 1.14]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.11, 0.44), woodMat);
      bench.position.set(0, 0.44, bs); tbl.add(bench);
      for (const bx of [-1.05, 1.05]) {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.34), woodDarkMat);
        bLeg.position.set(bx, 0.21, bs); tbl.add(bLeg);
      }
    }
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 1.58), runnerSolidMat);
    runner.position.set(0, 0.82, 0); tbl.add(runner);
    const tLamp = makeCageLantern(ironMat, lanternGlowMat, 0.85);
    tLamp.position.set(0.65, 0.89, 0); tbl.add(tLamp);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.18, 8), woodMat);
    mug.position.set(-0.62, 0.98, 0.18); tbl.add(mug);
    const tPlant = makePottedPlant(stoneColMat, goldMat, foliageMat, flowerMat, 0.46, true);
    tPlant.position.set(-0.88, 0.89, -0.2); tbl.add(tPlant);
    root.add(tbl);
    addBoxCollider(6.75, tz, 1.75, 1.36, 1.05);
  }

  // Vasos floridos (apoiados diretamente no chão rente e com colisão!)
  for (const [px, pz, fl, py] of [
    [-5.15, -4.4, flowerMat, 0.012],
    [5.15, -4.4, whiteFlowerMat, 0.012],
    [-5.4, D / 2 - 1.25, flowerMat, 0.012],
    [5.4, D / 2 - 1.25, flowerMat, 0.012],
    [-5.2, D / 2 + 1.5, whiteFlowerMat, 0.005],
    [5.2, D / 2 + 1.5, whiteFlowerMat, 0.005]
  ]) {
    const plant = makePottedPlant(woodMat, goldMat, foliageMat, fl, 1.05, true);
    plant.position.set(px, py, pz);
    root.add(plant);
    addCircleCollider(px, pz, 0.42, 1.05);
  }

  // --- Atendente Estilizada atrás do Balcão (afastada com folga para nunca atravessar a mesa!) ---
  const receptionistWrap = new THREE.Group();
  receptionistWrap.position.set(0, 0.22, -5.8);
  root.add(receptionistWrap);

  let receptionistMixer = null;
  let idleAction = null;
  let talkAction = null;
  let yesAction = null;
  let currentAct = null;
  let receptionistLoaded = false;
  let outfitHandles = null;
  let currentValley = getValley('vento');
  let greetCooldown = 0;
  let blinkTimer = 2.6;
  let isBlinking = false;

  function playAction(act, fade = 0.35) {
    if (!act || act === currentAct) return;
    act.reset().play();
    if (currentAct) act.crossFadeFrom(currentAct, fade, false);
    currentAct = act;
  }

  loadModelPrototype('/models/hero/Female_Ranger.gltf')
    .then(async (gltf) => {
      if (receptionistLoaded) return;
      receptionistLoaded = true;
      const model = cloneSkeleton(gltf.scene);
      const box = new THREE.Box3().setFromObject(model);
      const h = box.getSize(new THREE.Vector3()).y || 1;
      model.scale.multiplyScalar(1.86 / h);
      model.updateMatrixWorld(true);

      let foot = null, ball = null;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        }
        if (!foot && o.isBone && /foot_l$/i.test(o.name)) foot = o;
        if (!ball && o.isBone && /ball_l$/i.test(o.name)) ball = o;
      });
      if (foot && ball) {
        const fp = foot.getWorldPosition(new THREE.Vector3());
        const bp = ball.getWorldPosition(new THREE.Vector3());
        if (bp.z - fp.z < -0.02) {
          model.rotation.y += Math.PI;
          model.updateMatrixWorld(true);
        }
      }
      const gBox = new THREE.Box3().setFromObject(model);
      model.position.y -= gBox.min.y;
      receptionistWrap.add(model);

      outfitHandles = attachStylizedReceptionistOutfit(model, receptionistWrap, currentValley.banner, currentValley.trim);

      try {
        const [clips1, clips2] = await Promise.all([
          loadAnimationLibrary('/models/hero/ual1.glb'),
          loadAnimationLibrary('/models/hero/ual2.glb').catch(() => [])
        ]);
        receptionistMixer = new THREE.AnimationMixer(model);
        const findClip = (list, re) => list.find((c) => re.test(c.name));
        const idleClip = findClip(clips1, /^Idle_Loop$/i) || findClip(clips1, /Idle/i);
        const talkClip = findClip(clips1, /^Idle_Talking_Loop$/i);
        const yesClip = findClip(clips2, /^Yes$/i) || findClip(clips1, /^Interact$/i);

        if (idleClip) idleAction = receptionistMixer.clipAction(idleClip);
        if (talkClip) talkAction = receptionistMixer.clipAction(talkClip);
        if (yesClip) {
          yesAction = receptionistMixer.clipAction(yesClip);
          yesAction.setLoop(THREE.LoopOnce, 1);
          yesAction.clampWhenFinished = true;
        }
        receptionistMixer.addEventListener('finished', (e) => {
          if (e.action === yesAction) playAction(talkAction || idleAction, 0.35);
        });
        if (idleAction) playAction(idleAction, 0.1);
      } catch {
        // Segue em pose acolhedora
      }
    })
    .catch(() => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.15, 10), roofMat);
      body.position.y = 0.85; receptionistWrap.add(body);
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, 0.42, 12), bannerMat);
      cape.position.y = 1.24; receptionistWrap.add(cape);
      const faceTex = makeReceptionistFaceTexture(false);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.65 }));
      head.rotation.y = -Math.PI / 2; head.position.y = 1.62; receptionistWrap.add(head);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 12), new THREE.MeshStandardMaterial({ color: 0x8a3d1f, roughness: 0.6 }));
      hair.position.set(0, 1.67, -0.05); receptionistWrap.add(hair);
    });

  // --- Decorações temáticas ao redor da praça ---
  const animSpinners = [];
  function rebuildValleyProps(valley) {
    while (valleyPropsGroup.children.length) valleyPropsGroup.remove(valleyPropsGroup.children[0]);
    animSpinners.length = 0;
    clearValleyColliders();

    if (valley.id === 'vento') {
      for (const s of [-1, 1]) {
        const mill = new THREE.Group();
        mill.position.set(s * 20, 0, -4);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.8, 12.5, 8), plasterMat);
        tower.position.y = 6.25; tower.castShadow = true; mill.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 8), roofMat);
        cap.position.y = 13.9; mill.add(cap);
        const hub = new THREE.Group(); hub.position.set(0, 11.4, 1.9);
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Group(); blade.rotation.z = (i * Math.PI) / 2;
          const sail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.08), new THREE.MeshStandardMaterial({ color: 0xe6eff2, roughness: 0.72 }));
          sail.position.y = 2.85; blade.add(sail); hub.add(blade);
        }
        mill.add(hub); valleyPropsGroup.add(mill);
        animSpinners.push({ obj: hub, speed: 0.6 * s });
        addValleyCircleCollider(s * 20, -4, 2.85, 14);
      }
    } else if (valley.id === 'agua') {
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x35a8d8, emissive: 0x10557a, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.35 });
      for (const s of [-1, 1]) {
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 16), stoneColMat);
        basin.position.set(s * 12.5, 0.32, 13.5); valleyPropsGroup.add(basin);
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.72, 16), waterMat);
        pool.position.set(s * 12.5, 0.32, 13.5); valleyPropsGroup.add(pool);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 2.4, 10), stoneColMat);
        spout.position.set(s * 12.5, 1.35, 13.5); valleyPropsGroup.add(spout);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), windowGlowMat);
        orb.position.set(s * 12.5, 2.75, 13.5); valleyPropsGroup.add(orb);
        addValleyCircleCollider(s * 12.5, 13.5, 3.45, 2.8);
      }
    } else if (valley.id === 'rocha') {
      for (const s of [-1, 1]) {
        const ob = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.8, 2.2), stoneColMat);
        ob.position.set(s * 15, 4.4, 11); ob.castShadow = true; valleyPropsGroup.add(ob);
        const band = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.45, 2.5), goldMat);
        band.position.set(s * 15, 6.2, 11); valleyPropsGroup.add(band);
        const fire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), lanternGlowMat);
        fire.position.set(s * 15, 9.25, 11); valleyPropsGroup.add(fire);
        addValleyBoxCollider(s * 15, 11, 1.28, 1.28, 9.5);
      }
    } else if (valley.id === 'areia') {
      const tentMat = new THREE.MeshStandardMaterial({ color: 0xb05824, roughness: 0.85 });
      for (const s of [-1, 1]) {
        const archPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.5, 1.4), plasterMat);
        archPillar.position.set(s * 13.5, 2.75, 12.5); valleyPropsGroup.add(archPillar);
        addValleyBoxCollider(s * 13.5, 12.5, 0.78, 0.78, 5.6);
        const tent = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 4), tentMat);
        tent.position.set(s * 15.5, 1.6, 5.5); tent.rotation.y = Math.PI / 4; valleyPropsGroup.add(tent);
        addValleyCircleCollider(s * 15.5, 5.5, 2.45, 3.2);
      }
      const palmTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 5.6, 6), woodLightMat);
      palmTrunk.position.set(11.8, 2.8, 17); valleyPropsGroup.add(palmTrunk);
      const palmCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), foliageMat);
      palmCrown.position.set(11.8, 5.8, 17); palmCrown.scale.set(1.2, 0.55, 1.2); valleyPropsGroup.add(palmCrown);
      addValleyCircleCollider(11.8, 17, 0.42, 6.0);
    } else if (valley.id === 'fogo') {
      const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff6224, emissive: 0xff3b0d, emissiveIntensity: 2.0, roughness: 0.3 });
      for (const s of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 2.1, 8), woodDarkMat);
        base.position.set(s * 8.5, 1.05, 13.5); valleyPropsGroup.add(base);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.9, 7), lavaMat);
        flame.position.set(s * 8.5, 2.95, 13.5); valleyPropsGroup.add(flame);
        addValleyCircleCollider(s * 8.5, 13.5, 1.58, 3.2);
        const sp = new THREE.Mesh(new THREE.BoxGeometry(1.9, 6.2, 1.9), stoneColMat);
        sp.position.set(s * 15.5, 3.1, 2); valleyPropsGroup.add(sp);
        addValleyBoxCollider(s * 15.5, 2, 1.02, 1.02, 6.4);
      }
    } else if (valley.id === 'animal') {
      for (const s of [-1, 1]) {
        const totem = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 5.8, 7), woodLightMat);
        totem.position.set(s * 11, 2.9, 13); valleyPropsGroup.add(totem);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.1), woodMat);
        head.position.set(s * 11, 6.0, 13); valleyPropsGroup.add(head);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.25), windowGlowMat);
        eye.position.set(s * 11, 6.1, 13.45); valleyPropsGroup.add(eye);
        addValleyCircleCollider(s * 11, 13, 0.76, 6.5);
      }
      for (const [tx, tz, sc] of [[-16, 6, 1.2], [16, 6, 1.1], [-18, -8, 1.3], [18, -8, 1.25]]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.55 * sc, 3.8 * sc, 7), woodMat);
        trunk.position.set(tx, 1.9 * sc, tz); valleyPropsGroup.add(trunk);
        const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 * sc, 0), foliageMat);
        canopy.position.set(tx, 4.8 * sc, tz); valleyPropsGroup.add(canopy);
        addValleyCircleCollider(tx, tz, 0.58 * sc, 5.0 * sc);
      }
    }
  }

  let bannerTex = null, bigBannerTex = null, carpetTex = null, signTex = null;
  let roofTex = null, windowTex = null, paintingTex = null;

  function setValley(valleyId) {
    currentValley = getValley(valleyId);
    plazaMat.color.setHex(currentValley.plazaTint);
    goldMat.color.setHex(currentValley.trim).multiplyScalar(0.88);
    runnerSolidMat.color.setHex(currentValley.banner).multiplyScalar(0.55);

    bannerTex?.dispose(); bigBannerTex?.dispose(); carpetTex?.dispose();
    signTex?.dispose(); roofTex?.dispose(); windowTex?.dispose(); paintingTex?.dispose();

    bannerTex = makeBannerTexture(currentValley, false);
    bigBannerTex = makeBannerTexture(currentValley, true);
    carpetTex = makeCarpetTexture(currentValley);
    signTex = makeGuildSignTexture(currentValley);
    roofTex = makeRoofShingleTexture(currentValley.roof, currentValley.trim);
    windowTex = makeStainedWindowTexture(currentValley);
    paintingTex = makePaintingTexture(currentValley);

    roofMat.map = roofTex; roofMat.color.setHex(0xffffff); roofMat.needsUpdate = true;
    windowGlowMat.map = windowTex; windowGlowMat.emissiveMap = windowTex; windowGlowMat.emissiveIntensity = 0.52; windowGlowMat.needsUpdate = true;
    paintingMat.map = paintingTex; paintingMat.needsUpdate = true;
    bannerMat.map = bannerTex; bannerMat.needsUpdate = true;
    bigBannerMat.map = bigBannerTex; bigBannerMat.needsUpdate = true;
    carpetMat.map = carpetTex; carpetMat.needsUpdate = true;
    signMat.map = signTex; signMat.needsUpdate = true;

    if (outfitHandles) {
      outfitHandles.capeMat.color.setHex(currentValley.banner).multiplyScalar(0.62);
      outfitHandles.trimMat.color.setHex(currentValley.trim).multiplyScalar(0.86);
    }

    rebuildValleyProps(currentValley);
  }
  setValley('vento');

  const interactables = [
    { id: 'guild-counter', kind: 'guild', tab: 'missions', x: GUILD_CENTER.x, z: GUILD_CENTER.z - 2.5, radius: 4.2, label: 'Falar com a Atendente da Guilda' },
    { id: 'guild-board-in', kind: 'guild', tab: 'missions', x: GUILD_CENTER.x - 6.8, z: GUILD_CENTER.z + 1.8, radius: 3.4, label: 'Abrir Quadro de Missões' },
    { id: 'guild-board-out', kind: 'guild', tab: 'recruit', x: GUILD_CENTER.x - 6.6, z: GUILD_CENTER.z + D / 2 + 4.4, radius: 3.4, label: 'Recrutar Exército na Guilda' }
  ];

  let elapsed = 0;
  let targetYaw = 0, currentYaw = 0;
  let wasNearLocal = false;
  const _lookQ = new THREE.Quaternion();
  const _lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function update(dt, viewerPos = null) {
    elapsed += dt;
    if (greetCooldown > 0) greetCooldown -= dt;
    for (const b of swayBanners) b.pivot.rotation.x = Math.sin(elapsed * 1.45 + b.phase) * b.amp;
    for (const sp of animSpinners) sp.obj.rotation.z += sp.speed * dt;
    for (const l of lanternLights) l.pt.intensity = l.base * (0.94 + Math.sin(elapsed * 3.8 + l.phase) * 0.06);

    const rx = GUILD_CENTER.x, rz = GUILD_CENTER.z - 5.8;
    let isNear = false;
    if (viewerPos) {
      const dx = viewerPos.x - rx, dz = viewerPos.z - rz;
      const dist = Math.hypot(dx, dz);
      isNear = dist < 8.5 && dz > 0.3;
      targetYaw = dist < 14 && dz > -1 ? THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.5, dz)), -0.52, 0.52) : 0;
    } else {
      targetYaw = Math.sin(elapsed * 0.45) * 0.08;
    }
    currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 4.5);

    if (receptionistMixer) {
      receptionistMixer.update(dt);
      if (isNear && !wasNearLocal && greetCooldown <= 0 && yesAction) {
        playAction(yesAction, 0.25); greetCooldown = 14;
      } else if (isNear && currentAct === idleAction && talkAction) {
        playAction(talkAction, 0.45);
      } else if (!isNear && currentAct === talkAction && idleAction) {
        playAction(idleAction, 0.45);
      }
    }
    wasNearLocal = isNear;

    receptionistWrap.rotation.y = currentYaw * 0.35;
    if (outfitHandles?.headAnchor && outfitHandles.headRestQuat) {
      _lookEuler.set(isNear ? 0.04 : 0, currentYaw * 0.62, 0);
      _lookQ.setFromEuler(_lookEuler);
      outfitHandles.headAnchor.quaternion.copy(outfitHandles.headRestQuat).multiply(_lookQ);
    }

    if (outfitHandles?.faceMat) {
      blinkTimer -= dt;
      if (!isBlinking && blinkTimer <= 0) {
        isBlinking = true; blinkTimer = 0.13;
        outfitHandles.faceMat.map = outfitHandles.faceBlinkTex;
        outfitHandles.faceMat.needsUpdate = true;
      } else if (isBlinking && blinkTimer <= 0) {
        isBlinking = false; blinkTimer = 2.8 + Math.random() * 1.9;
        outfitHandles.faceMat.map = outfitHandles.faceTex;
        outfitHandles.faceMat.needsUpdate = true;
      }
    }
  }

  function dispose() {
    clearValleyColliders();
    world.groundBoxes = world.groundBoxes.filter((b) => !ownedBoxes.includes(b));
    world.groundCircles = world.groundCircles.filter((c) => !ownedCircles.includes(c));
    bannerTex?.dispose(); bigBannerTex?.dispose(); carpetTex?.dispose();
    signTex?.dispose(); roofTex?.dispose(); windowTex?.dispose(); paintingTex?.dispose();
    scene.remove(root);
  }

  return {
    root, interactables, setValley, update, dispose,
    get valley() { return currentValley; },
    getReceptionistPos: () => ({ x: GUILD_CENTER.x, z: GUILD_CENTER.z - 5.8 })
  };
}
