import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { loadAnimationLibrary, loadModelPrototype } from '../engine/gltf-cache.js';

// Modelos reais do projeto (Fantasy Races Kit + UAL Universal Skeleton):
// - Female_Ranger.gltf (arqueiras, camponesas, magas, bruxas)
// - Elf_Male.glb (vigias com espada, aldeões, magos, voadores)
// - ual1.glb / ual2.glb (animações esqueléticas compartilhadas)
const MODEL_URLS = {
  ranger: '/models/hero/Female_Ranger.gltf',
  elfo: '/models/races/Elf_Male.glb'
};
const ANIM_URLS = ['/models/hero/ual1.glb', '/models/hero/ual2.glb'];

const _tmpV = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

let cachePromise = null;

function findBone(root, re) {
  let found = null;
  root.traverse((o) => { if (!found && o.isBone && re.test(o.name)) found = o; });
  return found;
}

function collectNodeNames(root) {
  const names = new Set();
  root.traverse((o) => { if (o.name) names.add(o.name); });
  return names;
}

function filterClipForSkeleton(clip, nodeNames) {
  if (!clip) return null;
  const tracks = clip.tracks.filter((t) => {
    const dot = t.name.indexOf('.');
    const node = dot >= 0 ? t.name.slice(0, dot) : t.name;
    return nodeNames.has(node);
  });
  if (!tracks.length) return null;
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function pinClipPelvis(clip, factor, base) {
  if (!clip || !base) return clip;
  for (const track of clip.tracks) {
    if (track.name !== 'pelvis.position') continue;
    const v = track.values;
    for (let i = 0; i < v.length; i += 3) {
      v[i] = base.x + (v[i] - base.x) * factor;
      v[i + 2] = base.z + (v[i + 2] - base.z) * factor;
    }
  }
  return clip;
}

function pickClip(clips, ...patterns) {
  for (const re of patterns) {
    const found = clips.find((c) => re.test(c.name));
    if (found) return found;
  }
  return null;
}

function preparePrototype(gltf, targetHeight) {
  const proto = cloneSkeleton(gltf.scene);
  _box.setFromObject(proto);
  _box.getSize(_size);
  const h = _size.y || 1;
  proto.scale.multiplyScalar(targetHeight / h);
  proto.updateMatrixWorld(true);

  // NPCs da Cidadela olham para +Z (yaw = Math.atan2(dx, dz)).
  const footL = findBone(proto, /^foot_l$/i);
  const ballL = findBone(proto, /^ball_l$/i);
  if (footL && ballL) {
    footL.getWorldPosition(_tmpV);
    ballL.getWorldPosition(_tmpV2);
    if (_tmpV2.z - _tmpV.z < -0.02) {
      proto.rotation.y += Math.PI;
      proto.updateMatrixWorld(true);
    }
  }

  _box.setFromObject(proto);
  _box.getCenter(_center);
  proto.position.x -= _center.x;
  proto.position.y -= _box.min.y;
  proto.position.z -= _center.z;
  proto.updateMatrixWorld(true);
  return proto;
}

function buildClipSet(rawClips, nodeNames) {
  const pick = (...res) => filterClipForSkeleton(pickClip(rawClips, ...res), nodeNames);
  const idle = pick(/^Idle_Loop$/i, /^Idle/i);
  const pelvisTrack = idle?.tracks.find((t) => t.name === 'pelvis.position');
  const base = pelvisTrack ? { x: pelvisTrack.values[0], z: pelvisTrack.values[2] } : null;

  const swordAttackA = pinClipPelvis(pick(/^Sword_Regular_A$/i, /^Sword_Attack$/i), 0.1, base);
  const swordAttackB = pinClipPelvis(pick(/^Sword_Regular_B$/i, /^Sword_Attack$/i), 0.1, base);
  const cast = pinClipPelvis(pick(/^Spell_Simple_Shoot$/i), 0.1, base);
  const shoot = pinClipPelvis(pick(/^Pistol_Shoot$/i, /^OverhandThrow$/i), 0.1, base);

  return {
    idle,
    idleTalk: pick(/^Idle_Talking_Loop$/i),
    idleFold: pick(/^Idle_FoldArms_Loop$/i),
    idleSword: pick(/^Sword_Idle$/i, /^Idle_Shield_Loop$/i, /^Idle_Loop$/i),
    idleSpell: pick(/^Spell_Simple_Idle_Loop$/i, /^Idle_Loop$/i),
    aim: pick(/^Pistol_Aim_Neutral$/i, /^Pistol_Idle_Loop$/i, /^Idle_Loop$/i),
    walk: pick(/^Walk_Loop$/i),
    walkFormal: pick(/^Walk_Formal_Loop$/i, /^Walk_Loop$/i),
    walkCarry: pick(/^Walk_Carry_Loop$/i, /^Walk_Loop$/i),
    run: pick(/^Sprint_Loop$/i, /^Jog_Fwd_Loop$/i, /^Walk_Loop$/i),
    sit: pick(/^Sitting_Idle_Loop$/i, /^Jump_Loop$/i, /^Idle_Loop$/i),
    fly: pick(/^Swim_Fwd_Loop$/i, /^Jump_Loop$/i, /^Idle_Loop$/i),
    swordAttackA,
    swordAttackB,
    cast,
    shoot
  };
}

// Paletas sutis que preservam as texturas PBR originais dos modelos.
const ROLE_TINTS = {
  villager: [0xe6d2bc, 0xcab092, 0xb8ccb2, 0xd8b4b0],
  sword: [0xdce4ee, 0xcfd7e3],
  archer: [0xc4d9bd, 0xb3caa8],
  mage: [0x9eb8ef, 0xc2a4e8],
  broom: [0x8e72a8, 0x996e7d],
  flyer: [0xdbefff, 0xe8e0ff]
};

const HAIR_TINTS = [0x3d2a1e, 0x7a502c, 0xc6a15b, 0x26242d];

export function loadNpcModels() {
  if (cachePromise) return cachePromise;
  cachePromise = Promise.all([
    loadModelPrototype(MODEL_URLS.ranger).catch(() => null),
    loadModelPrototype(MODEL_URLS.elfo).catch(() => null),
    ...ANIM_URLS.map((u) => loadAnimationLibrary(u).catch(() => []))
  ]).then(([rangerGltf, elfoGltf, ual1 = [], ual2 = []]) => {
    const rawClips = [...ual1, ...ual2];
    const entries = {};
    if (rangerGltf) {
      const proto = preparePrototype(rangerGltf, 1.72);
      entries.ranger = {
        proto,
        clips: buildClipSet(rawClips, collectNodeNames(proto))
      };
    }
    if (elfoGltf) {
      const proto = preparePrototype(elfoGltf, 1.82);
      entries.elfo = {
        proto,
        clips: buildClipSet(rawClips, collectNodeNames(proto))
      };
    }
    if (!entries.ranger && !entries.elfo) {
      cachePromise = null;
      return null;
    }
    return {
      entries,
      matCache: new Map()
    };
  }).catch((err) => {
    cachePromise = null;
    console.warn('Falha ao carregar modelos 3D dos NPCs:', err);
    return null;
  });
  return cachePromise;
}

function getTintedMaterial(matCache, key, sourceMat, colorHex, opts = null) {
  if (!sourceMat) return sourceMat;
  const cacheKey = `${key}:${sourceMat.uuid}:${colorHex}:${opts?.emissive || 0}`;
  let cached = matCache.get(cacheKey);
  if (!cached) {
    cached = sourceMat.clone();
    cached.color.setHex(colorHex);
    if (opts?.roughness != null) cached.roughness = opts.roughness;
    if (opts?.metalness != null) cached.metalness = opts.metalness;
    if (opts?.emissive != null) {
      cached.emissive.setHex(opts.emissive);
      cached.emissiveIntensity = opts.emissiveIntensity ?? 0.25;
    }
    matCache.set(cacheKey, cached);
  }
  return cached;
}

function chooseProtoKey(bundle, role, variant) {
  const { ranger, elfo } = bundle.entries;
  if (!elfo) return 'ranger';
  if (!ranger) return 'elfo';
  if (role === 'archer' || role === 'broom') return 'ranger';
  if (role === 'sword') return variant % 4 === 3 ? 'ranger' : 'elfo';
  if (role === 'mage') return variant % 2 === 0 ? 'elfo' : 'ranger';
  if (role === 'flyer') return variant % 2 === 0 ? 'ranger' : 'elfo';
  // Aldeões: mistura natural de homens e mulheres pelo vale e pela cidade
  return variant % 2 === 0 ? 'elfo' : 'ranger';
}

function attachAtBoneWorld(group, bone, obj, ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0) {
  if (!bone || !obj) return;
  group.updateMatrixWorld(true);
  bone.getWorldPosition(_tmpV);
  obj.position.set(_tmpV.x + ox, _tmpV.y + oy, _tmpV.z + oz);
  obj.rotation.set(rx, ry, rz);
  group.add(obj);
  group.updateMatrixWorld(true);
  bone.attach(obj);
}

export function buildRiggedNpc(bundle, s, role, variant = 0) {
  if (!bundle) return null;
  const protoKey = chooseProtoKey(bundle, role, variant);
  const entry = bundle.entries[protoKey];
  if (!entry) return null;

  const { proto, clips } = entry;
  const model = cloneSkeleton(proto);

  // Variação sutil de estatura para naturalidade (±4%)
  const heightScale = 0.96 + ((variant * 37) % 9) * 0.01;
  model.scale.multiplyScalar(heightScale);

  const tints = ROLE_TINTS[role] || ROLE_TINTS.villager;
  const roleTint = tints[variant % tints.length];
  const hairTint = HAIR_TINTS[variant % HAIR_TINTS.length];
  const castHeroShadow = role === 'sword' || role === 'archer' || role === 'mage' || (role === 'villager' && variant < 4);

  model.traverse((o) => {
    if (!o.isMesh) return;
    const nm = o.name || '';

    // Esconde chifres no Elfo para moradores/guardas humanos da Cidadela
    if (/Horns/i.test(nm) && role !== 'flyer') {
      o.visible = false;
      return;
    }
    // Esconde capuz da Ranger em aldeãs variadas para diferenciar das arqueiras
    if (/Head_Hood/i.test(nm) && (role === 'villager' && variant % 4 === 1)) {
      o.visible = false;
      return;
    }

    o.castShadow = castHeroShadow;
    o.receiveShadow = role !== 'broom' && role !== 'flyer';
    if (o.isSkinnedMesh) o.frustumCulled = false;

    const list = Array.isArray(o.material) ? o.material : [o.material];
    const mapped = list.map((m) => {
      if (/Eyes/i.test(m.name || nm)) return m;
      if (/FantasyHair|Hair/i.test(m.name || nm)) {
        return getTintedMaterial(bundle.matCache, `${protoKey}:hair`, m, role === 'flyer' ? 0xf2dca0 : hairTint);
      }
      const extra = role === 'sword'
        ? { metalness: 0.25, roughness: 0.58 }
        : role === 'flyer'
          ? { emissive: 0x89cfff, emissiveIntensity: 0.14 }
          : null;
      return getTintedMaterial(bundle.matCache, `${protoKey}:${role}:${variant % tints.length}`, m, roleTint, extra);
    });
    o.material = Array.isArray(o.material) ? mapped : mapped[0];
  });

  const group = new THREE.Group();
  const holder = new THREE.Group();
  holder.add(model);
  group.add(holder);

  // Configura AnimationMixer com clipes filtrados para o esqueleto exato
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const makeAction = (clip, once = false) => {
    if (!clip) return null;
    const act = mixer.clipAction(clip);
    if (once) {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = true;
    }
    return act;
  };

  actions.idle = makeAction(
    role === 'sword'
      ? clips.idleSword
      : role === 'mage'
        ? clips.idleSpell
        : role === 'villager' && variant % 3 === 1
          ? clips.idleTalk
          : role === 'villager' && variant % 3 === 2
            ? clips.idleFold
            : clips.idle
  ) || makeAction(clips.idle);

  actions.walk = makeAction(
    role === 'villager' && variant % 3 === 0
      ? clips.walkCarry
      : role === 'mage' || role === 'villager'
        ? clips.walkFormal
        : clips.walk
  ) || makeAction(clips.walk);

  actions.run = makeAction(clips.run || clips.walk);
  actions.aim = makeAction(clips.aim || clips.idle);
  actions.sit = makeAction(clips.sit || clips.idle);
  actions.fly = makeAction(clips.fly || clips.idle);
  actions.attackA = makeAction(clips.swordAttackA, true);
  actions.attackB = makeAction(clips.swordAttackB || clips.swordAttackA, true);
  actions.cast = makeAction(clips.cast, true);
  actions.shoot = makeAction(clips.shoot, true);

  let current = null;
  let currentName = '';
  let oneShot = null;
  let oneShotT = 0;
  let oneShotDur = 0;
  let atkToggle = 0;

  const startBase = (name, act, fade = 0.2, timeScale = 1) => {
    if (!act || current === act) {
      if (act && current === act) act.timeScale = timeScale;
      return;
    }
    current?.fadeOut(fade);
    act.reset();
    act.timeScale = timeScale;
    act.fadeIn(fade).play();
    current = act;
    currentName = name;
  };

  // Inicializa na pose de calibração para anexar equipamentos nos ossos corretos
  const initAct = role === 'broom'
    ? actions.sit
    : role === 'flyer'
      ? actions.fly
      : role === 'archer'
        ? actions.aim
        : actions.idle;
  if (initAct) {
    initAct.reset().play();
    mixer.update(0.01);
    current = initAct;
    currentName = role === 'broom' ? 'sit' : role === 'flyer' ? 'fly' : 'idle';
  }
  group.updateMatrixWorld(true);

  const handR = findBone(model, /^hand_r$/i);
  const handL = findBone(model, /^hand_l$/i);
  const headBone = findBone(model, /^Head$/i);
  const spineBone = findBone(model, /^spine_03$/i) || findBone(model, /^spine_02$/i);

  let cape = null;
  let staffOrb = null;
  let wings = null;
  let auraRing = null;

  // Anexa equipamentos reais diretamente nos ossos do esqueleto
  if (role === 'villager') {
    if (variant % 3 === 0 && handR) {
      const basket = new THREE.Mesh(s.basketGeo, s.straw);
      attachAtBoneWorld(group, handR, basket, 0, -0.08, 0.14, 0, 0, 0);
    }
  } else if (role === 'sword') {
    const capeMat = variant % 2 === 0 ? s.knightRed : s.knightBlue;
    // Capa fluida ancorada nos ombros (em espaço do corpo para balançar sem torção)
    cape = new THREE.Mesh(s.capeGeo, capeMat);
    cape.position.set(0, 1.02, -0.22);
    cape.rotation.x = 0.18;
    holder.add(cape);
    // Escudo medieval no braço esquerdo
    if (handL) {
      const shield = new THREE.Mesh(s.shieldGeo, capeMat);
      attachAtBoneWorld(group, handL, shield, -0.1, 0.02, 0.12, 0, Math.PI / 2, 0);
    }
    // Espada metálica na mão direita
    if (handR) {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(s.swordBladeGeo, s.steel);
      blade.position.y = 0.44;
      blade.castShadow = true;
      const guard = new THREE.Mesh(s.swordGuardGeo, s.gold);
      guard.position.y = 0.02;
      sword.add(blade, guard);
      attachAtBoneWorld(group, handR, sword, 0, -0.02, 0.08, Math.PI / 2.6, 0, 0);
    }
  } else if (role === 'archer') {
    if (spineBone) {
      const quiver = new THREE.Mesh(s.quiverGeo, s.bootMat);
      attachAtBoneWorld(group, spineBone, quiver, 0.14, 0.02, -0.2, 0, 0, 0.35);
    }
    cape = new THREE.Mesh(s.capeGeo, s.rangerGreen);
    cape.position.set(0, 1.0, -0.2);
    cape.rotation.x = 0.2;
    holder.add(cape);
    if (handL) {
      const bow = new THREE.Mesh(s.bowGeo, s.timber);
      attachAtBoneWorld(group, handL, bow, 0, 0, 0.12, 0, Math.PI / 2, -Math.PI * 0.57);
    }
  } else if (role === 'mage') {
    const robeMat = variant % 2 === 0 ? s.mageBlue : s.mageViolet;
    if (headBone) {
      const hat = new THREE.Group();
      const brim = new THREE.Mesh(s.hatBrimGeo, robeMat);
      const cone = new THREE.Mesh(s.hatConeGeo, robeMat);
      cone.position.set(0, 0.28, -0.02);
      cone.rotation.x = -0.14;
      hat.add(brim, cone);
      attachAtBoneWorld(group, headBone, hat, 0, 0.17, 0, 0, 0, 0);
    }
    if (handR) {
      const staffGrp = new THREE.Group();
      const staff = new THREE.Mesh(s.staffGeo, s.timber);
      const orbMat = variant % 2 === 0 ? s.orbCyan : s.orbViolet;
      staffOrb = new THREE.Mesh(s.orbGeo, orbMat);
      staffOrb.position.set(0, 0.96, 0);
      staffGrp.add(staff, staffOrb);
      attachAtBoneWorld(group, handR, staffGrp, 0.02, 0.12, 0.06, 0.14, 0, 0);
    }
    cape = new THREE.Mesh(s.capeGeo, robeMat);
    cape.position.set(0, 1.0, -0.22);
    cape.rotation.x = 0.16;
    holder.add(cape);
  } else if (role === 'broom') {
    if (headBone) {
      const hat = new THREE.Group();
      const brim = new THREE.Mesh(s.hatBrimGeo, s.witchDark);
      const cone = new THREE.Mesh(s.hatConeGeo, s.witchDark);
      cone.position.set(0, 0.3, -0.06);
      cone.rotation.x = -0.28;
      hat.add(brim, cone);
      attachAtBoneWorld(group, headBone, hat, 0, 0.17, 0, 0, 0, 0);
    }
    cape = new THREE.Mesh(s.capeGeo, variant % 2 === 0 ? s.mageViolet : s.bannerRed);
    cape.position.set(0, 1.05, -0.26);
    cape.rotation.x = 0.65;
    holder.add(cape);
    const stick = new THREE.Mesh(s.broomStickGeo, s.timber);
    stick.position.set(0, 0.42, 0.12);
    const straw = new THREE.Mesh(s.broomStrawGeo, s.straw);
    straw.position.set(0, 0.42, -1.03);
    group.add(stick, straw);
    holder.position.y = 0.05;
    holder.rotation.x = 0.18;
  } else if (role === 'flyer') {
    const wl = new THREE.Mesh(s.wingGeo, s.wingMat);
    wl.position.set(-0.56, 1.24, -0.18);
    wl.rotation.y = 0.28;
    const wr = new THREE.Mesh(s.wingGeo, s.wingMat);
    wr.position.set(0.56, 1.24, -0.18);
    wr.rotation.y = -0.28;
    holder.add(wl, wr);
    wings = { wl, wr };
    auraRing = new THREE.Mesh(s.auraRingGeo, s.slashMat);
    auraRing.position.set(0, 0.08, 0);
    group.add(auraRing);
    holder.rotation.x = 0.72;
    holder.position.y = 0.55;
  }

  // Adianta a fase inicial para os NPCs nunca sincronizarem o mesmo passo
  mixer.update(((variant * 1.37) % 3.14) * 0.4);

  function triggerAttack() {
    let act = null;
    if (role === 'sword') {
      atkToggle = 1 - atkToggle;
      act = atkToggle === 0 ? actions.attackA : actions.attackB;
    } else if (role === 'mage') {
      act = actions.cast;
    } else if (role === 'archer') {
      act = actions.shoot;
    }
    if (!act) return;
    if (oneShot) oneShot.fadeOut(0.08);
    if (current) current.fadeOut(0.08);
    act.reset();
    act.timeScale = role === 'sword' ? 1.25 : 1.15;
    act.fadeIn(0.06).play();
    oneShot = act;
    oneShotT = 0;
    oneShotDur = act.getClip().duration / act.timeScale;
  }

  function updateAnim(dt, { moving, chasing, aiming }) {
    if (oneShot) {
      oneShotT += dt;
      if (oneShotT >= oneShotDur - 0.06) {
        oneShot.fadeOut(0.14);
        oneShot = null;
        if (current) current.reset().fadeIn(0.14).play();
      }
    } else if (role === 'broom') {
      startBase('sit', actions.sit, 0.25, 1);
    } else if (role === 'flyer') {
      startBase('fly', actions.fly, 0.25, 0.85);
    } else if (moving) {
      if (chasing && actions.run) startBase('run', actions.run, 0.16, 1.05);
      else startBase('walk', actions.walk, 0.18, role === 'villager' ? 0.92 : 1.02);
    } else if (role === 'archer' && aiming && actions.aim) {
      startBase('aim', actions.aim, 0.14, 1);
    } else {
      startBase('idle', actions.idle, 0.2, 1);
    }
    mixer.update(dt);
  }

  return {
    group,
    rigged: true,
    cape,
    staffOrb,
    wings,
    auraRing,
    triggerAttack,
    updateAnim,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    }
  };
}
