import { LAND_TILE, landTile, landTileAt } from './earth-layout.js';
import {
  ANIME_ARCHES, ANIME_BIOME_MAP_COLORS, ANIME_BRIDGES, ANIME_GUILD, ANIME_HOUSES,
  ANIME_MAP_PLACES, ANIME_MESAS, ANIME_OUTER_MOUNTAINS, ANIME_ROADS,
  ANIME_WATERFALL, ANIME_WATER_POOLS, MESA_PLATEAUS
} from './anime-layout.js';

const INK = '#f4ead2';
const ROAD = '#e8c488';
const ROAD_CASING = '#3a2d20';
const PLAYER = '#86f5ff';
const WAYPOINT_COLOR = '#ffb84d';

const places = [...ANIME_MAP_PLACES];

export const PLACE_COORDS = Object.freeze(places.map(p => ({ name: p.name, x: p.x, z: p.z, type: p.type })));

export function regionMapView(x, z, mode = 'region') {
  if (mode === 'overview') return { x: 20, z: -22, span: 910 };
  const { ix, iz } = landTileAt(x, z);
  const tile = landTile(ix, iz);
  if (tile.core) return { x: 0, z: -22, span: 268 };
  if (tile.destination) return { x: tile.cx, z: tile.cz, span: 186 };
  if (tile.city) return { x: tile.cx, z: tile.cz, span: 159 };
  if (tile.village) return { x: tile.cx, z: tile.cz, span: 164 };
  return { x: tile.cx, z: tile.cz, span: 182 };
}

export function mapProjection(view, width, height) {
  const scale = Math.min(width, height) / view.span;
  return {
    scale,
    toX: x => width / 2 + (x - view.x) * scale,
    toY: z => height / 2 + (z - view.z) * scale,
    toWorldX: sx => view.x + (sx - width / 2) / scale,
    toWorldZ: sy => view.z + (sy - height / 2) / scale,
    west: view.x - width / (2 * scale),
    east: view.x + width / (2 * scale),
    north: view.z - height / (2 * scale),
    south: view.z + height / (2 * scale)
  };
}

// Mini ícones ilustrados de atlas para cada tipo de local.
function drawPlaceIcon(ctx, icon, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#142322';
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  switch (icon) {
    case 'windmill': {
      ctx.beginPath();
      ctx.moveTo(-size * .45, size * .6);
      ctx.lineTo(0, -size * .6);
      ctx.lineTo(size * .45, size * .6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 1.4;
      for (const a of [.4, 1.97, 3.54, 5.11]) {
        ctx.beginPath();
        ctx.moveTo(0, -size * .18);
        ctx.lineTo(Math.cos(a) * size * .85, -size * .18 + Math.sin(a) * size * .85);
        ctx.stroke();
      }
      break;
    }
    case 'volcano': {
      ctx.beginPath();
      ctx.moveTo(-size * .9, size * .6);
      ctx.lineTo(-size * .28, -size * .55);
      ctx.lineTo(size * .28, -size * .55);
      ctx.lineTo(size * .9, size * .6);
      ctx.closePath();
      ctx.fillStyle = '#5c4144';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -size * .55, size * .3, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9248';
      ctx.fill();
      break;
    }
    case 'lighthouse':
    case 'anchor': {
      ctx.beginPath();
      ctx.moveTo(-size * .35, size * .65);
      ctx.lineTo(-size * .2, -size * .55);
      ctx.lineTo(size * .2, -size * .55);
      ctx.lineTo(size * .35, size * .65);
      ctx.closePath();
      ctx.fillStyle = '#f2e8d4';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -size * .62, size * .26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe28c';
      ctx.fill();
      break;
    }
    case 'forest':
    case 'giantTree': {
      for (const [ox, oy, r] of [[-size * .42, .05 * size, .44], [size * .42, .05 * size, .44], [0, -size * .35, .5]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, size * r, 0, Math.PI * 2);
        ctx.fillStyle = '#5ca365';
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'sun':
    case 'obelisk': {
      ctx.beginPath();
      ctx.moveTo(0, -size * .85);
      ctx.lineTo(size * .32, size * .65);
      ctx.lineTo(-size * .32, size * .65);
      ctx.closePath();
      ctx.fillStyle = '#f2cf7e';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'castle': {
      ctx.fillStyle = color;
      ctx.fillRect(-size * .6, -size * .35, size * 1.2, size * .95);
      ctx.strokeRect(-size * .6, -size * .35, size * 1.2, size * .95);
      ctx.fillRect(-size * .65, -size * .65, size * .32, size * .32);
      ctx.fillRect(size * .33, -size * .65, size * .32, size * .32);
      ctx.fillRect(-size * .16, -size * .72, size * .32, size * .38);
      break;
    }
    case 'watchtower':
    case 'arch': {
      ctx.fillStyle = '#d8cbb0';
      ctx.fillRect(-size * .38, -size * .5, size * .76, size * 1.1);
      ctx.strokeRect(-size * .38, -size * .5, size * .76, size * 1.1);
      ctx.beginPath();
      ctx.moveTo(-size * .55, -size * .45);
      ctx.lineTo(0, -size * .9);
      ctx.lineTo(size * .55, -size * .45);
      ctx.closePath();
      ctx.fillStyle = '#b45c4b';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'door': {
      ctx.beginPath();
      ctx.moveTo(-size * .6, size * .55);
      ctx.lineTo(-size * .6, -size * .1);
      ctx.lineTo(0, -size * .68);
      ctx.lineTo(size * .6, -size * .1);
      ctx.lineTo(size * .6, size * .55);
      ctx.closePath();
      ctx.fillStyle = '#f2c07a';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'village':
    case 'shrine': {
      ctx.beginPath();
      ctx.moveTo(-size * .55, size * .55);
      ctx.lineTo(-size * .55, -size * .05);
      ctx.lineTo(0, -size * .62);
      ctx.lineTo(size * .55, -size * .05);
      ctx.lineTo(size * .55, size * .55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      ctx.beginPath();
      ctx.arc(0, 0, size * .48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCompassRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 26, 28, .72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 234, 210, .42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Pontos secundários.
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * .65);
    ctx.lineTo(r * .14, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(244, 234, 210, .55)';
    ctx.fill();
    ctx.restore();
  }
  // Pontos cardeais.
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * .92);
    ctx.lineTo(r * .19, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#ffd285' : '#f4ead2';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r * .92);
    ctx.lineTo(-r * .19, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#a87d44' : '#7b7462';
    ctx.fill();
    ctx.restore();
  }
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ffe2a3';
  ctx.fillText('N', 0, -r * 1.12);
  ctx.restore();
}

function paintTerrain(ctx, projection, width, height, labels, overview = false, options = {}) {
  const {
    discoveredSet = null,
    hitPins = null,
    doc = null,
    showFog = false,
    visitedCells = null,
    playerPos = null,
    echoes = null,
    quests = null,
    waypoint = null,
    zoom = 1,
    valleyId = 'vento'
  } = options;
  const animePal = ANIME_BIOME_MAP_COLORS[valleyId] || ANIME_BIOME_MAP_COLORS.vento;

  const { toX, toY, scale } = projection;

  // Mantém uma ÚNICA chamada fillRect(0, 0, ...) para compatibilidade com testes de cache do minimapa.
  // Fundo uniforme exclusivo do novo mapa anime (sem o mapa antigo por baixo!).
  ctx.fillStyle = animePal.base;
  ctx.fillRect(0, 0, width, height);

  function rect(x, z, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(toX(x), toY(z), w * scale, h * scale);
  }
  function ellipse(x, z, rx, rz, color) {
    ctx.beginPath();
    ctx.ellipse(toX(x), toY(z), rx * scale, rz * scale, 0, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function strokePath(points, color, w, dashed = false) {
    if (points.length < 2) return;
    ctx.beginPath();
    points.forEach(([x, z], i) => i ? ctx.lineTo(toX(x), toY(z)) : ctx.moveTo(toX(x), toY(z)));
    ctx.lineWidth = Math.max(dashed ? 1 : 1.4, w * scale);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dashed ? [4, 5] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function doubleRoad(points, w, mainColor = ROAD) {
    strokePath(points, ROAD_CASING, w + 1.8);
    strokePath(points, mainColor, w);
  }

  // Novo mapa anime cel-shading (exclusivo — sem terrenos, estradas, lagos ou cidades do mapa antigo!)
  ellipse(0, -10, 250, 240, animePal.base);
  ellipse(0, -10, 158, 148, animePal.light);

  // Praças dos acampamentos de missão
  ellipse(34, -42, 16, 16, 'rgba(205, 185, 130, 0.36)');
  ellipse(0, -64, 18, 18, 'rgba(205, 185, 130, 0.36)');
  ellipse(-38, -50, 18, 18, 'rgba(42, 128, 52, 0.42)');

  // Lagoas estilizadas com areia e profundidade
  for (const w of ANIME_WATER_POOLS) {
    ellipse(w.x, w.z, w.rx + 2.6, w.rz + 2.6, animePal.sand);
    ellipse(w.x, w.z, w.rx, w.rz, animePal.waterShallow);
    ellipse(w.x, w.z, w.rx * 0.65, w.rz * 0.65, animePal.waterDeep);
  }

  // Estradas curvas reais
  for (const pts of ANIME_ROADS) {
    doubleRoad(pts, 4.4, animePal.road);
  }

  // Pontes arqueadas sobre as lagoas
  for (const b of ANIME_BRIDGES) {
    ctx.save();
    ctx.translate(toX(b.x), toY(b.z));
    ctx.rotate(-b.rotY);
    ctx.fillStyle = '#3a2d20';
    ctx.fillRect((-b.len * 0.5 - 0.6) * scale, -2.4 * scale, (b.len + 1.2) * scale, 4.8 * scale);
    ctx.fillStyle = '#c4bba8';
    ctx.fillRect(-b.len * 0.5 * scale, -1.8 * scale, b.len * scale, 3.6 * scale);
    ctx.restore();
  }

  // Montanhas gigantes externas + mesas próximas (base rochosa + coroa verde visível!)
  const drawMountainIcon = (x, z, r, depthRatio, rot, gi) => {
    ctx.save();
    ctx.translate(toX(x), toY(z));
    ctx.rotate(-rot);
    const rx = r * 1.02 * scale;
    const rz = r * depthRatio * 1.02 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.04, rz * 1.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24, 20, 16, 0.30)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rz, 0, 0, Math.PI * 2);
    ctx.fillStyle = animePal.cliff;
    ctx.fill();
    const p = MESA_PLATEAUS[gi] * 1.28;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * p, rz * p, 0, 0, Math.PI * 2);
    ctx.fillStyle = animePal.cap;
    ctx.fill();
    ctx.restore();
  };
  for (const m of ANIME_OUTER_MOUNTAINS) {
    drawMountainIcon(m.x, m.z, m.r, m.depthRatio, m.rot, m.gi);
  }
  for (const m of ANIME_MESAS) {
    drawMountainIcon(m.x, m.z, m.r, 0.9, m.rot, m.gi);
  }
  // Falésia + queda d'água da cachoeira norte-oeste
  drawMountainIcon(ANIME_WATERFALL.cliffX, ANIME_WATERFALL.cliffZ, ANIME_WATERFALL.radius, 1.0, 0, 1);
  strokePath([[ANIME_WATERFALL.x, ANIME_WATERFALL.z - 8], [ANIME_WATERFALL.x, ANIME_WATERFALL.z + 10]], animePal.waterShallow, 9);

  // Arcos naturais de pedra
  for (const a of ANIME_ARCHES) {
    ctx.save();
    ctx.translate(toX(a.x), toY(a.z));
    ctx.rotate(-a.rot);
    ctx.fillStyle = '#3a2d20';
    ctx.fillRect(-13 * a.sc * scale, -3.4 * a.sc * scale, 26 * a.sc * scale, 6.8 * a.sc * scale);
    ctx.fillStyle = animePal.cliff;
    ctx.fillRect(-12 * a.sc * scale, -2.5 * a.sc * scale, 24 * a.sc * scale, 5.0 * a.sc * scale);
    ctx.restore();
  }

  // Casinhas em cúpula coloridas
  for (const h of ANIME_HOUSES) {
    ellipse(h.x, h.z, 4.2 * h.sc, 4.2 * h.sc, '#2a221b');
    ellipse(h.x, h.z, 3.6 * h.sc, 3.6 * h.sc, animePal.roof[h.roofIdx] || animePal.roof[0]);
    ellipse(h.x, h.z, 1.2 * h.sc, 1.2 * h.sc, '#e8dcc5');
  }

  // Praça e prédio da Guilda no centro
  ellipse(ANIME_GUILD.x, ANIME_GUILD.z, 13, 12, 'rgba(182, 166, 134, 0.72)');
  rect(ANIME_GUILD.x - 8, ANIME_GUILD.z - 6, 16, 12, '#d8c5a0');

  const townMarkers = [];

  // #7 Névoa de exploração estilo pergaminho (opcional e só no mapa completo).
  if (showFog && labels && ctx.createRadialGradient) {
    ctx.save();
    const fogSpots = [];
    if (playerPos) fogSpots.push({ x: toX(playerPos.x), y: toY(playerPos.z), r: Math.max(95, 115 * scale) });
    if (discoveredSet) {
      for (const p of places) {
        if (discoveredSet.has(p.name)) {
          fogSpots.push({ x: toX(p.x), y: toY(p.z), r: Math.max(70, (p.type === 'town' ? 120 : 82) * scale) });
        }
      }
    }
    if (visitedCells) {
      for (const key of visitedCells) {
        const [cx, cz] = key.split(',').map(Number);
        fogSpots.push({ x: toX(cx), y: toY(cz), r: Math.max(58, 72 * scale) });
      }
    }
    // Cria uma máscara offscreen para não escurecer áreas já reveladas.
    if (doc && typeof doc.createElement === 'function') {
      const fogCanvas = doc.createElement('canvas');
      fogCanvas.width = width;
      fogCanvas.height = height;
      const fctx = fogCanvas.getContext?.('2d');
      if (fctx) {
        fctx.fillStyle = 'rgba(20, 32, 31, .56)';
        fctx.fillRect(0, 0, width, height);
        fctx.globalCompositeOperation = 'destination-out';
        for (const s of fogSpots) {
          const g = fctx.createRadialGradient(s.x, s.y, s.r * .25, s.x, s.y, s.r);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = g;
          fctx.beginPath();
          fctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          fctx.fill();
        }
        ctx.drawImage(fogCanvas, 0, 0);
      }
    }
    ctx.restore();
  }

  // #10 Marcadores de Ecos ainda não coletados e missões ativas.
  if (labels && Array.isArray(echoes)) {
    for (const ec of echoes) {
      const ex = toX(ec.x), ey = toY(ec.z);
      if (ex < 8 || ex > width - 8 || ey < 8 || ey > height - 8) continue;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#7bf5ff';
      ctx.strokeStyle = '#0e2224';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
      if (hitPins) hitPins.push({ name: ec.label || 'Eco', x: ec.x, z: ec.z, sx: ex, sy: ey, type: 'echo', fastTravel: false });
    }
  }
  if (labels && Array.isArray(quests)) {
    for (const q of quests) {
      const qx = toX(q.x), qy = toY(q.z);
      if (qx < 8 || qx > width - 8 || qy < 8 || qy > height - 8) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(qx, qy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc95c';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#2a1d0b';
      ctx.stroke();
      ctx.font = 'bold 11px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#241808';
      ctx.fillText('!', qx, qy + .5);
      ctx.restore();
      if (hitPins) hitPins.push({ name: q.title || 'Missão', x: q.x, z: q.z, sx: qx, sy: qy, type: 'quest', fastTravel: false });
    }
  }

  // #5/#6 Renderiza ícones ilustrados e posiciona textos sem sobreposição!
  const allPlaces = [...places, ...townMarkers].sort((a, b) => (b.priority || 1) - (a.priority || 1));
  const placedBoxes = [];
  const pinCircles = [];

  for (const place of allPlaces) {
    const x = toX(place.x), y = toY(place.z);
    if (x < 8 || x > width - 8 || y < 8 || y > height - 8) continue;
    const isDiscovered = labels && discoveredSet && discoveredSet.has(place.name);
    const isTown = place.type === 'town';
    const isInterior = place.type === 'interior';
    const isLandmark = place.type === 'landmark';
    if (overview && zoom < 1.35 && !isDiscovered && isLandmark) continue;
    if (overview && zoom < 1.5 && isInterior) continue;

    if (isDiscovered) {
      ctx.beginPath();
      ctx.arc(x, y, isTown ? 10.5 : 8.2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(134, 245, 255, .9)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, isTown ? 13.8 : 11.2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 215, 154, .48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const iconSize = isTown ? 8.2 : isInterior ? 6.5 : isLandmark ? 6.2 : 6.0;
    const color = place.type === 'water' ? '#b0e8ed'
      : place.type === 'lava' ? '#ff9e52'
      : isDiscovered ? '#8cf7ff' : INK;
    drawPlaceIcon(ctx, place.icon, x, y, iconSize, color);
    pinCircles.push({ x, y, r: isTown ? 12 : 8 });

    if (hitPins) {
      hitPins.push({
        name: place.name,
        x: place.x,
        z: place.z,
        sx: x,
        sy: y,
        type: place.type,
        fastTravel: Boolean(isDiscovered)
      });
    }
  }

  // #6 Passagem separada de rótulos com evasão automática de colisão.
  if (labels) {
    for (const place of allPlaces) {
      const x = toX(place.x), y = toY(place.z);
      if (x < 10 || x > width - 10 || y < 10 || y > height - 10) continue;
      const isDiscovered = discoveredSet && discoveredSet.has(place.name);
      const isTown = place.type === 'town';
      const isInterior = place.type === 'interior';
      const isLandmark = place.type === 'landmark';
      if (overview && zoom < 1.35 && !isDiscovered && !isTown && place.type !== 'lava') continue;
      if (overview && zoom < 1.45 && place.name === 'Povoado') continue;
      if (overview && zoom < 1.5 && isInterior) continue;
      if (overview && zoom < 1.4 && isLandmark) continue;

      const font = isTown ? 'bold 12.5px Georgia, system-ui' : '600 11px system-ui';
      ctx.font = font;
      const tw = ctx.measureText?.(place.name)?.width ?? place.name.length * 6.5;
      const th = isTown ? 15 : 13;

      const offsets = [
        [0, -18, 'center'],
        [0, 18, 'center'],
        [14, -10, 'left'],
        [-14, -10, 'right'],
        [14, 11, 'left'],
        [-14, 11, 'right'],
        [0, -29, 'center'],
        [0, 29, 'center']
      ];

      let chosen = null;
      for (const [ox, oy, align] of offsets) {
        const lx = x + ox;
        const ly = y + oy;
        const left = align === 'center' ? lx - tw / 2 - 3 : align === 'left' ? lx - 3 : lx - tw - 3;
        const right = left + tw + 6;
        const top = ly - th / 2 - 2;
        const bottom = top + th + 4;
        if (left < 4 || right > width - 4 || top < 4 || bottom > height - 4) continue;
        const hitsLabel = placedBoxes.some(b => left < b.right && right > b.left && top < b.bottom && bottom > b.top);
        const hitsPin = pinCircles.some(p => {
          if (Math.hypot(p.x - x, p.y - y) < 2) return false;
          const cx = Math.max(left, Math.min(p.x, right));
          const cy = Math.max(top, Math.min(p.y, bottom));
          return Math.hypot(p.x - cx, p.y - cy) < p.r;
        });
        if (!hitsLabel && !hitsPin) {
          chosen = { lx, ly, align, box: { left, right, top, bottom } };
          break;
        }
      }
      if (!chosen) continue;
      placedBoxes.push(chosen.box);

      ctx.textAlign = chosen.align;
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(13, 24, 24, .92)';
      ctx.strokeText(place.name, chosen.lx, chosen.ly);
      ctx.fillStyle = isDiscovered ? '#eaffff' : isTown ? '#fff4d8' : '#e6dcc5';
      ctx.fillText(place.name, chosen.lx, chosen.ly);
    }
  }

  // #9 Pino de destino personalizado (waypoint).
  if (waypoint) {
    const wx = toX(waypoint.x), wy = toY(waypoint.z);
    if (wx >= 6 && wx <= width - 6 && wy >= 6 && wy <= height - 6) {
      drawWaypointPin(ctx, wx, wy, 1);
    }
  }

  // Moldura sutil do atlas no mapa principal.
  if (labels) {
    ctx.strokeStyle = 'rgba(244, 234, 210, .28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, width - 8, height - 8);
    drawCompassRose(ctx, width - 36, 40, 18);
  }
}

function drawWaypointPin(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-7, -14);
  ctx.arc(0, -15, 7, Math.PI, 0, false);
  ctx.closePath();
  ctx.fillStyle = WAYPOINT_COLOR;
  ctx.strokeStyle = '#1f1506';
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -15, 2.7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff8df';
  ctx.fill();
  ctx.restore();
}

function playerMarker(ctx, x, y, yaw, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(-size * .63, size * .63);
  ctx.lineTo(0, size * .35);
  ctx.lineTo(size * .63, size * .63);
  ctx.closePath();
  ctx.fillStyle = PLAYER;
  ctx.strokeStyle = '#0f2324';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function northMarker(ctx, x, y) {
  ctx.font = 'bold 11px Georgia, system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe5ab';
  ctx.fillText('N', x, y);
}

export function createEarthMaps(minimap, fullMap) {
  const mini = minimap.getContext('2d');
  const full = fullMap.getContext('2d');
  const doc = minimap.ownerDocument;
  const buffer = doc.createElement('canvas');
  buffer.width = 352;
  buffer.height = 352;
  const cached = buffer.getContext('2d');
  const miniSpan = 136;
  const discovered = new Set(['Guilda do Vale', 'Vila Leste', 'Vila Oeste']);
  const visitedCells = new Set();
  let valleyId = 'vento';
  let hitPins = [];
  let cacheKey = '';
  let cacheView;
  let lastPose;
  let waypoint = null;
  let lastProjection = null;
  let cameraState = { mode: 'region', zoom: 1, panX: 0, panZ: 0 };

  function setValley(id) {
    if (!id || valleyId === id) return;
    valleyId = id;
    cacheKey = '';
    lastPose = null;
  }

  function markDiscovered(name) {
    if (!name) return false;
    const match = places.find(p => p.name.toLowerCase() === String(name).toLowerCase());
    if (!match || discovered.has(match.name)) return false;
    discovered.add(match.name);
    return true;
  }

  function revealAt(x, z) {
    const cellX = Math.round(x / 40) * 40;
    const cellZ = Math.round(z / 40) * 40;
    visitedCells.add(`${cellX},${cellZ}`);
  }

  function getDiscovered() {
    return [...discovered];
  }

  function setWaypoint(x, z) {
    waypoint = { x, z };
    return waypoint;
  }

  function clearWaypoint() {
    waypoint = null;
  }

  function getWaypoint() {
    return waypoint ? { ...waypoint } : null;
  }

  function setZoom(nextZoom) {
    cameraState.zoom = Math.max(.5, Math.min(4.2, nextZoom));
    return cameraState.zoom;
  }

  function panBy(dxPx, dyPx) {
    if (!lastProjection) return;
    cameraState.panX -= dxPx / lastProjection.scale;
    cameraState.panZ -= dyPx / lastProjection.scale;
  }

  function resetView() {
    cameraState.zoom = 1;
    cameraState.panX = 0;
    cameraState.panZ = 0;
  }

  function screenToWorld(sx, sy) {
    if (!lastProjection) return null;
    return { x: lastProjection.toWorldX(sx), z: lastProjection.toWorldZ(sy) };
  }

  function pickPlace(clientX, clientY) {
    let best = null;
    let bestDist = 26;
    for (const pin of hitPins) {
      const d = Math.hypot(clientX - pin.sx, clientY - pin.sy);
      if (d <= bestDist) {
        bestDist = d;
        best = pin;
      }
    }
    return best;
  }

  function drawMini(position, yaw, options = {}) {
    if (!mini || !cached) return;
    const wp = options.waypoint !== undefined ? options.waypoint : waypoint;
    if (lastPose && Math.hypot(position.x - lastPose.x, position.z - lastPose.z) < .25
        && Math.abs(yaw - lastPose.yaw) < .025 && options.force !== true) return;
    lastPose = { x: position.x, z: position.z, yaw };
    revealAt(position.x, position.z);
    const { ix, iz } = landTileAt(position.x, position.z);
    const key = `${ix},${iz}:${valleyId}`;
    if (key !== cacheKey) {
      const tile = landTile(ix, iz);
      cacheView = mapProjection({ x: tile.cx, z: tile.cz, span: LAND_TILE + miniSpan + 4 }, buffer.width, buffer.height);
      paintTerrain(cached, cacheView, buffer.width, buffer.height, false, false, { doc, valleyId });
      cacheKey = key;
    }
    const size = miniSpan * cacheView.scale;
    const { width, height } = minimap;
    mini.drawImage(buffer, cacheView.toX(position.x) - size / 2, cacheView.toY(position.z) - size / 2,
      size, size, 0, 0, width, height);

    // Mostra o pino de destino dentro ou preso na borda do minimapa.
    if (wp) {
      const miniScale = width / miniSpan;
      const dx = (wp.x - position.x) * miniScale;
      const dy = (wp.z - position.z) * miniScale;
      const half = width / 2 - 11;
      const dist = Math.hypot(dx, dy);
      const clamped = dist > half ? { x: width / 2 + (dx / dist) * half, y: height / 2 + (dy / dist) * half }
        : { x: width / 2 + dx, y: height / 2 + dy };
      drawWaypointPin(mini, clamped.x, clamped.y, .72);
    }

    northMarker(mini, width / 2, 12);
    playerMarker(mini, width / 2, height / 2, yaw, 9.5);
  }

  function drawFull(position, yaw, mode, options = {}) {
    if (!full) return false;
    if (options.discovered) {
      for (const name of options.discovered) discovered.add(name);
    }
    if (mode !== cameraState.mode) {
      cameraState.mode = mode;
      cameraState.zoom = 1;
      cameraState.panX = 0;
      cameraState.panZ = 0;
    }
    const width = fullMap.clientWidth || 620;
    const height = fullMap.clientHeight || 390;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    fullMap.width = Math.round(width * dpr);
    fullMap.height = Math.round(height * dpr);
    full.setTransform(dpr, 0, 0, dpr, 0, 0);
    hitPins = [];
    const baseView = { x: 0, z: -16, span: mode === 'overview' ? 540 : 268 };
    const view = {
      x: baseView.x + cameraState.panX,
      z: baseView.z + cameraState.panZ,
      span: baseView.span / cameraState.zoom
    };
    const projection = mapProjection(view, width, height);
    lastProjection = projection;
    paintTerrain(full, projection, width, height, true, mode === 'overview', {
      discoveredSet: discovered,
      hitPins,
      doc,
      showFog: options.showFog !== false,
      visitedCells,
      playerPos: position,
      echoes: options.echoes,
      quests: options.quests,
      waypoint,
      zoom: cameraState.zoom,
      valleyId
    });
    const x = projection.toX(position.x), z = projection.toY(position.z);
    const inside = x >= 0 && z >= 0 && x <= width && z <= height;
    if (inside) {
      playerMarker(full, Math.max(11, Math.min(width - 11, x)),
        Math.max(11, Math.min(height - 11, z)), yaw, 11);
    }
    return inside;
  }

  return {
    drawMini, drawFull, markDiscovered, getDiscovered, pickPlace,
    revealAt, setWaypoint, clearWaypoint, getWaypoint, setValley,
    setZoom, panBy, resetView, screenToWorld,
    get zoom() { return cameraState.zoom; }
  };
}
