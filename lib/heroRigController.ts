import type {
  AnimationAction,
  AnimationClip,
  Bone,
  Group,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
} from 'three';
import type { HeroRole } from './heroModels';
import { HERO_ROLE_COLORS } from './heroModels';
import { applyHeroCostume } from './heroCostumeAppearance';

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
 * Kurva 3-beat asimetris dari HumanoidRigController.js (Anticipation -> Strike -> Follow-Through).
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
      swing01: -0.28 * ease,
      lunge: -0.14 * ease,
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
      swing01: -0.28 + 1.28 * snap,
      lunge: Math.sin(u * Math.PI * 0.5),
    };
  }
  const u = (t - strikeEnd) / (1 - strikeEnd);
  const settle = 1 - Math.pow(1 - u, 2.2);
  const overshoot = Math.sin(u * Math.PI) * 0.1 * (1 - u);
  return {
    phase: 'followThrough',
    anticipation: 0,
    strike: 1 - settle,
    followThrough: settle,
    swing01: 1 + overshoot - settle,
    lunge: 1 - settle,
  };
}

export interface TripoRigHandles {
  role: HeroRole;
  modelRoot: Object3D;
  bones: Partial<Record<string, Bone>>;
  equipmentRoots: Group[];
  weaponTipMarker: Object3D | null;
  animatedProps: Object3D[];
  emissiveMaterials: MeshStandardMaterial[];
  tintedMaterials: { mat: MeshStandardMaterial; baseHex: number }[];
  flashUntil: number;
  flashDuration: number;
  flashColorHex: number;
  customClips: AnimationClip[];
}

// Pemetaan nama tulang eksternal (Mixamo/KayKit) ke 41 tulang Tripo untuk retargeting runtime.
const TRIPO_CANONICAL_MAP: Record<string, string> = {
  hips: 'Hip',
  pelvis: 'Pelvis',
  spine: 'Spine01',
  spine1: 'Spine01',
  spine2: 'Spine02',
  chest: 'Spine02',
  upperchest: 'Spine02',
  neck: 'NeckTwist01',
  head: 'Head',
  leftshoulder: 'L_Clavicle',
  leftarm: 'L_Upperarm',
  leftupperarm: 'L_Upperarm',
  leftforearm: 'L_Forearm',
  leftlowerarm: 'L_Forearm',
  lefthand: 'L_Hand',
  rightshoulder: 'R_Clavicle',
  rightarm: 'R_Upperarm',
  rightupperarm: 'R_Upperarm',
  rightforearm: 'R_Forearm',
  rightlowerarm: 'R_Forearm',
  righthand: 'R_Hand',
  leftupleg: 'L_Thigh',
  leftthigh: 'L_Thigh',
  leftleg: 'L_Calf',
  leftshin: 'L_Calf',
  leftfoot: 'L_Foot',
  rightupleg: 'R_Thigh',
  rightthigh: 'R_Thigh',
  rightleg: 'R_Calf',
  rightshin: 'R_Calf',
  rightfoot: 'R_Foot',
};

function normalizeExternalBoneName(raw: string): string {
  return raw
    .replace(/^.*mixamorig[:_]?/i, '')
    .replace(/^.*(?:armature|rig|skeleton)[:_|/.]/i, '')
    .replace(/\.[0-9]+$/, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

/**
 * Mengonversi rotasi Euler dalam ruang koordinat Hero Root (di mana +X=Depan, +Y=Atas, +Z=Kanan)
 * ke dalam ruang lokal tulang mana pun agar animasi prosedural tidak terpuntir oleh roll tulang Tripo.
 */
function applyRootSpaceRotation(
  bone: Bone | undefined,
  modelRoot: Object3D,
  rx: number,
  ry: number,
  rz: number,
  THREE: typeof import('three')
): void {
  if (!bone) return;
  const rootDelta = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  const rootWorld = modelRoot.getWorldQuaternion(new THREE.Quaternion());
  const parentWorld = bone.parent
    ? bone.parent.getWorldQuaternion(new THREE.Quaternion())
    : new THREE.Quaternion();
  const worldAxisDelta = rootWorld
    .clone()
    .multiply(rootDelta)
    .multiply(rootWorld.clone().invert());
  const boneWorld = parentWorld.clone().multiply(bone.quaternion);
  const desiredWorld = worldAxisDelta.multiply(boneWorld);
  bone.quaternion.copy(parentWorld).invert().multiply(desiredWorld).normalize();
  bone.updateMatrixWorld(true);
}

/**
 * Runtime retargeter untuk meminjam klip eksternal (Mixamo/KayKit) ke skeleton 41-bone Tripo.
 */
export function retargetClipsToTripo(
  sourceClips: AnimationClip[],
  targetHandles: TripoRigHandles,
  THREE: typeof import('three')
): AnimationClip[] {
  const mapped: AnimationClip[] = [];
  for (const srcClip of sourceClips) {
    const nextTracks = [];
    for (const track of srcClip.tracks) {
      const dotIdx = track.name.lastIndexOf('.');
      if (dotIdx <= 0) continue;
      const rawBone = track.name.slice(0, dotIdx);
      const prop = track.name.slice(dotIdx + 1);
      if (prop !== 'quaternion') continue;
      const canonical = TRIPO_CANONICAL_MAP[normalizeExternalBoneName(rawBone)];
      const targetBone = (canonical ? targetHandles.bones[canonical] : undefined) ?? targetHandles.bones[rawBone];
      if (!targetBone) continue;
      nextTracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${targetBone.name}.quaternion`,
          Float32Array.from(track.times),
          Float32Array.from(track.values)
        )
      );
    }
    if (nextTracks.length > 0) {
      mapped.push(new THREE.AnimationClip(`retarget_${srcClip.name}`, srcClip.duration, nextTracks));
    }
  }
  return mapped;
}

/**
 * Membangun 3 klip animasi penuh (`dash_strike`, `block_guard`, `cheer_victory`)
 * langsung pada orientasi bone Tripo yang terukur agar animasi mulus 60fps di AnimationMixer.
 */
function buildTripoCombatClips(
  modelRoot: Object3D,
  bones: Partial<Record<string, Bone>>,
  THREE: typeof import('three'),
  baseIdleClip?: AnimationClip
): AnimationClip[] {
  const bindQuats = new Map<string, Quaternion>();
  Object.entries(bones).forEach(([k, b]) => {
    if (b) bindQuats.set(k, b.quaternion.clone());
  });

  // Evaluasi frame 0 dari idle asli agar postur dasar (kaki, panggul, Root) berdiri alami, bukan T-pose bind
  let tmpMixer: AnimationMixerLike | null = null;
  if (baseIdleClip) {
    tmpMixer = new THREE.AnimationMixer(modelRoot) as unknown as AnimationMixerLike;
    tmpMixer.clipAction(baseIdleClip).play();
    tmpMixer.update(0);
  }
  modelRoot.updateMatrixWorld(true);

  const restQuats = new Map<string, Quaternion>();
  Object.entries(bones).forEach(([k, b]) => {
    if (b) restQuats.set(k, b.quaternion.clone());
  });

  const makeClip = (
    name: string,
    duration: number,
    steps: number,
    boneNames: string[],
    poser: (t01: number, apply: (bone: string, rx: number, ry: number, rz: number) => void) => void
  ): AnimationClip => {
    const times = new Float32Array(steps);
    const valuesByBone = new Map<string, Float32Array>();
    boneNames.forEach((b) => valuesByBone.set(b, new Float32Array(steps * 4)));

    const applyBone = (bName: string, rx: number, ry: number, rz: number) => {
      const bone = bones[bName];
      if (!bone) return;
      applyRootSpaceRotation(bone, modelRoot, rx, ry, rz, THREE);
    };

    for (let s = 0; s < steps; s += 1) {
      const t01 = steps > 1 ? s / (steps - 1) : 0;
      times[s] = t01 * duration;
      boneNames.forEach((bName) => {
        const b = bones[bName];
        const rq = restQuats.get(bName);
        if (b && rq) b.quaternion.copy(rq);
      });
      modelRoot.updateMatrixWorld(true);
      poser(t01, applyBone);
      boneNames.forEach((bName) => {
        const b = bones[bName];
        const arr = valuesByBone.get(bName);
        if (b && arr) {
          arr[s * 4] = b.quaternion.x;
          arr[s * 4 + 1] = b.quaternion.y;
          arr[s * 4 + 2] = b.quaternion.z;
          arr[s * 4 + 3] = b.quaternion.w;
        }
      });
    }

    boneNames.forEach((bName) => {
      const b = bones[bName];
      const rq = restQuats.get(bName);
      if (b && rq) b.quaternion.copy(rq);
    });
    modelRoot.updateMatrixWorld(true);

    const animatedSet = new Set(boneNames);
    const tracks = boneNames
      .filter((b) => Boolean(bones[b]))
      .map((bName) => new THREE.QuaternionKeyframeTrack(`${bName}.quaternion`, times, valuesByBone.get(bName)!));

    // Pertahankan pose kaki/pinggul berdiri dari idle agar tidak pernah snap ke T-pose saat cross-fade
    const staticTimes = new Float32Array([0, duration]);
    restQuats.forEach((q, bName) => {
      if (animatedSet.has(bName)) return;
      const staticVals = new Float32Array([q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]);
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bName}.quaternion`, staticTimes, staticVals));
    });

    return new THREE.AnimationClip(name, duration, tracks);
  };

  interface AnimationMixerLike {
    clipAction: (c: AnimationClip) => { play: () => void };
    update: (dt: number) => void;
    stopAllAction: () => void;
    uncacheRoot: (r: Object3D) => void;
  }

  const trackBones = [
    'Spine01',
    'Spine02',
    'Head',
    'R_Upperarm',
    'R_Forearm',
    'L_Upperarm',
    'L_Forearm',
  ];

  // 1. dash_strike: tarik senjata ke belakang -> tebasan bertenaga ke depan (+X) -> follow-through
  const dashStrike = makeClip('dash_strike', 0.72, 16, trackBones, (t01, apply) => {
    const c = sampleActionCurve(t01, 0.25, 0.5);
    const wind = c.anticipation;
    const snap = c.strike;
    // +rz di ruang Root (+X=Depan, +Z=Kanan) mengangkat lengan kanan maju ke depan (+X) & torso condong
    apply('Spine01', 0, -0.22 * wind + 0.3 * snap, 0.14 * wind - 0.24 * snap);
    apply('Spine02', 0, -0.28 * wind + 0.42 * snap, 0.18 * wind - 0.3 * snap);
    apply('Head', 0, 0.15 * wind - 0.2 * snap, -0.1 * wind + 0.12 * snap);
    apply('R_Upperarm', -0.25 * wind + 0.32 * snap, -0.22 * wind + 0.35 * snap, -0.45 * wind + 1.35 * c.swing01);
    apply('R_Forearm', 0, 0, -0.35 * wind + 0.65 * snap);
    apply('L_Upperarm', 0.18 * wind - 0.12 * snap, 0.12 * wind, -0.25 * snap);
  });

  // 2. block_guard: angkat perisai/tangan kiri pelindung saat terkena serangan
  const blockGuard = makeClip('block_guard', 0.56, 12, trackBones, (t01, apply) => {
    const brace = Math.sin(t01 * Math.PI);
    apply('Spine01', 0, 0.18 * brace, 0.16 * brace);
    apply('Spine02', 0, 0.22 * brace, 0.18 * brace);
    apply('Head', 0, -0.18 * brace, 0.14 * brace);
    apply('L_Upperarm', -0.28 * brace, 0.32 * brace, 0.85 * brace);
    apply('L_Forearm', 0, 0.35 * brace, 0.48 * brace);
    apply('R_Upperarm', 0, -0.15 * brace, -0.28 * brace);
  });

  // 3. cheer_victory: pose selebrasi kemenangan mengangkat senjata ke atas
  const cheerVictory = makeClip('cheer_victory', 1.25, 16, trackBones, (t01, apply) => {
    const wave = Math.sin(t01 * Math.PI * 2);
    apply('Spine01', 0, wave * 0.08, 0.1);
    apply('Spine02', 0, wave * 0.1, 0.12);
    apply('Head', 0, wave * 0.12, 0.16);
    apply('R_Upperarm', 0.25, 0, 1.55 + wave * 0.18);
    apply('R_Forearm', 0, 0, 0.35 + wave * 0.12);
    apply('L_Upperarm', -0.22, 0, 0.95 - wave * 0.15);
  });

  if (tmpMixer) {
    tmpMixer.stopAllAction();
    tmpMixer.uncacheRoot(modelRoot);
    bindQuats.forEach((q, k) => {
      const b = bones[k];
      if (b) b.quaternion.copy(q);
    });
    modelRoot.updateMatrixWorld(true);
  }

  return [dashStrike, blockGuard, cheerVictory];
}

/**
 * Mengumpulkan bone rig Tripo (41 tulang), menerapkan skin tint tim/bot,
 * mengkalibrasi material PBR, dan memasang senjata + aksesori punggung 3D V2.
 */
export async function setupHeroRig(
  model: Object3D,
  role: HeroRole,
  THREE: typeof import('three'),
  options?: {
    facingSign?: number;
    showShield?: boolean;
    tintHex?: number;
    tintStrength?: number;
    baseIdleClip?: AnimationClip;
    enhanceAppearance?: boolean;
  }
): Promise<TripoRigHandles> {
  const bones: Partial<Record<string, Bone>> = {};
  const emissiveMaterials: MeshStandardMaterial[] = [];
  const tintedMaterials: { mat: MeshStandardMaterial; baseHex: number }[] = [];

  const tintColor = options?.tintHex !== undefined ? new THREE.Color(options.tintHex) : null;
  const tintStrength = options?.tintStrength ?? 0.22;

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
          std.envMapIntensity = 1.22;
        }
        if (tintColor && 'color' in std && std.color) {
          const baseHex = std.color.getHex();
          std.color.lerp(tintColor, tintStrength);
          tintedMaterials.push({ mat: std, baseHex });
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

  if (options?.enhanceAppearance !== false) {
    applyHeroCostume(model, bones, role, THREE);
  }
  const equipmentRoots: Group[] = [];
  const animatedProps: Object3D[] = [];
  let weaponTipMarker: Object3D | null = null;
  const accentHex = options?.tintHex ?? HERO_ROLE_COLORS[role];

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

  // Senjata Utama di Tangan Kanan (R_Hand) — Gelombang A detail berlapis
  attachSocketProp('R_Hand', () => {
    const group = new THREE.Group();
    // Di R_Hand Tripo: +Y keluar ke jari/bawah, +Z mengarah ke depan (+X karakter).
    // Miringkan bilah ke depan-bawah alami genggaman (~58 deg dari garis lengan).
    group.rotation.set(Math.PI * 0.36, 0, 0.08);
    group.position.set(0, 0.04, 0.02);

    if (role === 'assassin') {
      const hilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.22 })
      );
      group.add(hilt);

      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.024, 0.042),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          metalness: 0.92,
          roughness: 0.18,
          emissive: accentHex,
          emissiveIntensity: 0.55,
        })
      );
      guard.position.y = 0.08;
      group.add(guard);

      // Bilah Utama Lapis Ganda (Photon Twin-Sabre)
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.032, 0.62, 4),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
      );
      blade.position.y = 0.4;
      blade.scale.set(0.5, 1, 1.35);
      group.add(blade);

      const bladeAura = new THREE.Mesh(
        new THREE.ConeGeometry(0.052, 0.66, 4),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bladeAura.position.y = 0.4;
      bladeAura.scale.set(0.65, 1, 1.5);
      group.add(bladeAura);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.7, 0);
      group.add(tip);
      weaponTipMarker = tip;
    } else if (role === 'healer') {
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.018, 0.82, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.3 })
      );
      shaft.position.y = 0.24;
      group.add(shaft);

      // Cakra cabang + dual orb Nusantara
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.082, 0.012, 8, 24, Math.PI * 1.4),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          metalness: 0.85,
          roughness: 0.2,
          emissive: accentHex,
          emissiveIntensity: 0.5,
        })
      );
      crown.position.y = 0.65;
      crown.rotation.z = -Math.PI * 0.2;
      group.add(crown);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.068, 1),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.96 })
      );
      orb.position.y = 0.67;
      group.add(orb);
      animatedProps.push(orb);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.115, 0.011, 8, 28),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 0.67;
      group.add(halo);
      animatedProps.push(halo);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.72, 0);
      group.add(tip);
      weaponTipMarker = tip;
    } else {
      // Palu / Gada Kinetik Ber-bevel Tank (Vanguard Hammer)
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.025, 0.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.88, roughness: 0.26 })
      );
      handle.position.y = 0.16;
      group.add(handle);

      const headCore = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.12, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          metalness: 0.9,
          roughness: 0.2,
          emissive: accentHex,
          emissiveIntensity: 0.55,
        })
      );
      headCore.position.y = 0.42;
      group.add(headCore);

      const edgeGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 0.26),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      edgeGlow.position.y = 0.42;
      group.add(edgeGlow);

      const tip = new THREE.Object3D();
      tip.position.set(0, 0.5, 0);
      group.add(tip);
      weaponTipMarker = tip;
    }

    return group;
  });

  // Perisai Heksagonal Garuda Berlapis (L_Forearm) untuk Tank
  if (role === 'tank' && options?.showShield !== false) {
    attachSocketProp('L_Forearm', () => {
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(0.02, 0.07, -0.09);
      shieldGroup.rotation.set(0, Math.PI * 0.48, 0);

      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.2, 0.032, 6),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.88,
          roughness: 0.22,
          emissive: accentHex,
          emissiveIntensity: 0.35,
        })
      );
      plate.rotation.x = Math.PI / 2;
      shieldGroup.add(plate);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.016, 6, 6),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      shieldGroup.add(rim);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      core.position.z = 0.025;
      shieldGroup.add(core);
      return shieldGroup;
    });
  }

  // Aksesori Punggung / Pauldron (Gelombang A Back Bling & Shoulder Accent pada Spine02)
  attachSocketProp('Spine02', () => {
    const back = new THREE.Group();
    if (role === 'assassin') {
      // Twin golden energy wings belakang bahu
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(
          new THREE.ConeGeometry(0.045, 0.36, 3),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        wing.position.set(-0.08, 0.08, side * 0.14);
        wing.rotation.set(side * 0.35, 0, Math.PI * 0.28);
        back.add(wing);
      }
    } else if (role === 'healer') {
      // Halo Tactician berputar di punggung atas
      const crest = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.012, 8, 32),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      crest.position.set(-0.1, 0.1, 0);
      crest.rotation.y = Math.PI / 2;
      back.add(crest);
      animatedProps.push(crest);
    } else {
      // Pauldron punggung pelindung tank
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.16, 0.06),
          new THREE.MeshStandardMaterial({
            color: 0x0ea5e9,
            metalness: 0.85,
            roughness: 0.25,
            emissive: accentHex,
            emissiveIntensity: 0.4,
          })
        );
        fin.position.set(-0.06, 0.12, side * 0.18);
        fin.rotation.x = side * 0.28;
        back.add(fin);
      }
    }
    return back;
  });

  const customClips = buildTripoCombatClips(model, bones, THREE, options?.baseIdleClip);

  return {
    role,
    modelRoot: model,
    bones,
    equipmentRoots,
    weaponTipMarker,
    animatedProps,
    emissiveMaterials,
    tintedMaterials,
    flashUntil: 0,
    flashDuration: 0.3,
    flashColorHex: accentHex,
    customClips,
  };
}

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
 * Menyejajarkan titik tengah kedua kaki pada frame awal animasi `idle`
 * tepat ke pusat lokal (0, 0) milik `root` agar karakter berdiri persis di tengah cincin.
 */
export function centerVisualOnIdleStance(
  visual: Object3D,
  root: Object3D,
  handles: TripoRigHandles,
  idleClip: AnimationClip | undefined,
  THREE: typeof import('three')
): void {
  const { L_Foot, R_Foot, Hip } = handles.bones;
  const boneA = L_Foot ?? Hip;
  const boneB = R_Foot ?? Hip;
  if (!boneA || !boneB) return;

  interface TempMixer {
    clipAction: (c: AnimationClip) => { play: () => void };
    update: (dt: number) => void;
    stopAllAction: () => void;
    uncacheRoot: (r: Object3D) => void;
  }

  let tmpMixer: TempMixer | null = null;
  if (idleClip) {
    tmpMixer = new THREE.AnimationMixer(visual) as unknown as TempMixer;
    tmpMixer.clipAction(idleClip).play();
    tmpMixer.update(0);
  }
  root.updateMatrixWorld(true);

  const posA = boneA.getWorldPosition(new THREE.Vector3());
  const posB = boneB.getWorldPosition(new THREE.Vector3());
  const midLocal = root.worldToLocal(posA.add(posB).multiplyScalar(0.5));

  visual.position.x -= midLocal.x;
  visual.position.z -= midLocal.z;
  root.updateMatrixWorld(true);

  if (tmpMixer) {
    tmpMixer.stopAllAction();
    tmpMixer.uncacheRoot(visual);
  }
}

export function configureTripoActionPlayback(
  action: AnimationAction,
  clipName: string,
  pose: RigPose,
  role: HeroRole
): void {
  const lower = clipName.toLowerCase();
  const duration = Math.max(action.getClip().duration || 1, 0.4);

  if (lower === 'dash_strike' || lower === 'block_guard' || lower === 'cheer_victory') {
    action.timeScale = lower === 'dash_strike' ? (role === 'assassin' ? 1.15 : role === 'tank' ? 0.92 : 1.0) : 1.0;
    action.time = 0;
  } else if (lower.includes('cast_a_spell')) {
    action.timeScale = 4.6;
    action.time = Math.min(duration * 0.1, duration - 0.1);
  } else if (lower.includes('slash')) {
    action.timeScale = role === 'assassin' ? 8.5 : 6.8;
    action.time = Math.min(duration * 0.14, duration - 0.1);
  } else if (lower.includes('hurt')) {
    action.timeScale = 9.0;
    action.time = Math.min(duration * 0.06, duration - 0.1);
  } else if (lower.includes('defeat')) {
    action.timeScale = 3.2;
    action.time = 0;
  } else {
    action.timeScale = pose === 'victory' ? 1.35 : role === 'tank' ? 0.9 : role === 'assassin' ? 1.1 : 1.0;
  }
}

export function triggerRigFlash(
  handles: TripoRigHandles,
  colorHex: number,
  duration = 0.34
): void {
  handles.flashColorHex = colorHex;
  handles.flashDuration = duration;
  handles.flashUntil = performance.now() / 1000 + duration;
}

/**
 * Layer tulang prosedural root-space (tidak bergantung pada roll lokal tulang) + animasi aksesori + flash emissive.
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
  handles.animatedProps.forEach((prop, idx) => {
    prop.rotation.y = nowSec * (1.8 + idx * 0.6);
    prop.rotation.x = Math.sin(nowSec * 1.4 + idx) * 0.28;
  });

  if (nowSec < handles.flashUntil) {
    const remaining = Math.max(0, (handles.flashUntil - nowSec) / Math.max(handles.flashDuration, 0.01));
    handles.emissiveMaterials.forEach((mat) => {
      mat.emissive.setHex(handles.flashColorHex);
      mat.emissiveIntensity = remaining * 0.9;
    });
  } else {
    handles.emissiveMaterials.forEach((mat) => {
      if (mat.emissiveIntensity > 0.001) {
        mat.emissiveIntensity = 0;
      }
    });
  }

  // Napas halus & head tracking pada pose idle dalam ruang koordinat Hero Root
  if (pose === 'idle') {
    const breath = Math.sin(nowSec * 2.4 + phaseOffset);
    const glance = Math.sin(nowSec * 1.15 + phaseOffset * 1.7);
    applyRootSpaceRotation(handles.bones.Spine01, handles.modelRoot, 0, glance * 0.03, breath * 0.025, THREE);
    applyRootSpaceRotation(handles.bones.Spine02, handles.modelRoot, 0, glance * 0.04, breath * 0.03, THREE);
    applyRootSpaceRotation(handles.bones.Head, handles.modelRoot, 0, glance * 0.14, -breath * 0.025, THREE);
    return null;
  }

  if (pose === 'attack' || pose === 'crit' || pose === 'ultimate') {
    const t01 = Math.min((nowSec - actionStartedAtSec) / Math.max(lungeDurationSec, 0.1), 1);
    return sampleActionCurve(t01);
  }

  if (pose === 'stun') {
    const wobble = Math.sin(nowSec * 15) * 0.22;
    applyRootSpaceRotation(handles.bones.Head, handles.modelRoot, wobble * 0.4, wobble, 0.14, THREE);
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
