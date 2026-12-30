// Layout compartilhado (sem THREE) do novo mapa anime cel-shading.
// Fonte única de verdade para: cenário 3D, colisões sólidas, exclusão de árvores/pedras
// e renderização fiel do minimapa e do mapa completo (M).

export const ANIME_WORLD_SEED = 4219;

export function seededRng(seed = ANIME_WORLD_SEED) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const MESA_PLATEAUS = [0.34, 0.48, 0.24];

// Fator exato da base rochosa (sem parede invisível de segurança ao redor das montanhas).
export const MOUNTAIN_BASE_SCALE = 1.02;

export const ANIME_CLEAR_CIRCLES = [
  { x: 0, z: -18, r: 22 },      // Guild Hall & praça imediata
  { x: 0, z: -1, r: 16 },       // Spawn do jogador e entrada
  { x: 0, z: 16, r: 12 },       // Chegada sul
  { x: 34, z: -42, r: 17.5 },   // Clareira Leste (Imps)
  { x: 0, z: -64, r: 19.5 },    // Vale Norte (Goblins)
  { x: -38, z: -50, r: 19.5 }   // Bosque Oeste (Guardião)
];

export const ANIME_WATER_POOLS = [
  { x: 38, z: -4, rx: 14, rz: 19, name: 'Lagoa Leste' },
  { x: -38, z: -10, rx: 13.5, rz: 17, name: 'Lagoa Oeste' },
  { x: -56, z: -92, rx: 19, rz: 13, name: 'Bacia da Cachoeira' }
];

export const ANIME_WATERFALL = {
  x: -56,
  z: -104,
  cliffX: -56,
  cliffZ: -116,
  radius: 22,
  height: 42,
  plateau: 0.55
};

export const ANIME_ROADS = [
  [[0, 44], [0, 14], [0, -10]],
  [[0, -25], [0, -45], [0, -64]],
  [[8, -8], [20, -18], [26, -30], [34, -42]],
  [[-8, -8], [-22, -20], [-30, -34], [-38, -50]],
  [[14, 6], [28, 14], [48, 22]],
  [[-14, 6], [-28, 12], [-46, 20]]
];

export const ANIME_MESAS = [
  { x: 68, z: -76, r: 15, h: 22, rot: 0, gi: 1 },
  { x: 86, z: -24, r: 14, h: 19, rot: 1.1, gi: 2 },
  { x: -72, z: -62, r: 16, h: 25, rot: 2.2, gi: 0 },
  { x: -82, z: 18, r: 17, h: 21, rot: 3.3, gi: 1 },
  { x: 76, z: 36, r: 16, h: 20, rot: 4.4, gi: 2 },
  { x: -22, z: -108, r: 19, h: 32, rot: 5.5, gi: 0 },
  { x: 28, z: -112, r: 22, h: 36, rot: 6.6, gi: 1 },
  { x: 12, z: 88, r: 18, h: 22, rot: 7.7, gi: 2 },
  { x: -44, z: 78, r: 16, h: 24, rot: 8.8, gi: 0 }
];

// Anel determinístico de 26 montanhas gigantes arredondadas no horizonte
function buildOuterMountains() {
  const rng = seededRng(2026);
  const list = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const dist = 148 + rng() * 98;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const r = 32 + rng() * 34;
    const depthRatio = 0.88 + rng() * 0.24;
    const h = 34 + rng() * 58;
    const rot = rng() * Math.PI * 2;
    list.push({ x, z, r, depthRatio, h, rot, gi: i % MESA_PLATEAUS.length, dark: i % 3 === 0 });
  }
  return list;
}

export const ANIME_OUTER_MOUNTAINS = buildOuterMountains();

export const ANIME_ARCHES = [
  { x: -58, z: 36, rot: 0.5, sc: 1.1 },
  { x: 66, z: -42, rot: -0.7, sc: 1.0 }
];

export const ANIME_HOUSES = [
  { x: 46, z: 22, rot: -2.1, sc: 1.05, roofIdx: 0 },
  { x: 54, z: 15, rot: -2.5, sc: 0.88, roofIdx: 1 },
  { x: -46, z: 20, rot: 1.9, sc: 1.0, roofIdx: 2 },
  { x: -55, z: 11, rot: 2.2, sc: 0.85, roofIdx: 0 },
  { x: 32, z: -74, rot: -0.5, sc: 1.15, roofIdx: 1 },
  { x: -64, z: -36, rot: 1.1, sc: 0.95, roofIdx: 2 }
];

export const ANIME_BRIDGES = [
  { x: 26, z: -4, rotY: 0.08, len: 12.5 },
  { x: -27, z: -10, rotY: -0.1, len: 11.5 }
];

export const ANIME_GUILD = { x: 0, z: -18, name: 'Guilda do Vale' };

export const ANIME_MAP_PLACES = [
  { x: 0, z: -18, name: 'Guilda do Vale', type: 'town', icon: 'castle', priority: 10 },
  { x: 50, z: 18, name: 'Vila Leste', type: 'town', icon: 'village', priority: 9 },
  { x: -50, z: 15, name: 'Vila Oeste', type: 'town', icon: 'village', priority: 9 },
  { x: 38, z: -4, name: 'Lagoa Leste', type: 'water', icon: 'water', priority: 7 },
  { x: -38, z: -10, name: 'Lagoa Oeste', type: 'water', icon: 'water', priority: 7 },
  { x: -56, z: -96, name: 'Cachoeira do Norte', type: 'water', icon: 'water', priority: 8 },
  { x: 34, z: -42, name: 'Clareira Leste', type: 'site', icon: 'shrine', priority: 7 },
  { x: 0, z: -64, name: 'Vale Norte', type: 'site', icon: 'hill', priority: 7 },
  { x: -38, z: -50, name: 'Bosque Oeste', type: 'site', icon: 'forest', priority: 7 },
  { x: -58, z: 36, name: 'Arco Oeste', type: 'landmark', icon: 'arch', priority: 5 },
  { x: 66, z: -42, name: 'Arco Leste', type: 'landmark', icon: 'arch', priority: 5 }
];

export const ANIME_BIOME_MAP_COLORS = {
  vento: { base: '#3ca342', light: '#65c954', cliff: '#7a6c58', cap: '#4ec449', waterDeep: '#137dc0', waterShallow: '#39d8eb', sand: '#c4aa74', road: '#dec087', roof: ['#246bd9', '#20a19a', '#d95c38'] },
  agua: { base: '#3b9f5b', light: '#68cb6f', cliff: '#5b768c', cap: '#44b572', waterDeep: '#116cb0', waterShallow: '#33d8e6', sand: '#bca87f', road: '#d4be92', roof: ['#1e66cc', '#1fa2b8', '#e08338'] },
  rocha: { base: '#5f9440', light: '#8aba54', cliff: '#7c7064', cap: '#769e4d', waterDeep: '#1a6887', waterShallow: '#3ec0cc', sand: '#baa078', road: '#c8a676', roof: ['#b8862f', '#5a6573', '#c45d3b'] },
  areia: { base: '#c49654', light: '#deae68', cliff: '#a85f3c', cap: '#cc864f', waterDeep: '#15768d', waterShallow: '#34cbd0', sand: '#d6b67c', road: '#d49d5e', roof: ['#cc6b2e', '#2e829e', '#d9a238'] },
  fogo: { base: '#6e5b42', light: '#91734d', cliff: '#543e39', cap: '#6e4e3d', waterDeep: '#b83114', waterShallow: '#ff8a36', sand: '#785a47', road: '#856549', roof: ['#b83227', '#593a36', '#e0892b'] },
  animal: { base: '#2c963f', light: '#56c24b', cliff: '#666052', cap: '#31a146', waterDeep: '#127a72', waterShallow: '#38cfb8', sand: '#b8a074', road: '#b89463', roof: ['#2d8a4e', '#c47932', '#2d749c'] }
};

export function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / l2)) : 0;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function isInWaterPool(x, z, pad = 0) {
  for (const w of ANIME_WATER_POOLS) {
    const dx = (x - w.x) / (w.rx + pad);
    const dz = (z - w.z) / (w.rz + pad);
    if (dx * dx + dz * dz < 1) return true;
  }
  return false;
}

export function isClearZone(x, z, extraPad = 0) {
  for (const c of ANIME_CLEAR_CIRCLES) {
    if (Math.hypot(x - c.x, z - c.z) < c.r + extraPad) return true;
  }
  if (distToSegment(x, z, 0, -64, 0, 44) < 5.5 + extraPad) return true;
  if (distToSegment(x, z, 4, -14, 34, -42) < 5.2 + extraPad) return true;
  if (distToSegment(x, z, -4, -14, -38, -50) < 5.2 + extraPad) return true;
  return false;
}

// Verifica se (x, z) colide com montanhas, mesas, cachoeira, arcos, casas ou pontes.
export function isBlockedBySolid(x, z, pad = 0) {
  // Falésia da cachoeira
  if (Math.hypot(x - ANIME_WATERFALL.cliffX, z - ANIME_WATERFALL.cliffZ) < ANIME_WATERFALL.radius * 1.24 + pad) {
    return true;
  }
  // Mesas próximas
  for (const m of ANIME_MESAS) {
    if (Math.hypot(x - m.x, z - m.z) < m.r * 1.26 + pad) return true;
  }
  // Montanhas externas
  for (const m of ANIME_OUTER_MOUNTAINS) {
    const rad = m.r * Math.max(1, m.depthRatio) * 1.26;
    if (Math.hypot(x - m.x, z - m.z) < rad + pad) return true;
  }
  // Arcos naturais (pernas e área do arco)
  for (const a of ANIME_ARCHES) {
    for (const s of [-1, 1]) {
      const lx = a.x + Math.cos(a.rot) * s * 11 * a.sc;
      const lz = a.z - Math.sin(a.rot) * s * 11 * a.sc;
      if (Math.hypot(x - lx, z - lz) < 3.6 * a.sc + pad) return true;
    }
  }
  // Casinhas em cúpula
  for (const h of ANIME_HOUSES) {
    if (Math.hypot(x - h.x, z - h.z) < 4.2 * h.sc + pad) return true;
  }
  // Pontes
  for (const b of ANIME_BRIDGES) {
    if (Math.hypot(x - b.x, z - b.z) < b.len * 0.56 + pad) return true;
  }
  return false;
}
