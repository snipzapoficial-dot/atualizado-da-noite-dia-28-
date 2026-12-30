import * as THREE from 'three';

// 20 melhorias visuais e vivas para os lagos (instanciadas e leves, sem PointLights extras):
// 1. Margem arenosa e úmida         2. Espuma animada nas bordas
// 3. Pedras de margem musgosas      4. Seixos submersos rasos
// 5. Vitórias-régias / nenúfares    6. Flores de lótus
// 7. Taboas entre os juncos         8. Troncos caídos à deriva
// 9. Banco rústico na margem       10. Píer com tábuas, cordas e escada
// 11. Lampião no píer (emissivo)   12. Barquinho a remo ancorado e balançando
// 13. Boias de pesca flutuantes    14. Vara de pesca apoiada no píer
// 15. Cardume de peixes coloridos  16. Patos deslizando na água
// 17. Libélulas sobre os nenúfares 18. Ondas concêntricas expansivas
// 19. Vaga-lumes noturnos no lago  20. Névoa baixa suave sobre a superfície

let shared = null;

function makeGlowTex(inner, mid) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function getShared() {
  if (shared) return shared;

  const lilyGeo = new THREE.CircleGeometry(0.55, 14, 0.22, Math.PI * 1.86);
  lilyGeo.rotateX(-Math.PI / 2);

  const lotusPetalGeo = new THREE.ConeGeometry(0.14, 0.26, 6);
  lotusPetalGeo.rotateX(Math.PI * 0.42);

  const sandRimGeo = new THREE.RingGeometry(0.96, 1.14, 52);
  sandRimGeo.rotateX(-Math.PI / 2);

  const foamGeo = new THREE.RingGeometry(0.93, 1.005, 52);
  foamGeo.rotateX(-Math.PI / 2);

  const rippleRingGeo = new THREE.RingGeometry(0.84, 1.0, 28);
  rippleRingGeo.rotateX(-Math.PI / 2);

  const boulderGeo = new THREE.DodecahedronGeometry(0.5, 1);
  boulderGeo.scale(1.18, 0.68, 0.96);

  const pebbleGeo = new THREE.SphereGeometry(0.22, 7, 5);
  pebbleGeo.scale(1.2, 0.42, 0.95);

  const cattailStemGeo = new THREE.CylinderGeometry(0.025, 0.032, 1.45, 5);
  const cattailHeadGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.28, 7);

  const logGeo = new THREE.CylinderGeometry(0.22, 0.26, 3.6, 8);
  logGeo.rotateZ(Math.PI / 2);

  const plankGeo = new THREE.BoxGeometry(0.46, 0.14, 2.24);
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.9, 7);
  const ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 5);
  ropeGeo.rotateZ(Math.PI / 2);

  const boatHullGeo = new THREE.BoxGeometry(2.5, 0.42, 1.16);
  const boatBowGeo = new THREE.ConeGeometry(0.82, 0.85, 4);
  boatBowGeo.rotateZ(-Math.PI / 2);
  boatBowGeo.rotateX(Math.PI / 4);
  const boatSeatGeo = new THREE.BoxGeometry(0.26, 0.08, 1.02);
  const oarGeo = new THREE.CylinderGeometry(0.026, 0.032, 1.95, 5);
  oarGeo.rotateZ(Math.PI / 2);

  const fishBodyGeo = new THREE.ConeGeometry(0.11, 0.46, 6);
  fishBodyGeo.rotateX(Math.PI / 2);
  fishBodyGeo.scale(0.62, 0.82, 1);

  const duckBodyGeo = new THREE.SphereGeometry(0.22, 8, 6);
  duckBodyGeo.scale(0.95, 0.68, 1.35);
  const duckHeadGeo = new THREE.SphereGeometry(0.11, 7, 6);
  const duckBeakGeo = new THREE.ConeGeometry(0.045, 0.12, 5);
  duckBeakGeo.rotateX(Math.PI / 2);

  const dragonflyBodyGeo = new THREE.CylinderGeometry(0.016, 0.012, 0.28, 4);
  dragonflyBodyGeo.rotateX(Math.PI / 2);
  const dragonflyWingGeo = new THREE.PlaneGeometry(0.26, 0.06);
  dragonflyWingGeo.rotateX(-Math.PI / 2);

  const mistGeo = new THREE.PlaneGeometry(1, 1);
  mistGeo.rotateX(-Math.PI / 2);

  const buoyGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const rodGeo = new THREE.CylinderGeometry(0.015, 0.032, 2.5, 5);
  const lineGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.9, 4);
  const lampGlassGeo = new THREE.BoxGeometry(0.24, 0.3, 0.24);
  const lampCapGeo = new THREE.ConeGeometry(0.24, 0.16, 4);
  const ladderRailGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.35, 5);
  const ladderRungGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.56, 5);
  ladderRungGeo.rotateX(Math.PI / 2);

  const glowTex = makeGlowTex('rgba(255,222,148,0.95)', 'rgba(255,168,68,0.34)');
  const mistTex = makeGlowTex('rgba(224,244,246,0.28)', 'rgba(205,234,240,0.12)');
  const fireflyTex = makeGlowTex('rgba(255,244,160,0.95)', 'rgba(182,255,138,0.35)');

  shared = {
    lilyGeo, lotusPetalGeo, sandRimGeo, foamGeo, rippleRingGeo,
    boulderGeo, pebbleGeo, cattailStemGeo, cattailHeadGeo, logGeo,
    plankGeo, postGeo, ropeGeo, boatHullGeo, boatBowGeo, boatSeatGeo, oarGeo,
    fishBodyGeo, duckBodyGeo, duckHeadGeo, duckBeakGeo,
    dragonflyBodyGeo, dragonflyWingGeo, mistGeo, buoyGeo, rodGeo, lineGeo,
    lampGlassGeo, lampCapGeo, ladderRailGeo, ladderRungGeo,
    glowTex, mistTex, fireflyTex,
    sandMat: new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 0.96, side: THREE.DoubleSide }),
    foamMat: new THREE.MeshBasicMaterial({ color: 0xeafbfa, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
    rippleMat: new THREE.MeshBasicMaterial({ color: 0xdff8fa, transparent: true, opacity: 0.52, depthWrite: false, side: THREE.DoubleSide }),
    lilyMat: new THREE.MeshStandardMaterial({ color: 0x4f8a42, roughness: 0.72, side: THREE.DoubleSide }),
    lotusMat: new THREE.MeshStandardMaterial({ color: 0xf6a9c4, roughness: 0.55, emissive: 0x521d32, emissiveIntensity: 0.14 }),
    boulderMat: new THREE.MeshStandardMaterial({ color: 0x767b72, roughness: 0.94 }),
    pebbleMat: new THREE.MeshStandardMaterial({ color: 0x8d8774, roughness: 0.88 }),
    cattailStemMat: new THREE.MeshStandardMaterial({ color: 0x628044, roughness: 0.9 }),
    cattailHeadMat: new THREE.MeshStandardMaterial({ color: 0x5a3421, roughness: 0.96 }),
    driftwoodMat: new THREE.MeshStandardMaterial({ color: 0x6c533c, roughness: 0.95 }),
    woodPlankMat: new THREE.MeshStandardMaterial({ color: 0x7a5436, roughness: 0.92 }),
    woodDarkMat: new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.95 }),
    ropeMat: new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.96 }),
    boatMat: new THREE.MeshStandardMaterial({ color: 0x6d472c, roughness: 0.88 }),
    lanternGlassMat: new THREE.MeshStandardMaterial({ color: 0xffe4ad, emissive: 0xffa842, emissiveIntensity: 1.4, roughness: 0.28 }),
    fishMat: new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.4, emissive: 0x5c2208, emissiveIntensity: 0.22 }),
    duckWhiteMat: new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.8 }),
    duckMallardMat: new THREE.MeshStandardMaterial({ color: 0x265947, roughness: 0.6 }),
    duckBeakMat: new THREE.MeshStandardMaterial({ color: 0xe8a030, roughness: 0.5 }),
    dragonflyMat: new THREE.MeshStandardMaterial({ color: 0x45d8e8, emissive: 0x1e6b7c, emissiveIntensity: 0.45, roughness: 0.28 }),
    wingMat: new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false }),
    buoyRedMat: new THREE.MeshStandardMaterial({ color: 0xd94b3d, roughness: 0.45 }),
    buoyWhiteMat: new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.5 }),
    mistMat: new THREE.MeshBasicMaterial({ map: mistTex, color: 0xdff2f4, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }),
    lanternHaloMat: new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf82, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.38 }),
    fireflyMat: new THREE.PointsMaterial({ map: fireflyTex, color: 0xf5ff9c, size: 0.36, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
  };
  return shared;
}

function lakePoint(lake, angle, rScale) {
  const mod = lake.lobeA
    ? (1 + lake.lobeA * Math.sin(angle * 3 + lake.lobePhase) + lake.lobeB * Math.cos(angle * 2 - lake.lobePhase * 0.7))
    : 1;
  const lx = Math.cos(angle) * lake.rx * mod * rScale;
  const lz = Math.sin(angle) * lake.rz * mod * rScale;
  const c = Math.cos(lake.angle || 0);
  const s = Math.sin(lake.angle || 0);
  return {
    x: lake.x + lx * c - lz * s,
    z: lake.z + lx * s + lz * c
  };
}

export function decorateLake(lake, root, rnd, earthHeight, circles, options = {}) {
  const s = getShared();
  const isValley = Boolean(options.isValley);
  const group = new THREE.Group();
  group.name = `Detalhes do Lago`;
  root.add(group);

  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  const animState = {
    cx: lake.x,
    cz: lake.z,
    y: lake.y,
    foam: null,
    boat: null,
    boatBaseY: lake.y + 0.08,
    lanternHalo: null,
    lanternGlass: null,
    fish: [],
    ducks: [],
    dragonflies: [],
    ripples: [],
    mistPlanes: [],
    fireflies: null,
    fireflyBase: null,
    buoys: [],
    night: 0
  };

  // 1. Margem arenosa e úmida + 2. Espuma animada nas bordas
  const sandRim = new THREE.Mesh(s.sandRimGeo, s.sandMat);
  sandRim.position.set(lake.x, lake.y + 0.04, lake.z);
  sandRim.scale.set(lake.rx * 1.02, 1, lake.rz * 1.02);
  sandRim.rotation.y = -(lake.angle || 0);
  sandRim.receiveShadow = true;
  group.add(sandRim);

  const foam = new THREE.Mesh(s.foamGeo, s.foamMat.clone());
  foam.position.set(lake.x, lake.y + 0.06, lake.z);
  foam.scale.set(lake.rx * 1.01, 1, lake.rz * 1.01);
  foam.rotation.y = -(lake.angle || 0);
  group.add(foam);
  animState.foam = { mesh: foam, rx: lake.rx, rz: lake.rz, phase: rnd() * 6.28 };

  // 3. Pedras de margem musgosas (InstancedMesh)
  const boulderCount = isValley ? 26 : 16;
  const boulders = new THREE.InstancedMesh(s.boulderGeo, s.boulderMat, boulderCount);
  for (let i = 0; i < boulderCount; i++) {
    const a = (i / boulderCount) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    const p = lakePoint(lake, a, 0.99 + rnd() * 0.14);
    const sc = 0.55 + rnd() * 1.25;
    pose.position.set(p.x, earthHeight(p.x, p.z) + sc * 0.14, p.z);
    pose.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3);
    pose.scale.set(sc * (0.9 + rnd() * 0.45), sc * (0.6 + rnd() * 0.4), sc * (0.9 + rnd() * 0.4));
    pose.updateMatrix();
    boulders.setMatrixAt(i, pose.matrix);
    boulders.setColorAt(i, tint.setHex(i % 3 === 0 ? 0x6f7f63 : i % 3 === 1 ? 0x868a82 : 0x6c6e68));
  }
  boulders.receiveShadow = true;
  boulders.computeBoundingSphere();
  group.add(boulders);

  // 4. Seixos submersos rasos perto da margem
  const pebbleCount = isValley ? 36 : 20;
  const pebbles = new THREE.InstancedMesh(s.pebbleGeo, s.pebbleMat, pebbleCount);
  for (let i = 0; i < pebbleCount; i++) {
    const a = rnd() * Math.PI * 2;
    const p = lakePoint(lake, a, 0.72 + rnd() * 0.22);
    const sc = 0.65 + rnd() * 1.1;
    pose.position.set(p.x, lake.y - 0.14 - rnd() * 0.12, p.z);
    pose.rotation.set(0, rnd() * 6.28, 0);
    pose.scale.set(sc, sc, sc);
    pose.updateMatrix();
    pebbles.setMatrixAt(i, pose.matrix);
    pebbles.setColorAt(i, tint.setHex(i % 2 === 0 ? 0x99907a : 0x77715f));
  }
  pebbles.computeBoundingSphere();
  group.add(pebbles);

  // 5. Vitórias-régias / nenúfares + 6. Flores de lótus
  const lilySpots = [];
  const clusters = isValley ? 4 : 2;
  for (let cl = 0; cl < clusters; cl++) {
    const baseAngle = 0.6 + cl * (Math.PI * 2 / clusters) + rnd() * 0.5;
    const n = isValley ? 6 : 5;
    for (let j = 0; j < n; j++) {
      const a = baseAngle + (rnd() - 0.5) * 0.36;
      const r = 0.58 + rnd() * 0.24;
      const p = lakePoint(lake, a, r);
      lilySpots.push({ x: p.x, z: p.z, s: 0.65 + rnd() * 0.75, rot: rnd() * 6.28, hasLotus: j % 3 === 0 });
    }
  }
  if (lilySpots.length) {
    const lilies = new THREE.InstancedMesh(s.lilyGeo, s.lilyMat, lilySpots.length);
    const lotusList = lilySpots.filter((l) => l.hasLotus);
    lilySpots.forEach((l, i) => {
      pose.position.set(l.x, lake.y + 0.055, l.z);
      pose.rotation.set(0, l.rot, 0);
      pose.scale.set(l.s, 1, l.s);
      pose.updateMatrix();
      lilies.setMatrixAt(i, pose.matrix);
      lilies.setColorAt(i, tint.setHex(i % 2 === 0 ? 0x4f8e42 : 0x629e4c));
    });
    lilies.receiveShadow = true;
    lilies.computeBoundingSphere();
    group.add(lilies);

    if (lotusList.length) {
      const lotusCount = lotusList.length * 4;
      const lotuses = new THREE.InstancedMesh(s.lotusPetalGeo, s.lotusMat, lotusCount);
      let idx = 0;
      for (const l of lotusList) {
        const col = idx % 8 === 0 ? 0xfff0f5 : 0xf6a6c1;
        for (let p = 0; p < 4; p++) {
          const pa = (p / 4) * Math.PI * 2 + l.rot;
          pose.position.set(l.x + Math.cos(pa) * 0.08, lake.y + 0.14, l.z + Math.sin(pa) * 0.08);
          pose.rotation.set(0.15, pa, 0);
          pose.scale.setScalar(0.8 + l.s * 0.25);
          pose.updateMatrix();
          lotuses.setMatrixAt(idx, pose.matrix);
          lotuses.setColorAt(idx, tint.setHex(col));
          idx += 1;
        }
      }
      lotuses.computeBoundingSphere();
      group.add(lotuses);
    }
  }

  // 7. Taboas (cattails) entre os juncos
  const cattailCount = isValley ? 26 : 14;
  const stems = new THREE.InstancedMesh(s.cattailStemGeo, s.cattailStemMat, cattailCount);
  const heads = new THREE.InstancedMesh(s.cattailHeadGeo, s.cattailHeadMat, cattailCount);
  for (let i = 0; i < cattailCount; i++) {
    const a = (i / cattailCount) * Math.PI * 2 + rnd() * 0.18;
    const p = lakePoint(lake, a, 1.01 + rnd() * 0.12);
    const y = earthHeight(p.x, p.z);
    const h = 0.85 + rnd() * 0.45;
    pose.position.set(p.x, y + h * 0.7, p.z);
    pose.rotation.set((rnd() - 0.5) * 0.14, rnd() * 6.28, (rnd() - 0.5) * 0.14);
    pose.scale.set(1, h, 1);
    pose.updateMatrix();
    stems.setMatrixAt(i, pose.matrix);

    pose.position.set(p.x, y + h * 1.24, p.z);
    pose.scale.set(1, 0.9 + rnd() * 0.35, 1);
    pose.updateMatrix();
    heads.setMatrixAt(i, pose.matrix);
  }
  stems.computeBoundingSphere();
  heads.computeBoundingSphere();
  group.add(stems, heads);

  // 8. Tronco caído / madeira à deriva
  const logAngle = isValley ? 2.35 : rnd() * 6.28;
  const lp = lakePoint(lake, logAngle, 0.96);
  const log = new THREE.Mesh(s.logGeo, s.driftwoodMat);
  log.position.set(lp.x, lake.y + 0.08, lp.z);
  log.rotation.set(0.05, -logAngle + 0.45, -0.06);
  log.receiveShadow = true;
  group.add(log);

  // 9. Banco rústico na margem (virado para o lago)
  if (isValley || lake.hasPier) {
    const ba = isValley ? 0.25 : (lake.angle || 0) + 0.55;
    const bp = lakePoint(lake, ba, 1.24);
    const by = earthHeight(bp.x, bp.z);
    const bench = new THREE.Group();
    bench.position.set(bp.x, by, bp.z);
    bench.rotation.y = Math.atan2(lake.x - bp.x, lake.z - bp.z);
    const seat = new THREE.Mesh(s.plankGeo, s.woodPlankMat);
    seat.scale.set(3.6, 0.7, 0.26);
    seat.position.set(0, 0.48, 0);
    const back = new THREE.Mesh(s.plankGeo, s.woodPlankMat);
    back.scale.set(3.6, 0.65, 0.2);
    back.position.set(0, 0.85, -0.26);
    back.rotation.x = -0.18;
    for (const lx of [-0.68, 0.68]) {
      const leg = new THREE.Mesh(s.postGeo, s.woodDarkMat);
      leg.scale.set(0.45, 0.34, 0.45);
      leg.position.set(lx, 0.25, 0);
      bench.add(leg);
    }
    bench.add(seat, back);
    group.add(bench);
    if (circles) circles.push({ x: bp.x, z: bp.z, radius: 0.75 });
  }

  // 10. Píer detalhado + 11. Lampião + 12. Barquinho a remo + 13. Boias + 14. Vara de pesca
  if (isValley || lake.hasPier) {
    const pierAngle = isValley ? -0.35 : (lake.angle || 0);
    const px = lake.x + Math.cos(pierAngle) * (lake.rx * 0.94);
    const pz = lake.z + Math.sin(pierAngle) * (lake.rz * 0.94);
    const pier = new THREE.Group();
    pier.position.set(px, lake.y + 0.44, pz);
    pier.rotation.y = -pierAngle + Math.PI;

    // Tábuas individuais do deck
    const deckCount = 11;
    const planks = new THREE.InstancedMesh(s.plankGeo, s.woodPlankMat, deckCount);
    for (let i = 0; i < deckCount; i++) {
      pose.position.set(-0.3 + i * 0.52, 0, 0);
      pose.rotation.set(0, (rnd() - 0.5) * 0.02, 0);
      pose.scale.set(1, 1, 0.96 + rnd() * 0.06);
      pose.updateMatrix();
      planks.setMatrixAt(i, pose.matrix);
      planks.setColorAt(i, tint.setHex(i % 2 === 0 ? 0x805a3c : 0x6c4b31));
    }
    planks.receiveShadow = true;
    planks.castShadow = true;
    pier.add(planks);

    // Postes com cordas de amarração laterais
    const postXs = [-0.2, 2.3, 4.8];
    for (const dx of postXs) {
      for (const dz of [-1.05, 1.05]) {
        const post = new THREE.Mesh(s.postGeo, s.woodDarkMat);
        post.position.set(dx, 0.25, dz);
        post.castShadow = true;
        pier.add(post);
      }
    }
    for (const dz of [-1.05, 1.05]) {
      const rope1 = new THREE.Mesh(s.ropeGeo, s.ropeMat);
      rope1.scale.set(2.5, 1, 1);
      rope1.position.set(1.05, 0.85, dz);
      const rope2 = new THREE.Mesh(s.ropeGeo, s.ropeMat);
      rope2.scale.set(2.5, 1, 1);
      rope2.position.set(3.55, 0.85, dz);
      pier.add(rope1, rope2);
    }

    // Escada de madeira lateral para o lago
    const ladderX = 4.15;
    for (const lz of [-0.28, 0.28]) {
      const rail = new THREE.Mesh(s.ladderRailGeo, s.woodDarkMat);
      rail.position.set(ladderX + lz, -0.38, -1.16);
      pier.add(rail);
    }
    for (const ly of [-0.1, -0.38, -0.66]) {
      const rung = new THREE.Mesh(s.ladderRungGeo, s.woodPlankMat);
      rung.rotation.y = Math.PI / 2;
      rung.position.set(ladderX, ly, -1.16);
      pier.add(rung);
    }

    // 11. Lampião no poste final do píer (emissivo + halo leve, sem PointLight)
    const lampPost = new THREE.Mesh(s.postGeo, s.woodDarkMat);
    lampPost.scale.set(0.65, 1.45, 0.65);
    lampPost.position.set(4.8, 1.45, 1.05);
    pier.add(lampPost);

    const lampGlassMat = s.lanternGlassMat.clone();
    const lampGlass = new THREE.Mesh(s.lampGlassGeo, lampGlassMat);
    lampGlass.position.set(4.8, 2.65, 1.05);
    pier.add(lampGlass);

    const lampCap = new THREE.Mesh(s.lampCapGeo, s.woodDarkMat);
    lampCap.position.set(4.8, 2.86, 1.05);
    lampCap.rotation.y = Math.PI / 4;
    pier.add(lampCap);

    const halo = new THREE.Sprite(s.lanternHaloMat.clone());
    halo.position.set(4.8, 2.65, 1.05);
    halo.scale.set(2.6, 2.6, 1);
    pier.add(halo);
    animState.lanternHalo = halo;
    animState.lanternGlass = lampGlassMat;

    // 14. Vara de pesca apoiada na ponta do píer
    const rod = new THREE.Mesh(s.rodGeo, s.woodDarkMat);
    rod.position.set(5.4, 1.15, -0.58);
    rod.rotation.z = -0.98;
    const line = new THREE.Mesh(s.lineGeo, s.ropeMat);
    line.position.set(6.42, 0.62, -0.58);
    pier.add(rod, line);

    // 12. Barquinho a remo ancorado ao lado do píer
    const boat = new THREE.Group();
    boat.position.set(3.2, -0.34, 2.35);
    boat.rotation.y = 0.22;
    const hull = new THREE.Mesh(s.boatHullGeo, s.boatMat);
    const bowF = new THREE.Mesh(s.boatBowGeo, s.boatMat);
    bowF.position.set(1.52, 0, 0);
    const bowB = new THREE.Mesh(s.boatBowGeo, s.boatMat);
    bowB.position.set(-1.52, 0, 0);
    bowB.rotation.y = Math.PI;
    const seat1 = new THREE.Mesh(s.boatSeatGeo, s.woodPlankMat);
    seat1.position.set(-0.55, 0.18, 0);
    const seat2 = new THREE.Mesh(s.boatSeatGeo, s.woodPlankMat);
    seat2.position.set(0.55, 0.18, 0);
    const oar1 = new THREE.Mesh(s.oarGeo, s.ropeMat);
    oar1.position.set(0, 0.26, 0.34);
    oar1.rotation.y = 0.14;
    const oar2 = new THREE.Mesh(s.oarGeo, s.ropeMat);
    oar2.position.set(0, 0.26, -0.34);
    oar2.rotation.y = -0.14;
    boat.add(hull, bowF, bowB, seat1, seat2, oar1, oar2);
    pier.add(boat);
    animState.boat = boat;
    animState.boatBaseY = -0.34;

    group.add(pier);

    // 13. Boias de pesca flutuando suavemente
    for (let i = 0; i < 3; i++) {
      const a = pierAngle + (i - 1) * 0.28 + 0.15;
      const bp = lakePoint(lake, a, 0.56 + i * 0.08);
      const buoy = new THREE.Group();
      const bottom = new THREE.Mesh(s.buoyGeo, s.buoyWhiteMat);
      const top = new THREE.Mesh(s.buoyGeo, s.buoyRedMat);
      top.position.y = 0.05;
      top.scale.setScalar(0.84);
      buoy.add(bottom, top);
      buoy.position.set(bp.x, lake.y + 0.04, bp.z);
      group.add(buoy);
      animState.buoys.push({ mesh: buoy, baseY: lake.y + 0.04, phase: rnd() * 6.28 });
    }
  }

  // 15. Cardume de peixes coloridos nadando sob a água
  const fishCount = isValley ? 6 : 4;
  for (let i = 0; i < fishCount; i++) {
    const fMat = s.fishMat.clone();
    fMat.color.setHex(i % 3 === 0 ? 0xff7b34 : i % 3 === 1 ? 0xffcf5c : 0xddebf0);
    const fish = new THREE.Mesh(s.fishBodyGeo, fMat);
    const sc = 0.8 + rnd() * 0.45;
    fish.scale.setScalar(sc);
    const r = (lake.hasIslet ? 0.42 : 0.25) + rnd() * (lake.hasIslet ? 0.34 : 0.42);
    const speed = (0.28 + rnd() * 0.24) * (i % 2 === 0 ? 1 : -1);
    const phase = rnd() * 6.28;
    group.add(fish);
    animState.fish.push({ mesh: fish, rScale: r, speed, phase, depth: 0.16 + rnd() * 0.12 });
  }

  // 16. Patos deslizando calmamente pelo lago
  const duckCount = isValley ? 3 : 2;
  for (let i = 0; i < duckCount; i++) {
    const duck = new THREE.Group();
    const body = new THREE.Mesh(s.duckBodyGeo, s.duckWhiteMat);
    const head = new THREE.Mesh(s.duckHeadGeo, i === 0 ? s.duckMallardMat : s.duckWhiteMat);
    head.position.set(0, 0.18, 0.22);
    const beak = new THREE.Mesh(s.duckBeakGeo, s.duckBeakMat);
    beak.position.set(0, 0.16, 0.34);
    duck.add(body, head, beak);
    group.add(duck);
    animState.ducks.push({
      mesh: duck,
      rScale: (lake.hasIslet ? 0.48 : 0.32) + i * 0.1,
      speed: 0.11 + i * 0.025,
      phase: i * 1.4 + rnd()
    });
  }

  // 17. Libélulas pairando sobre os nenúfares e juncos
  const dfCount = isValley ? 4 : 2;
  for (let i = 0; i < dfCount; i++) {
    const df = new THREE.Group();
    const body = new THREE.Mesh(s.dragonflyBodyGeo, s.dragonflyMat);
    const w1 = new THREE.Mesh(s.dragonflyWingGeo, s.wingMat);
    w1.position.set(0, 0.02, 0.04);
    const w2 = new THREE.Mesh(s.dragonflyWingGeo, s.wingMat);
    w2.position.set(0, 0.02, -0.02);
    w2.scale.set(0.84, 1, 0.84);
    df.add(body, w1, w2);
    group.add(df);
    animState.dragonflies.push({
      mesh: df,
      w1, w2,
      baseA: rnd() * 6.28,
      rScale: 0.68 + rnd() * 0.24,
      phase: rnd() * 6.28,
      speed: 1.5 + rnd() * 0.8
    });
  }

  // 18. Ondas concêntricas expansivas
  const ringCount = isValley ? 4 : 2;
  for (let i = 0; i < ringCount; i++) {
    const rm = s.rippleMat.clone();
    const ring = new THREE.Mesh(s.rippleRingGeo, rm);
    ring.position.set(lake.x, lake.y + 0.075, lake.z);
    group.add(ring);
    animState.ripples.push({ mesh: ring, mat: rm, t: i / ringCount, dur: 2.8 + rnd() * 1.2, angle: rnd() * 6.28, r: 0.2 + rnd() * 0.5 });
  }

  // 19. Vaga-lumes sobre a água ao anoitecer
  const ffCount = isValley ? 22 : 12;
  const ffPos = new Float32Array(ffCount * 3);
  const ffBase = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const p = lakePoint(lake, rnd() * 6.28, 0.2 + Math.sqrt(rnd()) * 0.82);
    const y = lake.y + 0.7 + rnd() * 1.9;
    ffPos[i * 3] = ffBase[i * 3] = p.x;
    ffPos[i * 3 + 1] = ffBase[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = ffBase[i * 3 + 2] = p.z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = s.fireflyMat.clone();
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);
  animState.fireflies = fireflies;
  animState.fireflyBase = ffBase;

  // 20. Névoa baixa suave sobre o lago
  const mistCount = isValley ? 4 : 2;
  for (let i = 0; i < mistCount; i++) {
    const p = lakePoint(lake, (i / mistCount) * Math.PI * 2 + rnd() * 0.5, 0.35 + rnd() * 0.25);
    const plane = new THREE.Mesh(s.mistGeo, s.mistMat);
    const ms = 6.5 + rnd() * 4.5;
    plane.position.set(p.x, lake.y + 0.28 + rnd() * 0.14, p.z);
    plane.scale.set(ms, 1, ms * 0.75);
    group.add(plane);
    animState.mistPlanes.push({ mesh: plane, baseX: p.x, phase: rnd() * 6.28 });
  }

  let time = 0;
  function setNight(n) {
    animState.night = n;
    if (animState.lanternHalo) animState.lanternHalo.material.opacity = 0.22 + n * 0.62;
    if (animState.lanternGlass) animState.lanternGlass.emissiveIntensity = 0.8 + n * 1.9;
    if (animState.fireflies) animState.fireflies.material.opacity = 0.08 + n * 0.78;
  }

  function update(dt, viewerPos = null, low = false) {
    if (viewerPos) {
      const dx = viewerPos.x - animState.cx;
      const dz = viewerPos.z - animState.cz;
      if (dx * dx + dz * dz > 72 * 72) return;
    }
    time += dt;
    // Espuma respirando suavemente
    const fp = 1 + Math.sin(time * 1.25 + animState.foam.phase) * 0.015;
    animState.foam.mesh.scale.set(animState.foam.rx * 1.01 * fp, 1, animState.foam.rz * 1.01 * fp);
    animState.foam.mesh.material.opacity = 0.32 + Math.sin(time * 1.25 + animState.foam.phase) * 0.12;

    // Barco balançando
    if (animState.boat) {
      animState.boat.position.y = animState.boatBaseY + Math.sin(time * 1.55) * 0.045;
      animState.boat.rotation.z = Math.sin(time * 1.15) * 0.04;
      animState.boat.rotation.x = Math.cos(time * 0.92) * 0.025;
    }

    // Boias de pesca
    for (const b of animState.buoys) {
      b.mesh.position.y = b.baseY + Math.sin(time * 2.1 + b.phase) * 0.032;
    }

    if (low) return;

    // Peixes nadando
    for (const f of animState.fish) {
      const a = time * f.speed + f.phase;
      const p = lakePoint(lake, a, f.rScale);
      const np = lakePoint(lake, a + 0.08 * Math.sign(f.speed), f.rScale);
      f.mesh.position.set(p.x, animState.y - f.depth, p.z);
      f.mesh.lookAt(np.x, animState.y - f.depth, np.z);
    }

    // Patos deslizando
    for (const d of animState.ducks) {
      const a = time * d.speed + d.phase;
      const p = lakePoint(lake, a, d.rScale);
      const np = lakePoint(lake, a + 0.1, d.rScale);
      d.mesh.position.set(p.x, animState.y + 0.07 + Math.sin(time * 2.2 + d.phase) * 0.015, p.z);
      d.mesh.lookAt(np.x, animState.y + 0.07, np.z);
    }

    // Libélulas
    for (const df of animState.dragonflies) {
      const a = df.baseA + Math.sin(time * 0.65 + df.phase) * 0.25;
      const p = lakePoint(lake, a, df.rScale);
      df.mesh.position.set(
        p.x + Math.sin(time * df.speed + df.phase) * 0.85,
        animState.y + 0.65 + Math.cos(time * 2.4 + df.phase) * 0.22,
        p.z + Math.cos(time * df.speed * 0.85 + df.phase) * 0.85
      );
      df.mesh.rotation.y = time * 1.4 + df.phase;
      const flap = Math.sin(time * 38 + df.phase) * 0.35;
      df.w1.rotation.z = flap;
      df.w2.rotation.z = -flap;
    }

    // Ondas concêntricas
    for (const r of animState.ripples) {
      r.t += dt / r.dur;
      if (r.t >= 1) {
        r.t = 0;
        r.angle = Math.random() * 6.28;
        r.r = 0.2 + Math.random() * 0.5;
        const p = lakePoint(lake, r.angle, r.r);
        r.mesh.position.set(p.x, animState.y + 0.075, p.z);
      }
      const sc = 0.25 + r.t * 2.1;
      r.mesh.scale.set(sc, 1, sc);
      r.mat.opacity = (1 - r.t) * 0.45;
    }

    // Vaga-lumes
    if (animState.fireflies && animState.night > 0.15) {
      const attr = animState.fireflies.geometry.getAttribute('position');
      const arr = attr.array;
      const base = animState.fireflyBase;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = base[i] + Math.sin(time * 0.9 + i) * 0.45;
        arr[i + 1] = base[i + 1] + Math.cos(time * 1.2 + i * 0.7) * 0.3;
        arr[i + 2] = base[i + 2] + Math.sin(time * 0.75 + i * 1.3) * 0.45;
      }
      attr.needsUpdate = true;
    }

    // Névoa suave
    for (const m of animState.mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(time * 0.18 + m.phase) * 1.6;
    }
  }

  return { update, setNight, dispose() {
    foam.material.dispose();
    if (animState.lanternHalo) animState.lanternHalo.material.dispose();
    if (animState.lanternGlass) animState.lanternGlass.dispose();
    for (const f of animState.fish) f.mesh.material.dispose();
    for (const r of animState.ripples) r.mat.dispose();
    ffGeo.dispose();
    ffMat.dispose();
  }};
}
