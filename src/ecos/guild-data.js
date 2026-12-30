// Dados puros das Guildas Elementais, Vales, Missões e Exército Recrutável.
// Sem DOM ou THREE para manter fácil leitura e reaproveitamento.

export const STARTING_GOLD = 150;

export const VALLEYS = Object.freeze([
  Object.freeze({
    id: 'vento',
    name: 'Vento / Aurora',
    city: 'Cidade das Brisas Altas',
    guildName: 'Guilda Aurora',
    shortDesc: 'Moinhos brancos, brisas suaves e estandartes ciano.',
    bonusLabel: '+10% velocidade de movimento',
    speedMult: 1.1,
    hpBonus: 0,
    energyBonus: 0,
    goldMult: 1,
    dmgMult: 1,
    extraPotions: 0,
    beastDiscount: 1,
    primary: '#2ab7c9',
    accent: '#d8f9ff',
    roof: 0x1f6e78,
    banner: 0x1f7b8a,
    trim: 0xd4b05c,
    carpet: 0x206f7e,
    stone: 0xcfd6dc,
    plazaTint: 0xe6f2f4,
    groundColor: 0xdde7e8,
    emblem: 'wind'
  }),
  Object.freeze({
    id: 'agua',
    name: 'Água',
    city: 'Cidade das Correntes',
    guildName: 'Guilda das Correntes',
    shortDesc: 'Canais turquesa, pontes de pedra e cúpulas azuis.',
    bonusLabel: '+25 Luz máxima',
    speedMult: 1,
    hpBonus: 0,
    energyBonus: 25,
    goldMult: 1,
    dmgMult: 1,
    extraPotions: 0,
    beastDiscount: 1,
    primary: '#2c8ee6',
    accent: '#cceaff',
    roof: 0x1c4f8a,
    banner: 0x1e66b3,
    trim: 0xd8b86a,
    carpet: 0x1d5d9c,
    stone: 0xd4dfe8,
    plazaTint: 0xdbeaf6,
    groundColor: 0xd2e2eb,
    emblem: 'water'
  }),
  Object.freeze({
    id: 'rocha',
    name: 'Rocha',
    city: 'Cidade do Pilar Eterno',
    guildName: 'Guilda do Pilar',
    shortDesc: 'Muralhas de granito, ouro forjado e estátuas antigas.',
    bonusLabel: '+30 Vida máxima',
    speedMult: 1,
    hpBonus: 30,
    energyBonus: 0,
    goldMult: 1,
    dmgMult: 1,
    extraPotions: 0,
    beastDiscount: 1,
    primary: '#c9a24b',
    accent: '#f0e6cf',
    roof: 0x4c4f56,
    banner: 0x5c4f33,
    trim: 0xe0ba60,
    carpet: 0x6f5a30,
    stone: 0xbcb7ae,
    plazaTint: 0xdcd7cd,
    groundColor: 0xcfc9be,
    emblem: 'rock'
  }),
  Object.freeze({
    id: 'areia',
    name: 'Areia',
    city: 'Cidade das Dunas Veladas',
    guildName: 'Guilda das Dunas',
    shortDesc: 'Arcos de arenito, tendas âmbar e brasões solares.',
    bonusLabel: '+15% ouro em missões e abates',
    speedMult: 1,
    hpBonus: 0,
    energyBonus: 0,
    goldMult: 1.15,
    dmgMult: 1,
    extraPotions: 0,
    beastDiscount: 1,
    primary: '#e09b3d',
    accent: '#ffebc2',
    roof: 0x8c5c2e,
    banner: 0xb85f27,
    trim: 0xf0c259,
    carpet: 0xa15129,
    stone: 0xdcc49a,
    plazaTint: 0xead8b5,
    groundColor: 0xe3cfab,
    emblem: 'sand'
  }),
  Object.freeze({
    id: 'fogo',
    name: 'Fogo',
    city: 'Cidade da Forja Ardente',
    guildName: 'Guilda da Forja',
    shortDesc: 'Basalto escuro, braseiros acesos e estandartes carmesim.',
    bonusLabel: '+15% dano em combate',
    speedMult: 1,
    hpBonus: 0,
    energyBonus: 0,
    goldMult: 1,
    dmgMult: 1.15,
    extraPotions: 0,
    beastDiscount: 1,
    primary: '#e05336',
    accent: '#ffd8bf',
    roof: 0x3d2222,
    banner: 0x992622,
    trim: 0xebaa4f,
    carpet: 0x7d231e,
    stone: 0x7c7371,
    plazaTint: 0xc2b2ad,
    groundColor: 0x9b8f8b,
    emblem: 'fire'
  }),
  Object.freeze({
    id: 'animal',
    name: 'Animal / Selva',
    city: 'Cidade dos Vínculos Naturais',
    guildName: 'Guilda dos Vínculos',
    shortDesc: 'Totens de madeira, musgo verde e lobos guardiões.',
    bonusLabel: '+2 poções e Fera Aliada -20%',
    speedMult: 1,
    hpBonus: 0,
    energyBonus: 0,
    goldMult: 1,
    dmgMult: 1,
    extraPotions: 2,
    beastDiscount: 0.8,
    primary: '#52b058',
    accent: '#e0f7d8',
    roof: 0x365933,
    banner: 0x377842,
    trim: 0xd6b55a,
    carpet: 0x2f6939,
    stone: 0xb7c2b0,
    plazaTint: 0xd2e0c8,
    groundColor: 0xc1d3b5,
    emblem: 'beast'
  })
]);

export const VALLEY_BY_ID = Object.freeze(
  Object.fromEntries(VALLEYS.map((v) => [v.id, v]))
);

export function getValley(id) {
  return VALLEY_BY_ID[id] || VALLEYS[0];
}

export const ALLY_CLASSES = Object.freeze([
  Object.freeze({
    id: 'espadachim',
    name: 'Espadachim',
    role: 'Ataque corpo a corpo',
    desc: 'Avança com lâmina rápida e golpe forte em área.',
    cost: 220,
    hp: 115,
    dmg: 18,
    range: 2.3,
    cooldown: 1.05,
    speed: 6.4,
    heal: 0,
    color: '#3aa0ff',
    primaryHex: 0x2868b8,
    accentHex: 0x7be0ff,
    icon: 'sword'
  }),
  Object.freeze({
    id: 'curandeira',
    name: 'Curandeira',
    role: 'Cura e suporte',
    desc: 'Restaura sua Vida e a do grupo com pulso de luz verde.',
    cost: 260,
    hp: 90,
    dmg: 10,
    range: 7.5,
    cooldown: 1.6,
    speed: 5.8,
    heal: 16,
    healCooldown: 4.5,
    color: '#52d478',
    primaryHex: 0x2d8a4f,
    accentHex: 0xa4ffba,
    icon: 'staff'
  }),
  Object.freeze({
    id: 'defensor',
    name: 'Defensor',
    role: 'Tanque com escudo',
    desc: 'Muita Vida. Intercepta monstros próximos e segura o combate.',
    cost: 240,
    hp: 185,
    dmg: 12,
    range: 2.1,
    cooldown: 1.35,
    speed: 5.6,
    heal: 0,
    color: '#d9b55c',
    primaryHex: 0x5c6d82,
    accentHex: 0xe6c366,
    icon: 'shield'
  }),
  Object.freeze({
    id: 'arqueiro',
    name: 'Arqueiro',
    role: 'Ataque à distância',
    desc: 'Mantém distância segura e dispara flechas rápidas.',
    cost: 250,
    hp: 85,
    dmg: 16,
    range: 12.5,
    cooldown: 1.15,
    speed: 6.6,
    heal: 0,
    color: '#6ec96b',
    primaryHex: 0x3b6e39,
    accentHex: 0xb6ff94,
    icon: 'bow'
  }),
  Object.freeze({
    id: 'lutador',
    name: 'Lutador',
    role: 'Golpes velozes',
    desc: 'Combo ágil de curta distância com grande impacto.',
    cost: 230,
    hp: 125,
    dmg: 15,
    range: 1.9,
    cooldown: 0.72,
    speed: 7.2,
    heal: 0,
    color: '#eb6c44',
    primaryHex: 0xa83b28,
    accentHex: 0xffb866,
    icon: 'fist'
  }),
  Object.freeze({
    id: 'fera',
    name: 'Fera Aliada',
    role: 'Lobo guardião',
    desc: 'Besta veloz de runas azuis que persegue e derruba inimigos.',
    cost: 290,
    hp: 135,
    dmg: 17,
    range: 2.2,
    cooldown: 0.9,
    speed: 7.8,
    heal: 0,
    color: '#5cc4ff',
    primaryHex: 0x355c99,
    accentHex: 0x9cf0ff,
    icon: 'paw'
  })
]);

export const ALLY_BY_ID = Object.freeze(
  Object.fromEntries(ALLY_CLASSES.map((a) => [a.id, a]))
);

export function getAllyCost(classId, valley) {
  const def = ALLY_BY_ID[classId];
  if (!def) return 9999;
  const mult = classId === 'fera' ? (valley?.beastDiscount ?? 1) : 1;
  return Math.round(def.cost * mult);
}

export const MISSIONS = Object.freeze([
  Object.freeze({
    id: 'imps',
    title: 'Caça aos Imps',
    subtitle: 'Clareira Leste',
    desc: 'Um bando de Imps ameaça os arredores da guilda. Elimine todos para proteger a estrada.',
    reward: 250,
    campPos: Object.freeze({ x: 34, z: -42 }),
    campRadius: 11,
    beaconColor: 0xff7a45,
    difficultyLabel: 'Fácil',
    enemies: Object.freeze([
      { type: 'sentinel', name: 'Imp Batedor', ox: -4, oz: -2, hpScale: 0.8, dmgScale: 0.8, scale: 0.9, gold: 28 },
      { type: 'sentinel', name: 'Imp Batedor', ox: 4, oz: -1, hpScale: 0.8, dmgScale: 0.8, scale: 0.9, gold: 28 },
      { type: 'sentinel', name: 'Imp Saqueador', ox: -2, oz: 4, hpScale: 0.9, dmgScale: 0.9, scale: 0.95, gold: 32 },
      { type: 'sentinel', name: 'Imp Alfa', ox: 1, oz: -5, hpScale: 1.15, dmgScale: 1.0, scale: 1.12, gold: 45, isLeader: true }
    ])
  }),
  Object.freeze({
    id: 'camp',
    title: 'Acampamento Goblin',
    subtitle: 'Vale Norte',
    desc: 'Extermine o vilarejo goblin fortificado com tendas, caldeirão e o temido Goblin Líder.',
    reward: 450,
    campPos: Object.freeze({ x: 0, z: -64 }),
    campRadius: 13.5,
    beaconColor: 0xff4242,
    difficultyLabel: 'Média',
    enemies: Object.freeze([
      { type: 'crystal', name: 'Goblin Vigia', ox: -5, oz: 4, hpScale: 0.95, dmgScale: 0.9, scale: 1.0, gold: 32 },
      { type: 'crystal', name: 'Goblin Vigia', ox: 5, oz: 4, hpScale: 0.95, dmgScale: 0.9, scale: 1.0, gold: 32 },
      { type: 'crystal', name: 'Goblin Saqueador', ox: -6, oz: -3, hpScale: 1.1, dmgScale: 1.0, scale: 1.08, gold: 38 },
      { type: 'sentinel', name: 'Imp Incendiário', ox: 6, oz: -3, hpScale: 1.05, dmgScale: 1.0, scale: 1.0, gold: 42 },
      { type: 'crystal', name: 'Goblin Líder', ox: 0, oz: -6, hpScale: 2.3, dmgScale: 1.35, scale: 1.55, gold: 90, isLeader: true }
    ])
  }),
  Object.freeze({
    id: 'guardian',
    title: 'Guardião da Floresta',
    subtitle: 'Bosque Oeste',
    desc: 'Derrote a escolta de monstros e o enorme Guardião Corrompido que domina o bosque.',
    reward: 700,
    campPos: Object.freeze({ x: -38, z: -50 }),
    campRadius: 14,
    beaconColor: 0xc05cff,
    difficultyLabel: 'Difícil',
    enemies: Object.freeze([
      { type: 'crystal', name: 'Goblin Sombrio', ox: -5, oz: 4, hpScale: 1.2, dmgScale: 1.1, scale: 1.08, gold: 38 },
      { type: 'crystal', name: 'Goblin Sombrio', ox: 5, oz: 4, hpScale: 1.2, dmgScale: 1.1, scale: 1.08, gold: 38 },
      { type: 'sentinel', name: 'Imp Guardião', ox: -6, oz: -4, hpScale: 1.3, dmgScale: 1.15, scale: 1.08, gold: 48 },
      { type: 'sentinel', name: 'Imp Guardião', ox: 6, oz: -4, hpScale: 1.3, dmgScale: 1.15, scale: 1.08, gold: 48 },
      { type: 'sentinel', name: 'Guardião da Floresta', ox: 0, oz: -6, hpScale: 3.1, dmgScale: 1.45, scale: 1.52, gold: 140, isLeader: true }
    ])
  })
]);

export const MISSION_BY_ID = Object.freeze(
  Object.fromEntries(MISSIONS.map((m) => [m.id, m]))
);

export const MAX_PARTY_SIZE = 6;
