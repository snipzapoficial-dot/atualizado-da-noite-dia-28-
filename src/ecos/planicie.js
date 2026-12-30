import { GROUND_Y } from './terrain.js';
import { createAnimeWorld } from './anime-world.js';

// Terreno plano jogável vestido com o cenário 3D anime cel-shading (estilo DBZ: Kakarot).
export function createPlanicie(scene, world = null) {
  const anime = createAnimeWorld(scene, world);

  return {
    root: anime.root,
    circles: [],
    boxes: [],
    interactables: [],
    portalY: GROUND_Y,
    nature: null,
    setTint() {},
    setValley(valleyId) {
      return anime.setValley(valleyId);
    },
    setNight(v) {
      anime.setNight(v);
    },
    setPerf(opts) {
      anime.setPerf(opts);
    },
    update(dt) {
      anime.update(dt);
    }
  };
}
