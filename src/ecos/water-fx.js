import * as THREE from 'three';

let sharedTex = null;
const waterMaterials = [];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeWaterTexture() {
  if (sharedTex) return sharedTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Base azul-turquesa viva com gradiente orgânico tileável
  ctx.fillStyle = '#3c96ab';
  ctx.fillRect(0, 0, size, size);

  const rnd = seeded(4099);
  // Manchas suaves de profundidade/correnteza (desenhadas com wrap para emenda invisível)
  for (let i = 0; i < 95; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rx = 18 + rnd() * 34;
    const ry = 8 + rnd() * 16;
    const light = rnd() > 0.45;
    const col = light ? 'rgba(130, 224, 238, 0.20)' : 'rgba(22, 86, 108, 0.24)';
    ctx.fillStyle = col;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0.12 * (rnd() - 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Linhas de cáustica e cristas suaves de onda para leitura clara de qualquer ângulo
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 64; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 16 + rnd() * 28;
    const amp = 2 + rnd() * 4;
    ctx.strokeStyle = rnd() > 0.35 ? 'rgba(220, 250, 255, 0.32)' : 'rgba(165, 240, 248, 0.24)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.quadraticCurveTo(x + ox + len * 0.5, y + oy - amp, x + ox + len, y + oy);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedTex = tex;
  return tex;
}

export function createWaterMaterial({
  color = 0x3f9db3,
  emissive = 0x0f4958,
  emissiveIntensity = 0.42,
  fresnelColor = 0xa9ecff,
  opacity = 0.84,
  roughness = 0.14,
  metalness = 0.08,
  repeatX = 1,
  repeatY = 1,
  flowX = 0.035,
  flowY = 0.012
} = {}) {
  const baseTex = makeWaterTexture();
  const map = baseTex ? baseTex.clone() : null;
  if (map) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.needsUpdate = true;
  }

  const uniforms = {
    uFresnelColor: { value: new THREE.Color(fresnelColor) },
    uNight: { value: 0 },
    uBaseOpacity: { value: opacity }
  };

  const mat = new THREE.MeshStandardMaterial({
    color,
    map,
    emissive,
    emissiveIntensity,
    transparent: true,
    opacity,
    roughness,
    metalness,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Reflexo de Fresnel em ângulos rasos (vista lateral): quanto mais de lado o jogador
  // olha, mais brilhante e opaca fica a lâmina d'água — nunca desaparece.
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFresnelColor = uniforms.uFresnelColor;
    shader.uniforms.uNight = uniforms.uNight;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uFresnelColor;
uniform float uNight;`
      )
      .replace(
        '#include <dithering_fragment>',
        `{
  vec3 wN = normalize(normal);
  vec3 wV = normalize(vViewPosition);
  float wNdotV = clamp(abs(dot(wN, wV)), 0.0, 1.0);
  float wFres = pow(max(0.0001, 1.0 - wNdotV), 2.1);
  vec3 skySheen = uFresnelColor * (1.0 - uNight * 0.62);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, skySheen, wFres * 0.72);
  gl_FragColor.a = clamp(gl_FragColor.a + wFres * 0.34, 0.0, 0.98);
}
#include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'ecos-water-fresnel-v1';

  const entry = { mat, map, uniforms, flowX, flowY, baseOpacity: opacity };
  waterMaterials.push(entry);
  return entry;
}

export function setWaterNight(entry, night) {
  if (!entry) return;
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  entry.uniforms.uNight.value = n;
  entry.mat.emissiveIntensity = 0.42 - n * 0.14;
}

export function updateWaterEntry(entry, dt, time) {
  if (!entry) return;
  if (entry.map) {
    entry.map.offset.x = (entry.map.offset.x + entry.flowX * dt) % 1;
    entry.map.offset.y = (entry.map.offset.y + entry.flowY * dt) % 1;
  }
  entry.mat.opacity = Math.min(0.95, entry.baseOpacity + Math.sin(time * 1.15) * 0.035);
}
