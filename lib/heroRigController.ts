import type {
  AnimationAction,
  Bone,
  Group,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import type { HeroRole } from './heroModels';
import { HERO_ROLE_COLORS } from './heroModels';

export type RigPose =
  | 'idle'
  | 'attack'
  | 'crit'
  | 'hit'
  | 'stun'
  | 'heal'
  | 'ultimate'
  | 'defeat'
  | 'victory';

export interface ActionCurveSample {
  phase: 'anticipation' | 'strike' | 'followThrough';
  anticipation: number;
  strike: number;
  followThrough: number;
  swing01: number;
  lunge: number;
}

/**
 * Kurva 3-beat asimetris dari HumanoidRigController.js (Anticipation -> Strike -> Follow-Through)
 * agar ayunan serangan terasa memiliki beban, kecepatan puncak, dan overshoot alami.
 */
export function sampleActionCurve(
  t01: number,
  windupEnd = 0.24,
  strikeEnd = 0.48
): ActionCurveSample {
  const t = Math.max(0, Math.min(1, Number.isFinite(t01) ? t01 : 0));
  if (t <= windupEnd) {
    const u = t / windupEnd;
    const ease = 1 - Math.pow(1 - u, 2.2);
    return {
      phase: 'anticipation',
      anticipation: ease,
      strike: 0,
      followThrough: 0,
      swing01: -0.26 * ease,
      lunge: -0.18 * ease,
    };
  }
  if (t <= strikeEnd) {
    const u = (t - windupEnd) / (strikeEnd - windupEnd);
    const whip = u * u * (3 - 2 * u);
    const snap = Math.pow(whip, 0.72);
    return {
      phase: 'strike',
      anticipation: 1 - snap,
      strike: snap,
      followThrough: 0,
      swing01: -0.26 + 1.26 * snap,
      lunge: Math.sin(u * Math.PI),
    };
  }
  const u = (t - strikeEnd) / (1 - strikeEnd);
  const settle = 1 - Math.pow(1 - u, 2.3);
  const overshoot = Math.sin(u * Math.PI) * 0.1 * (1 - u);
  return {
    phase: 'followThrough',
    anticipation: 0,
    strike: 1 - settle,
    followThrough: settle,
    swing01: 1 + overshoot - settle,
    lunge: (1 - settle) * 0.22,
  };
}

export interface TripoRigHandles {
  role: HeroRole;
  bones: Partial<Record<string, Bone>>;
  equipmentRoots: Group[];
  weaponTipMarker: Object3D | null;
  animatedProps: Object3D[];
  emissiveMaterials: MeshStandardMaterial[];
  flashUntil: number;
  flashDuration: number;
  flashColorHex: number;
}

/**
 * Mengumpulkan bone rig Tripo (41 tulang), mengkalibrasi envMapIntensity material PBR,
 * dan memasang senjata/atribut 3D langsung ke socket tangan asli (R_Hand / L_Hand)
 * dengan kompensasi skala hierarki otomatis.
 */
export async function setupHeroRig(
  model: Object3D,
  role: HeroRole,
  THREE: typeof import('three'),
  options?: { facingSign?: number; showShield?: boolean }
): Promise<TripoRigHandles> {
  const bones: Partial<Record<string, Bone>> = {};
  const emissiveMaterials: MeshStandardMaterial[] = [];

  model.updateMatrixWorld(true);
  model.traverse((obj) => {
    if ((obj as Bone).isBone) {
      bones[obj.name] = obj as Bone;
    }
    const mesh = obj as Mesh;
    if (mesh.isMesh) {
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const cloned = mats.map((m) => {
        if (!m) return m;
        const std = (m as Material).clone() as MeshStandardMaterial;
        if ('envMapIntensity' in std) {
          std.envMapIntensity = 1.18;
        }
        if ('transparent' in std && std.transparent && (std.opacity === undefined || std.opacity >= 0.99)) {
          std.transparent = false;
          std.depthWrite = true;
        }
        if ('emissive' in std) {
          emissiveMaterials.push(std);
        }
        return std;
      });
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
    }
  });

  const equipmentRoots: Group[] = [];
  const animatedProps: Object3D[] = [];
  let weaponTipMarker: Object3D | null = null;
  const accentHex = HERO_ROLE_COLORS[role];
  const facingSign = options?.facingSign ?? 1;

  const attachSocketProp = (boneName: string, builder: () => Group) => {
    const bone = bones[boneName];
    if (!bone) return null;
    const worldScale = new THREE.Vector3();
    bone.getWorldScale(worldScale);
    const invScale = 1 / Math.max(worldScale.x, 0.01);

    const mount = new THREE.Group();
    mount.name = `Socket_${boneName}_${role}`;
    mount.scale.setScalar(invScale);
    const prop = builder();
    mount.add(prop);
    bone.add(mount);
    equipmentRoots.push(mount);
    return mount;
  };

  // Senjata / Aksesori Tangan Kanan (R_Hand)
  attachSocketProp('R_Hand', () => {
    const group = new THREE.Group();
    // Pegangan tegak lurus genggaman tangan Tripo (+Y masuk telapak -> condong ke depan +Z)
    group.rotation.set(Math.PI * 0.44, 0, facingSign * 0.08);
    group.position.set(0, 0.04, 0.02);

    if (role === 'assassin') {
      // Bilah Energi Emas (Photon Blade)
      const hilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 })
      );
      group.add(hilt);

      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.022, 0.036),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          metalness: 0.9,
          roughness: 0.2,
          emissive: accentHex,
          emissiveIntensity: 0.45,
        })
      );
      guard.position.y = 0.075;
      group.add(guard);

      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.03, 0.56, 4),
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0.92,
        })
      );
      blade.position.y = 0.36;
      blade.scale.set(0.55, 1, 1.3);
      group.add(blade);

      const bladeAura = new THREE.Mesh(
        new THREE.ConeGeometry(0.046, 0.6, 4),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bladeAura.position.y = 0.36;
      bladeAura.scale.set(0.65, 1, 1.45);
      group.add(bladeAura);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.64, 0);
      group.add(tip);
      weaponTipMarker = tip;
    } else if (role === 'healer') {
      // Tongkat Orb Kristal Nusantara (Emerald Staff)
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, 0.78, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 })
      );
      shaft.position.y = 0.22;
      group.add(shaft);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.072, 1),
        new THREE.MeshBasicMaterial({
          color: 0x6ee7b7,
          transparent: true,
          opacity: 0.94,
        })
      );
      orb.position.y = 0.64;
      group.add(orb);
      animatedProps.push(orb);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.012, 8, 28),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 0.64;
      group.add(halo);
      animatedProps.push(halo);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.68, 0);
      group.add(tip);
      weaponTipMarker = tip;
    } else {
      // Gada / Baton Kinetik Tank (Vanguard Hammer)
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.024, 0.44, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 })
      );
      handle.position.y = 0.14;
      group.add(handle);

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.12, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          metalness: 0.88,
          roughness: 0.22,
          emissive: accentHex,
          emissiveIntensity: 0.55,
        })
      );
      head.position.y = 0.38;
      group.add(head);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.45, 0);
      group.add(tip);
      weaponTipMarker = tip;
    }

    return group;
  });

  // Perisai Holografik di Tangan Kiri untuk Tank (L_Forearm)
  if (role === 'tank' && options?.showShield !== false) {
    attachSocketProp('L_Forearm', () => {
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(facingSign * 0.08, 0.06, 0.08);
      shieldGroup.rotation.set(0.15, facingSign * 0.55, 0);

      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.19, 0.028, 6),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.85,
          roughness: 0.25,
          emissive: accentHex,
          emissiveIntensity: 0.35,
        })
      );
      plate.rotation.x = Math.PI / 2;
      shieldGroup.add(plate);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.015, 6, 6),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      shieldGroup.add(rim);
      return shieldGroup;
    });
  }

  return {
    role,
    bones,
    equipmentRoots,
    weaponTipMarker,
    animatedProps,
    emissiveMaterials,
    flashUntil: 0,
    flashDuration: 0.3,
    flashColorHex: accentHex,
  };
}

/**
 * Mengambil koordinat dunia ujung senjata saat ini untuk titik asal spark/beam VFX.
 */
export function getWeaponTipWorldPosition(
  handles: TripoRigHandles,
  fallbackRoot: Object3D,
  THREE: typeof import('three')
) {
  const out = new THREE.Vector3();
  if (handles.weaponTipMarker) {
    handles.weaponTipMarker.getWorldPosition(out);
    return out;
  }
  if (handles.bones.R_Hand) {
    handles.bones.R_Hand.getWorldPosition(out);
    return out;
  }
  fallbackRoot.getWorldPosition(out);
  out.y += 0.95;
  return out;
}

/**
 * Kalibrasi speed & starting offset klip Tripo (yang durasi aslinya 5.4s–15.3s)
 * agar langsung berada di puncak aksi selama duel cepat 0.45s–0.75s.
 */
export function configureTripoActionPlayback(
  action: AnimationAction,
  clipName: string,
  pose: RigPose,
  role: HeroRole
): void {
  const lower = clipName.toLowerCase();
  const duration = Math.max(action.getClip().duration || 1, 0.5);

  if (lower.includes('slash')) {
    // Klip slash Tripo 6.60s -> percepat ke ~0.65s-0.85s dan lompat melewati awal diam
    action.timeScale = role === 'assassin' ? 8.8 : role === 'tank' ? 6.4 : 7.4;
    action.time = Math.min(duration * 0.14, duration - 0.1);
  } else if (lower.includes('cast_a_spell')) {
    action.timeScale = 4.6;
    action.time = Math.min(duration * 0.1, duration - 0.1);
  } else if (lower.includes('hurt')) {
    // Klip hurt Tripo 13.87s -> percepat agar hentakan terlihat jelas di layar
    action.timeScale = 9.5;
    action.time = Math.min(duration * 0.06, duration - 0.1);
  } else if (lower.includes('defeat')) {
    action.timeScale = 3.2;
    action.time = 0;
  } else {
    action.timeScale = pose === 'victory' ? 1.45 : role === 'tank' ? 0.9 : role === 'assassin' ? 1.15 : 1.0;
  }
}

export function triggerRigFlash(
  handles: TripoRigHandles,
  colorHex: number,
  duration = 0.32
): void {
  handles.flashColorHex = colorHex;
  handles.flashDuration = duration;
  handles.flashUntil = performance.now() / 1000 + duration;
}

/**
 * Menerapkan layer bone prosedural di atas animasi mixer + emissive pulse + putaran orb senjata.
 * Dipanggil SETELAH mixer.update(dt).
 */
export function updateHeroRigProceduralLayer(
  handles: TripoRigHandles,
  pose: RigPose,
  nowSec: number,
  actionStartedAtSec: number,
  lungeDurationSec: number,
  phaseOffset: number,
  THREE: typeof import('three')
): ActionCurveSample | null {
  // 1. Animasi aksesori senjata (rotasi orb kristal healer, dsb.)
  handles.animatedProps.forEach((prop, idx) => {
    prop.rotation.y = nowSec * (1.8 + idx * 0.7);
    prop.rotation.x = Math.sin(nowSec * 1.4 + idx) * 0.35;
  });

  // 2. Emissive material flash
  if (nowSec < handles.flashUntil) {
    const remaining = Math.max(0, (handles.flashUntil - nowSec) / Math.max(handles.flashDuration, 0.01));
    handles.emissiveMaterials.forEach((mat) => {
      mat.emissive.setHex(handles.flashColorHex);
      mat.emissiveIntensity = remaining * 0.85;
    });
  } else {
    handles.emissiveMaterials.forEach((mat) => {
      if (mat.emissiveIntensity > 0.001) {
        mat.emissiveIntensity = 0;
      }
    });
  }

  const applyEulerOverlay = (boneName: string, rx: number, ry: number, rz: number) => {
    const bone = handles.bones[boneName];
    if (!bone) return;
    const overlayQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    bone.quaternion.multiply(overlayQ);
  };

  // 3. Procedural bone pose layer di atas klip skeleton
  if (pose === 'idle') {
    const breath = Math.sin(nowSec * 2.4 + phaseOffset);
    const glance = Math.sin(nowSec * 1.15 + phaseOffset * 1.7);
    applyEulerOverlay('Spine01', breath * 0.035, 0, 0);
    applyEulerOverlay('Spine02', breath * 0.04, glance * 0.04, 0);
    applyEulerOverlay('Head', -breath * 0.03, glance * 0.14, 0);
    applyEulerOverlay('R_Upperarm', 0.08 + breath * 0.04, 0, -0.06);
    return null;
  }

  if (pose === 'victory') {
    const pulse = Math.sin(nowSec * 4.5 + phaseOffset);
    applyEulerOverlay('Spine02', -0.08 + pulse * 0.04, 0, 0);
    applyEulerOverlay('Head', -0.1, Math.sin(nowSec * 2.2) * 0.12, 0);
    applyEulerOverlay('R_Upperarm', -0.62 + pulse * 0.08, 0, 0.24);
    applyEulerOverlay('R_Forearm', -0.35, 0, 0);
    return null;
  }

  if (pose === 'attack' || pose === 'crit' || pose === 'ultimate') {
    const t01 = Math.min((nowSec - actionStartedAtSec) / Math.max(lungeDurationSec, 0.1), 1);
    const curve = sampleActionCurve(t01);
    const amp = pose === 'ultimate' ? 1.35 : pose === 'crit' ? 1.18 : 1.0;

    // Tarik torso & bahu ke belakang di anticipation, lalu hentakkan ke depan saat strike
    const spinePitch = (-0.18 * curve.anticipation + 0.34 * curve.strike) * amp;
    const spineYaw = (-0.24 * curve.anticipation + 0.36 * curve.strike) * amp;
    const armSwingX = (-0.42 * curve.anticipation + 0.85 * curve.swing01) * amp;
    const forearmFlex = -0.3 * curve.anticipation + 0.42 * curve.strike;

    applyEulerOverlay('Spine01', spinePitch * 0.45, spineYaw * 0.4, 0);
    applyEulerOverlay('Spine02', spinePitch * 0.65, spineYaw * 0.75, 0);
    applyEulerOverlay('Head', -spinePitch * 0.35, -spineYaw * 0.3, 0);
    applyEulerOverlay('R_Upperarm', armSwingX, spineYaw * 0.35, 0.12 * curve.strike);
    applyEulerOverlay('R_Forearm', forearmFlex, 0, 0);
    return curve;
  }

  if (pose === 'heal') {
    const t01 = Math.min((nowSec - actionStartedAtSec) / Math.max(lungeDurationSec, 0.1), 1);
    const lift = Math.sin(t01 * Math.PI);
    applyEulerOverlay('Spine02', -0.1 * lift, 0, 0);
    applyEulerOverlay('R_Upperarm', -0.48 * lift, 0, 0.18 * lift);
    applyEulerOverlay('L_Upperarm', -0.25 * lift, 0, -0.14 * lift);
    return null;
  }

  if (pose === 'hit' || pose === 'stun') {
    const wobble = pose === 'stun' ? Math.sin(nowSec * 14) * 0.18 : 0.22;
    applyEulerOverlay('Spine02', -0.22, wobble * 0.5, 0);
    applyEulerOverlay('Head', -0.18, wobble, wobble * 0.6);
    return null;
  }

  return null;
}

export function disposeHeroRig(handles: TripoRigHandles): void {
  handles.equipmentRoots.forEach((root) => {
    root.removeFromParent();
    root.traverse((obj) => {
      const mesh = obj as Object3D & { geometry?: { dispose: () => void }; material?: unknown };
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => (m as { dispose?: () => void }).dispose?.());
      else (mat as { dispose?: () => void } | undefined)?.dispose?.();
    });
  });
  handles.emissiveMaterials.forEach((mat) => mat.dispose());
}
