import type { AnimationClip, Scene, WebGLRenderer } from 'three';
import type { Formasi } from './types';

export type HeroRole = 'assassin' | 'healer' | 'tank';

export const HERO_MODEL_URLS: Record<HeroRole, string> = {
  assassin: '/models/heroes/mobile/assassin-costume-v2.glb',
  healer: '/models/heroes/mobile/healer-costume-v2.glb',
  tank: '/models/heroes/mobile/tank-costume-v2.glb',
};

export const HERO_SHOWCASE_MODEL_URLS: Record<HeroRole, string> = {
  assassin: '/models/heroes/showcase/assassin-costume-v2.glb',
  healer: '/models/heroes/showcase/healer-costume-v2.glb',
  tank: '/models/heroes/showcase/tank-costume-v2.glb',
};

export const HERO_ORIGINAL_MODEL_URLS: Record<HeroRole, string> = {
  assassin: '/models/heroes/showcase/assassin-animated.glb',
  healer: '/models/heroes/showcase/healer-animated.glb',
  tank: '/models/heroes/showcase/tank-animated.glb',
};

export const HERO_ROLE_COLORS: Record<HeroRole, number> = {
  assassin: 0xfbbf24,
  healer: 0x34d399,
  tank: 0x38bdf8,
};

export const FORMASI_TO_ROLE: Record<Formasi, HeroRole> = {
  cumlaude: 'assassin',
  daerah: 'healer',
  umum: 'tank',
};

export const HERO_ROLE_META: Record<
  HeroRole,
  {
    codename: string;
    specialty: string;
    accentText: string;
    badgeClass: string;
    glowClass: string;
    ultTitle: string;
    ultSubtitle: string;
    ultColorHex: string;
  }
> = {
  assassin: {
    codename: 'Striker',
    specialty: 'Fast Burst',
    accentText: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    glowClass: 'from-amber-500/20 via-amber-400/5 to-transparent',
    ultTitle: 'CUMLAUDE OVERDRIVE',
    ultSubtitle: 'Tebasan Kilat Skor Maksimal',
    ultColorHex: '#fbbf24',
  },
  tank: {
    codename: 'Vanguard',
    specialty: 'Heavy Defense',
    accentText: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
    glowClass: 'from-sky-500/20 via-sky-400/5 to-transparent',
    ultTitle: 'PERISAI ABDI NEGARA',
    ultSubtitle: 'Hantaman Benteng Ketahanan',
    ultColorHex: '#38bdf8',
  },
  healer: {
    codename: 'Tactician',
    specialty: 'HP Sustain',
    accentText: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
    glowClass: 'from-emerald-500/20 via-emerald-400/5 to-transparent',
    ultTitle: 'RESTORASI NUSANTARA',
    ultSubtitle: 'Gelombang Pemulihan Nusantara',
    ultColorHex: '#34d399',
  },
};

export function findClipName(clips: AnimationClip[], target: string): string | undefined {
  const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const wanted = normalized(target);
  return clips.find((clip) => normalized(clip.name).includes(wanted))?.name;
}

export async function createHeroGltfLoader() {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/**
 * Image-Based Lighting (PMREM + RoomEnvironment) agar material PBR metalik/kulit
 * pada model .glb punya pantulan realistis dan tidak terlihat seperti plastik matte.
 */
export async function applySceneEnvironment(
  THREE: typeof import('three'),
  renderer: WebGLRenderer,
  scene: Scene,
  intensity = 0.72
): Promise<() => void> {
  try {
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    envScene.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
    };
  } catch {
    return () => {};
  }
}
