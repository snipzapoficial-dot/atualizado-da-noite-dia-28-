// Colisão 2D no plano XZ. Sem THREE: trabalha com vetores simples.
// world = { half, circles:[{x,z,radius}], boxes:[{x,z,halfW,halfD,height}], ellipses?:[{x,z,rx,rz,rot,height}],
//           walk?:{discs:[{x,z,r}], rects:[{x,z,halfW,halfD}]} }
// Área terrestre: world.area = 'ground' com world.ground = { minX,maxX,minZ,maxZ,
//   blocked(x,z) }, world.groundCircles, world.groundBoxes e world.groundEllipses.
export const PLAYER_RADIUS = 0.45;

function hitsCircle(x, z, c, radius) {
  return Math.hypot(x - c.x, z - c.z) < c.radius + radius;
}

function hitsBox(x, z, b, radius) {
  return Math.abs(x - b.x) < b.halfW + radius && Math.abs(z - b.z) < b.halfD + radius;
}

// Teste exato aproximado para elipse orientada expandida por `radius` (Minkowski sum).
function hitsEllipse(x, z, e, radius) {
  const dx = x - e.x;
  const dz = z - e.z;
  const c = Math.cos(e.rot || 0);
  const s = Math.sin(e.rot || 0);
  // Espaço local da elipse (rotação inversa de Y do Three.js)
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const a = Math.max(0.05, e.rx + radius);
  const b = Math.max(0.05, e.rz + radius);
  const nx = lx / a;
  const nz = lz / b;
  return nx * nx + nz * nz < 1;
}

function ellipseNormalAndPush(x, z, e, radius) {
  const dx = x - e.x;
  const dz = z - e.z;
  const c = Math.cos(e.rot || 0);
  const s = Math.sin(e.rot || 0);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const a = Math.max(0.05, e.rx + radius);
  const b = Math.max(0.05, e.rz + radius);
  const qx = lx / a;
  const qz = lz / b;
  const qLen = Math.hypot(qx, qz);
  if (qLen >= 1) return null;
  let plx, plz;
  if (qLen > 1e-6) {
    plx = qx / qLen * a;
    plz = qz / qLen * b;
  } else {
    plx = a;
    plz = 0;
  }
  const nLocalX = plx / (a * a);
  const nLocalZ = plz / (b * b);
  const nLen = Math.hypot(nLocalX, nLocalZ) || 1;
  const nlx = nLocalX / nLen;
  const nlz = nLocalZ / nLen;
  // Converte ponto de saída e normal de volta para o espaço do mundo
  const outX = e.x + plx * c + plz * s;
  const outZ = e.z - plx * s + plz * c;
  const wnX = nlx * c + nlz * s;
  const wnZ = -nlx * s + nlz * c;
  return { px: outX - x + wnX * 0.004, pz: outZ - z + wnZ * 0.004, nx: wnX, nz: wnZ };
}

// Regiões caminháveis: ilhas e pontes. Fora delas não há chão.
function insideWalk(x, z, walk) {
  for (const d of walk.discs || []) if (Math.hypot(x - d.x, z - d.z) <= d.r) return true;
  for (const r of walk.rects || []) if (Math.abs(x - r.x) <= r.halfW && Math.abs(z - r.z) <= r.halfD) return true;
  return false;
}

export function isBlocked(x, z, world, radius = PLAYER_RADIUS, { swim = false } = {}) {
  const half = world.half - radius;
  if (Math.abs(x) > half || Math.abs(z) > half) return true;
  if (world.area === 'ground' && world.ground) {
    const g = world.ground;
    if (x < g.minX + radius || x > g.maxX - radius || z < g.minZ + radius || z > g.maxZ - radius) return true;
    if (g.blocked?.(x, z) || (!swim && g.waterAt?.(x, z) != null)) return true;
    for (const c of world.groundCircles || []) if (hitsCircle(x, z, c, radius)) return true;
    for (const e of world.groundEllipses || []) if (hitsEllipse(x, z, e, radius)) return true;
    for (const b of world.groundBoxes || []) if (hitsBox(x, z, b, radius)) return true;
    return false;
  }
  if (world.walk && !insideWalk(x, z, world.walk)) return true;
  for (const c of world.circles || []) if (hitsCircle(x, z, c, radius)) return true;
  for (const e of world.ellipses || []) if (hitsEllipse(x, z, e, radius)) return true;
  for (const b of world.boxes || []) if (hitsBox(x, z, b, radius)) return true;
  return false;
}

function depenetrateOnce(x, z, circles, ellipses, boxes, radius) {
  let px = 0, pz = 0;
  for (const c of circles) {
    const rx = x - c.x, rz = z - c.z;
    const d = Math.hypot(rx, rz);
    const minD = c.radius + radius;
    if (d < minD) {
      const nx = d > 1e-5 ? rx / d : 1;
      const nz = d > 1e-5 ? rz / d : 0;
      const push = minD - d + 0.006;
      px += nx * push;
      pz += nz * push;
    }
  }
  for (const e of ellipses) {
    const info = ellipseNormalAndPush(x, z, e, radius);
    if (info) {
      px += info.px;
      pz += info.pz;
    }
  }
  for (const b of boxes) {
    const ex = (b.halfW + radius) - Math.abs(x - b.x);
    const ez = (b.halfD + radius) - Math.abs(z - b.z);
    if (ex > 0 && ez > 0) {
      if (ex < ez) px += (x < b.x ? -1 : 1) * (ex + 0.006);
      else pz += (z < b.z ? -1 : 1) * (ez + 0.006);
    }
  }
  return { px, pz };
}

// Resolve X e depois Z com deslizamento tangencial preciso em círculos e elipses orientadas,
// além de destravamento iterativo em 3 passos para cantos apertados.
export function moveAndCollide(x, z, dx, dz, world, radius = PLAYER_RADIUS, options) {
  if (dx === 0 && dz === 0) return { x, z, hitX: false, hitZ: false };

  const isGround = world.area === 'ground' && world.ground;
  const circles = isGround ? (world.groundCircles || []) : (world.circles || []);
  const ellipses = isGround ? (world.groundEllipses || []) : (world.ellipses || []);
  const boxes = isGround ? (world.groundBoxes || []) : (world.boxes || []);

  // Destravamento iterativo caso já esteja dentro de algum colisor.
  if (isBlocked(x, z, world, radius, options)) {
    let curX = x, curZ = z;
    for (let iter = 0; iter < 3; iter++) {
      const { px, pz } = depenetrateOnce(curX, curZ, circles, ellipses, boxes, radius);
      if (Math.abs(px) < 1e-5 && Math.abs(pz) < 1e-5) break;
      curX += px;
      curZ += pz;
      if (!isBlocked(curX, curZ, world, radius, options)) break;
    }
    if (!isBlocked(curX + dx, curZ + dz, world, radius, options)) {
      return { x: curX + dx, z: curZ + dz, hitX: false, hitZ: false };
    }
    if (!isBlocked(curX, curZ, world, radius, options)) {
      x = curX;
      z = curZ;
    }
  }

  let nx = x + dx, nz = z, hitX = false, hitZ = false;
  if (isBlocked(nx, nz, world, radius, options)) {
    nx = x;
    hitX = true;
  }
  nz = z + dz;
  if (isBlocked(nx, nz, world, radius, options)) {
    nz = z;
    hitZ = true;
  }

  // Se ambos os eixos travaram numa curva diagonal (pedra, tronco, montanha, casa, arco),
  // desliza suavemente pela tangente exata da superfície sem quicar para trás!
  if (hitX && hitZ && (dx !== 0 || dz !== 0)) {
    const tx = x + dx, tz = z + dz;
    let bestNrmX = 0, bestNrmZ = 0, bestPen = 0;

    for (const c of circles) {
      const d = Math.hypot(tx - c.x, tz - c.z);
      const pen = (c.radius + radius) - d;
      if (pen > bestPen) {
        const rx = x - c.x, rz = z - c.z;
        const rd = Math.hypot(rx, rz);
        if (rd > 1e-5) {
          bestPen = pen;
          bestNrmX = rx / rd;
          bestNrmZ = rz / rd;
        }
      }
    }
    for (const e of ellipses) {
      const info = ellipseNormalAndPush(tx, tz, e, radius);
      if (info) {
        const pen = Math.hypot(info.px, info.pz);
        if (pen > bestPen) {
          bestPen = pen;
          bestNrmX = info.nx;
          bestNrmZ = info.nz;
        }
      }
    }

    if (bestPen > 0) {
      const dot = dx * bestNrmX + dz * bestNrmZ;
      const tanX = dx - dot * bestNrmX;
      const tanZ = dz - dot * bestNrmZ;
      const tanLen = Math.hypot(tanX, tanZ);
      const stepLen = Math.hypot(dx, dz);
      // Só desliza quando há componente tangencial real (evita quicar para trás batendo de frente).
      if (tanLen > 1e-3 && tanLen > stepLen * 0.14) {
        const sdx = tanX + bestNrmX * 0.002;
        const sdz = tanZ + bestNrmZ * 0.002;
        if (!isBlocked(x + sdx, z + sdz, world, radius, options)) {
          return {
            x: x + sdx,
            z: z + sdz,
            hitX: Math.abs(dx) > 1e-4 && Math.abs(sdx) < Math.abs(dx) * 0.25,
            hitZ: Math.abs(dz) > 1e-4 && Math.abs(sdz) < Math.abs(dz) * 0.25
          };
        }
      }
    }
  }

  return { x: nx, z: nz, hitX, hitZ };
}

// Distância (em xz) até a entrada de uma caixa ao longo de um raio unitário.
function rayBoxDistance(ox, oz, dx, dz, b, radius) {
  const halfW = b.halfW + radius, halfD = b.halfD + radius;
  let enter = -Infinity, exit = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (ox < b.x - halfW || ox > b.x + halfW) return Infinity;
  } else {
    const a = (b.x - halfW - ox) / dx, c = (b.x + halfW - ox) / dx;
    enter = Math.max(enter, Math.min(a, c));
    exit = Math.min(exit, Math.max(a, c));
  }
  if (Math.abs(dz) < 1e-9) {
    if (oz < b.z - halfD || oz > b.z + halfD) return Infinity;
  } else {
    const a = (b.z - halfD - oz) / dz, c = (b.z + halfD - oz) / dz;
    enter = Math.max(enter, Math.min(a, c));
    exit = Math.min(exit, Math.max(a, c));
  }
  if (exit < Math.max(0, enter)) return Infinity;
  return enter > 0 ? enter : 0;
}

// Distância (em xz) até a entrada de uma elipse orientada ao longo de um raio unitário.
function rayEllipseDistance(ox, oz, dx, dz, e, radius) {
  const c = Math.cos(e.rot || 0);
  const s = Math.sin(e.rot || 0);
  const relX = ox - e.x, relZ = oz - e.z;
  const loX = (relX * c - relZ * s) / Math.max(0.05, e.rx + radius);
  const loZ = (relX * s + relZ * c) / Math.max(0.05, e.rz + radius);
  const ldX = (dx * c - dz * s) / Math.max(0.05, e.rx + radius);
  const ldZ = (dx * s + dz * c) / Math.max(0.05, e.rz + radius);
  const A = ldX * ldX + ldZ * ldZ;
  if (A < 1e-9) return Infinity;
  const B = 2 * (loX * ldX + loZ * ldZ);
  const C = loX * loX + loZ * loZ - 1;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return Infinity;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  return t >= 0 ? t : Infinity;
}

// Parâmetro t em [0,1] do ponto livre mais distante entre `from` e `to`.
export function cameraClearDistance(from, to, world, { eyeY = Infinity, minDist = 1.2, radius = 0 } = {}) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const flat = Math.hypot(dx, dz), length = Math.hypot(dx, to.y - from.y, dz);
  if (length < 1e-6) return 0;
  const minT = Math.min(1, minDist / length);
  const ground = world.area === 'ground' && world.ground;
  const circles = ground ? (world.groundCircles || []) : (world.circles || []);
  const ellipses = ground ? (world.groundEllipses || []) : (world.ellipses || []);
  const boxes = ground ? (world.groundBoxes || []) : (world.boxes || []);
  let hit = 1;
  if (flat > 1e-6) {
    const ix = dx / flat, iz = dz / flat;
    for (const c of circles) {
      const relx = c.x - from.x, relz = c.z - from.z;
      const proj = relx * ix + relz * iz;
      const perp2 = relx * relx + relz * relz - proj * proj;
      const paddedRadius = c.radius + radius;
      if (perp2 >= paddedRadius * paddedRadius) continue;
      const enter = proj - Math.sqrt(paddedRadius * paddedRadius - perp2);
      if (enter >= 0) hit = Math.min(hit, enter / flat);
    }
    for (const e of ellipses) {
      if ((e.height ?? Infinity) < eyeY) continue;
      const distance = rayEllipseDistance(from.x, from.z, ix, iz, e, radius);
      if (Number.isFinite(distance)) hit = Math.min(hit, distance / flat);
    }
    for (const b of boxes) {
      if ((b.height ?? Infinity) < eyeY) continue;
      const distance = rayBoxDistance(from.x, from.z, ix, iz, b, radius);
      if (Number.isFinite(distance)) hit = Math.min(hit, distance / flat);
    }
  }
  return Math.max(minT, Math.min(1, hit));
}
