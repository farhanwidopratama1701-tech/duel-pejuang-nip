'use client';

import { useEffect, useRef } from 'react';
import type {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Group,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { FighterPose } from './RiggedFighter';
import { WebGLErrorBoundary, hasWebGLSupport } from './WebGLErrorBoundary';
import { setLite3dMode } from '@/lib/displayPrefs';
import {
  HERO_MODEL_URLS,
  HERO_ROLE_COLORS,
  applySceneEnvironment,
  createHeroGltfLoader,
  findClipName,
  type HeroRole,
} from '@/lib/heroModels';
import {
  centerVisualOnIdleStance,
  configureTripoActionPlayback,
  disposeHeroRig,
  getWeaponTipWorldPosition,
  setupHeroRig,
  triggerRigFlash,
  updateHeroRigProceduralLayer,
  type RigPose,
  type TripoRigHandles,
} from '@/lib/heroRigController';

export type { HeroRole };
export type SceneSide = 'left' | 'right';
export type SceneEventType =
  | 'idle'
  | 'player_attack'
  | 'player_crit'
  | 'player_miss'
  | 'enemy_attack'
  | 'player_heal'
  | 'enemy_heal'
  | 'ultimate'
  | 'player_defeat'
  | 'enemy_defeat';

export interface SceneFighter {
  id: string;
  role: HeroRole;
  side: SceneSide;
  pose: FighterPose;
  tintHex?: number;
  tintStrength?: number;
}

interface BattleSceneProps {
  fighters: SceneFighter[];
  eventId?: number;
  eventType?: SceneEventType;
  attackerId?: string;
  isClash?: boolean;
  className?: string;
  onReady?: () => void;
}

interface HeroPrototype {
  scene: Object3D;
  animations: AnimationClip[];
}

interface Actor {
  id: string;
  role: HeroRole;
  side: SceneSide;
  tintHex?: number;
  pose: FighterPose;
  root: Group;
  visual: Object3D;
  mixer: AnimationMixer;
  actions: Map<string, AnimationAction>;
  currentAction: AnimationAction | null;
  shadow: Object3D;
  roleRing: Object3D;
  rig: TripoRigHandles;
  homeX: number;
  homeZ: number;
  dashTargetX: number;
  actionStartedAt: number;
  hitStopStart: number;
  hitStopUntil: number;
}

interface Runtime {
  sync: (fighters: SceneFighter[]) => void;
  trigger: (eventId: number, eventType: SceneEventType, attackerId?: string) => void;
}

function actionNameFor(pose: FighterPose, role: HeroRole): string {
  if (pose === 'idle') return 'idle';
  if (pose === 'attack' || pose === 'crit') return 'dash_strike';
  if (pose === 'hit') return role === 'tank' ? 'block_guard' : 'hurt';
  if (pose === 'stun') return 'hurt';
  if (pose === 'defeat') return 'defeat_02';
  if (pose === 'victory') return 'cheer_victory';
  if (pose === 'heal') return role === 'healer' ? 'cast_a_spell' : 'cheer_victory';
  if (pose === 'ultimate') return role === 'healer' ? 'cast_a_spell' : 'dash_strike';
  return 'idle';
}

function BattleSceneCanvas({
  fighters,
  eventId = 0,
  eventType = 'idle',
  attackerId,
  isClash = false,
  className = '',
  onReady,
}: BattleSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const fightersRef = useRef(fighters);
  const readyRef = useRef(onReady);
  const isClashRef = useRef(isClash);
  const eventRef = useRef({ eventId, eventType, attackerId });

  useEffect(() => {
    fightersRef.current = fighters;
    readyRef.current = onReady;
    isClashRef.current = isClash;
  }, [fighters, onReady, isClash]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!hasWebGLSupport()) return;

    let cancelled = false;
    let frame = 0;
    let renderer: WebGLRenderer | null = null;
    let scene: Scene | null = null;
    let camera: PerspectiveCamera | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let disposeEnv: (() => void) | null = null;
    let runtime: Runtime | null = null;
    let lastTriggeredEventId = 0;
    let actorsReady = false;
    let cameraTrauma = 0;
    let baseCameraZ = 6.2;
    const actors = new Map<string, Actor>();
    const effects: {
      root: Object3D;
      startedAt: number;
      duration: number;
      update: (progress: number) => void;
    }[] = [];

    const disposeEffect = (effect: (typeof effects)[number]) => {
      effect.root.traverse((object) => {
        const mesh = object as Object3D & { geometry?: { dispose: () => void }; material?: unknown };
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => (item as { dispose?: () => void }).dispose?.());
        else (material as { dispose?: () => void } | undefined)?.dispose?.();
      });
    };

    const initialize = async () => {
      try {
        const [THREE, loader, { clone: cloneSkinned }] = await Promise.all([
          import('three'),
          createHeroGltfLoader(),
          import('three/addons/utils/SkeletonUtils.js'),
        ]);
        if (cancelled || !containerRef.current) return;

        scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xf1f5ff, 0x1e293b, 2.5));
        const frontFill = new THREE.DirectionalLight(0xffffff, 1.35);
        frontFill.position.set(0, 3.2, 6);
        scene.add(frontFill);
        const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.8);
        keyLight.position.set(-2.5, 6, 4.5);
        scene.add(keyLight);
        // Team-colored rim lights so dark hero armor pops out cleanly on navy canvas
        const leftRim = new THREE.DirectionalLight(0x38bdf8, 2.6);
        leftRim.position.set(-4.5, 2.8, -2.5);
        scene.add(leftRim);
        const rightRim = new THREE.DirectionalLight(0xfb7185, 2.6);
        rightRim.position.set(4.5, 2.8, -2.5);
        scene.add(rightRim);

        // Panggung 3D Garuda Cyber Coliseum (Gelombang A)
        const stageGroup = new THREE.Group();
        scene.add(stageGroup);

        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 10),
          new THREE.MeshBasicMaterial({ color: 0x090f1d, transparent: true, opacity: 0.34, depthWrite: false })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.14;
        stageGroup.add(ground);

        const hexDais = new THREE.Mesh(
          new THREE.CylinderGeometry(3.62, 3.92, 0.13, 6),
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            metalness: 0.82,
            roughness: 0.32,
          })
        );
        hexDais.position.y = -0.075;
        stageGroup.add(hexDais);

        const daisBevel = new THREE.Mesh(
          new THREE.TorusGeometry(3.62, 0.032, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.78, depthWrite: false })
        );
        daisBevel.rotation.x = Math.PI / 2;
        daisBevel.rotation.z = Math.PI / 6;
        daisBevel.position.y = -0.005;
        stageGroup.add(daisBevel);

        const platform = new THREE.Mesh(
          new THREE.CircleGeometry(3.3, 64),
          new THREE.MeshBasicMaterial({ color: 0x070d19, transparent: true, opacity: 0.56, depthWrite: false })
        );
        platform.rotation.x = -Math.PI / 2;
        platform.position.y = -0.004;
        stageGroup.add(platform);

        const centerCoreRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.86, 6),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide })
        );
        centerCoreRing.rotation.x = -Math.PI / 2;
        centerCoreRing.position.y = 0.004;
        stageGroup.add(centerCoreRing);

        // Shader aura gelombang lantai ringan (custom GLSL pulse ring)
        const auraShaderUniforms = {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(0x38bdf8) },
        };
        const floorAuraShaderMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(6.6, 6.6),
          new THREE.ShaderMaterial({
            uniforms: auraShaderUniforms,
            transparent: true,
            depthWrite: false,
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv * 2.0 - 1.0;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform float uTime;
              uniform vec3 uColor;
              varying vec2 vUv;
              void main() {
                float r = length(vUv);
                float pulse = fract(r * 2.2 - uTime * 0.45);
                float ring = smoothstep(0.0, 0.14, pulse) * (1.0 - smoothstep(0.14, 0.48, pulse));
                float edgeMask = smoothstep(0.95, 0.25, r) * smoothstep(0.15, 0.35, r);
                float alpha = ring * edgeMask * 0.28;
                gl_FragColor = vec4(uColor, alpha);
              }
            `,
          })
        );
        floorAuraShaderMesh.rotation.x = -Math.PI / 2;
        floorAuraShaderMesh.position.y = 0.002;
        stageGroup.add(floorAuraShaderMesh);

        const innerRim = new THREE.Mesh(
          new THREE.TorusGeometry(1.58, 0.013, 6, 64),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.36, depthWrite: false })
        );
        innerRim.rotation.x = Math.PI / 2;
        innerRim.position.y = 0.006;
        stageGroup.add(innerRim);

        const arenaHalo = new THREE.Mesh(
          new THREE.RingGeometry(1.08, 1.13, 64),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
        );
        arenaHalo.position.set(0, 1.24, -1.25);
        stageGroup.add(arenaHalo);

        // 4 Pilar Energi Coliseum kiri (biru) vs kanan (rose) membingkai duel
        const coliseumCrystals: { crystal: Object3D; side: SceneSide; baseMat: { emissiveIntensity: number } }[] = [];
        const pillarSpecs: { x: number; z: number; side: SceneSide }[] = [
          { x: -3.25, z: -1.15, side: 'left' },
          { x: -2.45, z: -1.45, side: 'left' },
          { x: 3.25, z: -1.15, side: 'right' },
          { x: 2.45, z: -1.45, side: 'right' },
        ];
        pillarSpecs.forEach((spec) => {
          const teamColor = spec.side === 'left' ? 0x38bdf8 : 0xfb7185;
          const pylon = new THREE.Group();
          pylon.position.set(spec.x, 0, spec.z);

          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.19, 1.15, 6),
            new THREE.MeshStandardMaterial({ color: 0x111a2e, metalness: 0.88, roughness: 0.28 })
          );
          base.position.y = 0.56;
          pylon.add(base);

          const crystalMat = new THREE.MeshStandardMaterial({
            color: teamColor,
            metalness: 0.4,
            roughness: 0.2,
            emissive: teamColor,
            emissiveIntensity: 0.75,
          });
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), crystalMat);
          crystal.position.y = 1.32;
          pylon.add(crystal);

          const pylonRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.18, 0.012, 6, 24),
            new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.7, depthWrite: false })
          );
          pylonRing.rotation.x = Math.PI / 2;
          pylonRing.position.y = 1.16;
          pylon.add(pylonRing);

          stageGroup.add(pylon);
          coliseumCrystals.push({ crystal, side: spec.side, baseMat: crystalMat });
        });

        // Ambient energy motes floating across the arena floor
        const ambientCount = 34;
        const ambientPositions = new Float32Array(ambientCount * 3);
        for (let i = 0; i < ambientCount; i += 1) {
          const angle = (i / ambientCount) * Math.PI * 2;
          const radius = 1.2 + (i % 5) * 0.45;
          ambientPositions[i * 3] = Math.cos(angle) * radius;
          ambientPositions[i * 3 + 1] = 0.08 + ((i * 0.23) % 1.65);
          ambientPositions[i * 3 + 2] = Math.sin(angle) * (radius * 0.55);
        }
        const ambientGeo = new THREE.BufferGeometry();
        ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambientPositions, 3));
        const ambientMotes = new THREE.Points(
          ambientGeo,
          new THREE.PointsMaterial({
            color: 0x38bdf8,
            size: 0.042,
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          })
        );
        scene.add(ambientMotes);

        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);
        camera = new THREE.PerspectiveCamera(22, width / height, 0.1, 40);
        camera.position.set(0, 2.1, 6.2);
        camera.lookAt(0, 0.84, 0);

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
          premultipliedAlpha: false,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
        renderer.setSize(width, height, false);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.domElement.className = 'block h-full w-full';
        renderer.domElement.setAttribute('aria-label', 'Battle arena 3D scene');
        container.appendChild(renderer.domElement);
        disposeEnv = await applySceneEnvironment(THREE, renderer, scene, 0.72);
        if (cancelled) {
          disposeEnv();
          return;
        }

        const prototypes = new Map<HeroRole, HeroPrototype>();
        const modelPromises = new Map<HeroRole, Promise<HeroPrototype>>();
        const loadHero = (role: HeroRole) => {
          const existing = prototypes.get(role);
          if (existing) return Promise.resolve(existing);
          const pending = modelPromises.get(role);
          if (pending) return pending;
          const request = loader.loadAsync(HERO_MODEL_URLS[role]).then((gltf) => {
            const prototype = { scene: gltf.scene, animations: gltf.animations };
            prototypes.set(role, prototype);
            return prototype;
          });
          modelPromises.set(role, request);
          return request;
        };

        const setPose = (actor: Actor, pose: FighterPose) => {
          const wanted = actionNameFor(pose, actor.role);
          const customClipMatch = actor.actions.has(wanted) ? wanted : undefined;
          const fallbackName = findClipName(
            prototypes.get(actor.role)?.animations ?? [],
            pose === 'attack' || pose === 'crit' ? 'slash' : pose === 'victory' ? 'idle' : wanted
          );
          const clipName = customClipMatch ?? fallbackName;
          const next = clipName ? actor.actions.get(clipName) : undefined;
          actor.pose = pose;
          actor.actionStartedAt = performance.now() / 1000;
          if (!next) return;
          if (actor.currentAction === next && (pose === 'idle' || pose === 'victory')) return;
          const isLoop = pose === 'idle' || pose === 'victory';
          next.reset();
          configureTripoActionPlayback(next, clipName ?? 'idle', pose as RigPose, actor.role);
          next.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
          next.clampWhenFinished = !isLoop;
          next.fadeIn(0.1).play();
          if (actor.currentAction && actor.currentAction !== next) {
            actor.currentAction.fadeOut(0.08);
          }
          actor.currentAction = next;
        };

        const createActor = async (fighter: SceneFighter): Promise<Actor | null> => {
          const prototype = await loadHero(fighter.role);
          if (cancelled || !scene) return null;
          const model = cloneSkinned(prototype.scene) as Object3D;
          const box = new THREE.Box3().setFromObject(model);
          const dimensions = box.getSize(new THREE.Vector3());
          const fitScale = dimensions.y > 0 ? 1.68 / dimensions.y : 1;
          model.scale.setScalar(fitScale);
          model.position.y = -box.min.y * fitScale;
          model.traverse((object) => {
            const mesh = object as Object3D & { isMesh?: boolean; castShadow?: boolean; receiveShadow?: boolean };
            if (mesh.isMesh) {
              mesh.castShadow = false;
              mesh.receiveShadow = false;
            }
          });
          const idleClipName = findClipName(prototype.animations, 'idle') ?? prototype.animations[0]?.name;
          const baseIdleClip = idleClipName
            ? prototype.animations.find((c) => c.name === idleClipName)
            : undefined;
          const rig = await setupHeroRig(model, fighter.role, THREE, {
            facingSign: fighter.side === 'left' ? 1 : -1,
            tintHex: fighter.tintHex,
            tintStrength: fighter.tintStrength,
            baseIdleClip,
          });
          if (cancelled || !scene) {
            disposeHeroRig(rig);
            return null;
          }

          const root = new THREE.Group();
          root.add(model);
          const shadow = new THREE.Mesh(
            new THREE.CircleGeometry(0.39, 24),
            new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.58, depthWrite: false })
          );
          shadow.rotation.x = -Math.PI / 2;
          shadow.position.y = 0.005;
          root.add(shadow);
          const roleRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.43, 0.02, 6, 32),
            new THREE.MeshBasicMaterial({
              color: fighter.tintHex ?? HERO_ROLE_COLORS[fighter.role],
              transparent: true,
              opacity: 0.78,
              depthWrite: false,
            })
          );
          roleRing.rotation.x = Math.PI / 2;
          roleRing.position.y = 0.014;
          root.add(roleRing);
          const teamAuraRing = new THREE.Mesh(
            new THREE.RingGeometry(0.47, 0.52, 32),
            new THREE.MeshBasicMaterial({
              color: fighter.side === 'left' ? 0x38bdf8 : 0xfb7185,
              transparent: true,
              opacity: 0.38,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          );
          teamAuraRing.rotation.x = -Math.PI / 2;
          teamAuraRing.position.y = 0.01;
          root.add(teamAuraRing);
          centerVisualOnIdleStance(model, root, rig, baseIdleClip, THREE);

          // Jangan masukkan root ke scene sebelum commit sinkron di syncActors agar zero orphan at (0,0,0)!
          const mixer = new THREE.AnimationMixer(model);
          const actions = new Map<string, AnimationAction>();
          for (const clip of prototype.animations) actions.set(clip.name, mixer.clipAction(clip));
          for (const customClip of rig.customClips) actions.set(customClip.name, mixer.clipAction(customClip));

          const actor: Actor = {
            id: fighter.id,
            role: fighter.role,
            side: fighter.side,
            tintHex: fighter.tintHex,
            pose: 'idle',
            root,
            visual: model,
            mixer,
            actions,
            currentAction: null,
            shadow,
            roleRing,
            rig,
            homeX: 0,
            homeZ: 0,
            dashTargetX: 0,
            actionStartedAt: performance.now() / 1000,
            hitStopStart: 0,
            hitStopUntil: 0,
          };
          mixer.addEventListener('finished', (event) => {
            if (event.action === actor.currentAction && actor.pose !== 'idle' && actor.pose !== 'defeat' && actor.pose !== 'victory') {
              setPose(actor, 'idle');
            }
          });
          setPose(actor, fighter.pose);
          return actor;
        };

        const sideSlots = (count: number) => {
          if (count <= 1) return [0.235];
          if (count === 2) return [0.15, 0.315];
          return [0.095, 0.23, 0.365];
        };

        const layoutActorTransforms = (nextFighters: SceneFighter[]) => {
          if (!camera || !containerRef.current) return;
          const counts = {
            left: nextFighters.filter((fighter) => fighter.side === 'left').length,
            right: nextFighters.filter((fighter) => fighter.side === 'right').length,
          };
          const aspect = Math.max((containerRef.current.clientWidth || 1) / Math.max(containerRef.current.clientHeight || 1, 1), 1);
          baseCameraZ = Math.min(11, Math.max(6.2, 15.5 / Math.max(aspect, 1.1)));
          camera.position.z = baseCameraZ;
          const viewHeight = 2 * baseCameraZ * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const viewWidth = viewHeight * aspect;

          for (const fighter of nextFighters) {
            const actor = actors.get(fighter.id);
            if (!actor) continue;
            actor.side = fighter.side;
            const sideIndex = nextFighters
              .filter((entry) => entry.side === fighter.side)
              .findIndex((entry) => entry.id === fighter.id);
            const count = Math.max(1, counts[fighter.side]);
            const slots = sideSlots(count);
            const normalizedX = fighter.side === 'left' ? slots[sideIndex] : 1 - slots[sideIndex];
            const homeX = (normalizedX - 0.5) * viewWidth;
            const homeZ = count >= 3 ? (sideIndex - 1) * 0.16 : -Math.abs(sideIndex - (count - 1) / 2) * 0.04;
            actor.root.position.set(homeX, 0, homeZ);
            actor.homeX = homeX;
            actor.homeZ = homeZ;
            // Semua Tripo mobile GLB menghadap +X saat rot.y = 0:
            // Kiri hadap kanan (+X) + miring 21° ke kamera; Kanan berbalik 180° hadap kiri (-X) + miring 21° ke kamera!
            actor.root.rotation.y = fighter.side === 'left' ? -0.36 : -Math.PI + 0.36;
            const squadScale = count >= 3 ? 0.85 : count === 2 ? 0.93 : 1;
            actor.root.scale.setScalar(squadScale);
          }
        };

        let syncChain: Promise<void> = Promise.resolve();
        let syncEpoch = 0;

        const runSerializedSync = async (nextFighters: SceneFighter[], epoch: number) => {
          if (!scene || cancelled || epoch !== syncEpoch) return;
          const desiredIds = new Set(nextFighters.map((fighter) => fighter.id));
          for (const [id, actor] of actors) {
            if (!desiredIds.has(id)) {
              scene.remove(actor.root);
              actor.mixer.stopAllAction();
              disposeHeroRig(actor.rig);
              actors.delete(id);
            }
          }

          const toCreate: SceneFighter[] = [];
          for (const fighter of nextFighters) {
            const existing = actors.get(fighter.id);
            if (existing && (existing.role !== fighter.role || existing.tintHex !== fighter.tintHex)) {
              scene.remove(existing.root);
              existing.mixer.stopAllAction();
              disposeHeroRig(existing.rig);
              actors.delete(fighter.id);
              toCreate.push(fighter);
            } else if (!existing) {
              toCreate.push(fighter);
            }
          }

          const createdPairs = await Promise.all(
            toCreate.map(async (fighter) => ({ fighter, actor: await createActor(fighter) }))
          );

          if (cancelled || epoch !== syncEpoch || !scene) {
            for (const { actor } of createdPairs) {
              if (actor) {
                actor.mixer.stopAllAction();
                disposeHeroRig(actor.rig);
              }
            }
            return;
          }

          for (const { fighter, actor } of createdPairs) {
            if (!actor) continue;
            if (actors.has(fighter.id)) {
              actor.mixer.stopAllAction();
              disposeHeroRig(actor.rig);
              continue;
            }
            actors.set(fighter.id, actor);
            scene.add(actor.root);
          }

          for (const fighter of nextFighters) {
            const actor = actors.get(fighter.id);
            if (actor && actor.pose !== fighter.pose) {
              setPose(actor, fighter.pose);
            }
          }
          layoutActorTransforms(nextFighters);
        };

        const syncActors = (nextFighters: SceneFighter[]) => {
          syncEpoch += 1;
          const epoch = syncEpoch;
          syncChain = syncChain.then(() => runSerializedSync(nextFighters, epoch));
          return syncChain;
        };

        const addEffect = (
          root: Object3D,
          duration: number,
          update: (progress: number) => void
        ) => {
          scene?.add(root);
          effects.push({ root, startedAt: performance.now() / 1000, duration, update });
        };

        const triggerEffect = (id: number, type: SceneEventType, sourceId?: string) => {
          if (id <= lastTriggeredEventId || !scene || !actorsReady) return;
          lastTriggeredEventId = id;
          const nowSec = performance.now() / 1000;
          const sourceSide = type === 'enemy_attack' || type === 'enemy_heal' ? 'right' : 'left';
          const source = (sourceId ? actors.get(sourceId) : undefined) ?? [...actors.values()].find((actor) => actor.side === sourceSide);
          const targetSide: SceneSide = type === 'enemy_attack' ? 'left' : 'right';
          const target = [...actors.values()].find((actor) => actor.side === targetSide);

          if (type === 'player_attack' || type === 'player_crit' || type === 'enemy_attack' || type === 'ultimate') {
            const color = type === 'player_crit' || type === 'ultimate' ? 0xffcf5b : type === 'enemy_attack' ? 0xfb7185 : 0x62d6ff;
            const from = source?.homeX ?? (type === 'enemy_attack' ? 1.2 : -1.2);
            const to = target?.homeX ?? -from;

            // Dash penyerang mendekati posisi musuh lalu kembali mulus mengikuti kurva 3-beat
            if (source) {
              const strikeMargin = source.side === 'left' ? -0.95 : 0.95;
              source.dashTargetX = to + strikeMargin;
            }

            // Per-actor hit-stop tepat di momen kontak melee (~0.18s setelah mulai dash) + emissive pulse
            const isHeavy = type === 'player_crit' || type === 'ultimate' || type === 'enemy_attack';
            cameraTrauma = Math.min(1, cameraTrauma + (type === 'ultimate' ? 0.85 : isHeavy ? 0.55 : 0.25));
            const impactDelay = 0.18;
            if (source) {
              triggerRigFlash(source.rig, color, type === 'ultimate' ? 0.48 : 0.3);
            }
            if (target) {
              triggerRigFlash(target.rig, type === 'enemy_attack' ? 0xf43f5e : 0xffffff, 0.36);
            }
            if (isHeavy) {
              const freezeDur = type === 'ultimate' ? 0.11 : 0.08;
              if (source) {
                source.hitStopStart = nowSec + impactDelay;
                source.hitStopUntil = nowSec + impactDelay + freezeDur;
              }
              if (target) {
                target.hitStopStart = nowSec + impactDelay;
                target.hitStopUntil = nowSec + impactDelay + freezeDur;
              }
            }

            // Crescent slash & sparks muncul tepat di area kontak melee target saat attacker tiba
            const tipPos = source ? getWeaponTipWorldPosition(source.rig, source.root, THREE) : new THREE.Vector3(from, 0.95, 0.2);
            const meleeStartX = to + (type === 'enemy_attack' ? 0.55 : -0.55);

            const slash = new THREE.Mesh(
              new THREE.TorusGeometry(type === 'ultimate' ? 0.84 : 0.62, type === 'ultimate' ? 0.11 : 0.078, 8, 28, Math.PI * 1.35),
              new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
              })
            );
            slash.position.set(meleeStartX, Math.max(0.78, tipPos.y), Math.max(0.42, tipPos.z));
            slash.rotation.z = type === 'enemy_attack' ? 0.48 : -0.48;
            addEffect(slash, 0.56, (progress) => {
              if (progress < 0.26) {
                (slash.material as { opacity: number }).opacity = 0;
                return;
              }
              const sub = (progress - 0.26) / 0.74;
              slash.position.x = meleeStartX + (to - meleeStartX) * Math.min(1, sub * 1.15);
              slash.scale.setScalar(0.68 + sub * 0.82);
              (slash.material as { opacity: number }).opacity = 0.96 * (1 - sub);
            });

            // Additive velocity-stretched impact sparks (meledak tepat saat bilah mengenai musuh)
            const sparkCount = type === 'ultimate' ? 16 : isHeavy ? 12 : 7;
            const burst = new THREE.Group();
            const velocities: { vx: number; vy: number; vz: number }[] = [];
            for (let s = 0; s < sparkCount; s += 1) {
              const angle = (s / sparkCount) * Math.PI * 2 + (s % 2) * 0.25;
              const speed = (isHeavy ? 1.25 : 0.85) + (s % 3) * 0.25;
              const spark = new THREE.Mesh(
                new THREE.CapsuleGeometry(0.018, type === 'ultimate' ? 0.12 : 0.075, 4, 6),
                new THREE.MeshBasicMaterial({
                  color: s % 2 === 0 ? color : 0xffffff,
                  transparent: true,
                  opacity: 0,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                })
              );
              spark.rotation.z = angle - Math.PI / 2;
              burst.add(spark);
              velocities.push({ vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.75 + 0.25, vz: 0.18 });
            }
            burst.position.set(to, 0.88, 0.45);
            addEffect(burst, 0.62, (progress) => {
              if (progress < 0.28) {
                burst.children.forEach((child) => {
                  ((child as Object3D & { material: { opacity: number } }).material).opacity = 0;
                });
                return;
              }
              const sub = (progress - 0.28) / 0.72;
              burst.children.forEach((child, idx) => {
                const v = velocities[idx];
                child.position.set(v.vx * sub, v.vy * sub - 0.55 * sub * sub, v.vz * sub);
                child.scale.set(1, Math.max(0.25, 1.3 - sub), 1);
                ((child as Object3D & { material: { opacity: number } }).material).opacity = 0.96 * (1 - sub);
              });
            });

            // Ultimate ground shockwave ring
            if (type === 'ultimate') {
              const wave = new THREE.Mesh(
                new THREE.RingGeometry(0.25, 0.42, 32),
                new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
              );
              wave.rotation.x = -Math.PI / 2;
              wave.position.set(to, 0.04, 0.1);
              addEffect(wave, 0.55, (progress) => {
                wave.scale.setScalar(1 + progress * 3.4);
                (wave.material as { opacity: number }).opacity = 0.9 * (1 - progress);
              });
            }
          }

          if (type === 'player_heal' || type === 'enemy_heal') {
            if (source) {
              triggerRigFlash(source.rig, 0x34d399, 0.36);
            }
            const origin = source
              ? getWeaponTipWorldPosition(source.rig, source.root, THREE)
              : new THREE.Vector3(-1.15, 0.9, 0);
            const particles = new THREE.Group();
            for (let index = 0; index < 10; index += 1) {
              const bead = new THREE.Mesh(
                new THREE.SphereGeometry(0.045 + (index % 3) * 0.012, 8, 8),
                new THREE.MeshBasicMaterial({
                  color: index % 2 ? 0x6ee7b7 : 0xa7f3d0,
                  transparent: true,
                  opacity: 0.95,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                })
              );
              bead.position.set(((index % 5) - 2) * 0.14, Math.floor(index / 5) * 0.2, 0.18);
              particles.add(bead);
            }
            particles.position.set(origin.x, origin.y * 0.45, origin.z);
            addEffect(particles, 0.9, (progress) => {
              particles.position.y = (source?.root.position.y ?? 0) + progress * 0.72;
              particles.children.forEach((child, index) => {
                const material = (child as Object3D & { material: { opacity: number } }).material;
                material.opacity = 0.95 * (1 - progress);
                child.position.x += Math.sin(progress * Math.PI + index) * 0.0015;
              });
            });
          }

          const shouldShield = type === 'enemy_attack' || type === 'player_attack' || type === 'player_crit' || type === 'ultimate';
          if (shouldShield) {
            const shieldTargets = [...actors.values()].filter((actor) => actor.side === targetSide && actor.role === 'tank');
            for (const tank of shieldTargets) {
              const shield = new THREE.Mesh(
                new THREE.SphereGeometry(0.74, 16, 12),
                new THREE.MeshBasicMaterial({ color: 0x75cfff, wireframe: true, transparent: true, opacity: 0.56, depthWrite: false })
              );
              shield.position.copy(tank.root.position);
              shield.position.y += 0.84;
              addEffect(shield, 0.68, (progress) => {
                const pulse = 0.76 + Math.sin(progress * Math.PI) * 0.2;
                shield.scale.setScalar(pulse);
                (shield.material as { opacity: number }).opacity = 0.56 * (1 - progress);
              });
            }
          }
        };

        runtime = {
          sync: (nextFighters) => void syncActors(nextFighters),
          trigger: triggerEffect,
        };
        runtimeRef.current = runtime;

        const resize = () => {
          if (!containerRef.current || !renderer || !camera) return;
          const nextWidth = Math.max(containerRef.current.clientWidth, 1);
          const nextHeight = Math.max(containerRef.current.clientHeight, 1);
          renderer.setSize(nextWidth, nextHeight, false);
          camera.aspect = nextWidth / nextHeight;
          camera.updateProjectionMatrix();
          layoutActorTransforms(fightersRef.current);
        };
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);
        resize();

        await syncActors(fightersRef.current);
        if (cancelled) return;
        actorsReady = true;
        const pendingEvent = eventRef.current;
        if (pendingEvent.eventId > 0) {
          runtime.trigger(pendingEvent.eventId, pendingEvent.eventType ?? 'idle', pendingEvent.attackerId);
        }
        readyRef.current?.();

        let previous = performance.now() / 1000;
        let fpsWindowStart = performance.now();
        let fpsFrameCount = 0;
        let degradedPixelRatio = false;
        let lowFpsStrikes = 0;
        const render = (timestamp: number) => {
          if (cancelled || !renderer || !scene || !camera) return;
          const now = timestamp / 1000;
          const delta = Math.min(now - previous, 0.05);
          previous = now;

          // Frame-time watchdog ringan (abaikan tab hidden agar tidak salah deteksi)
          if (actorsReady && typeof document !== 'undefined' && document.visibilityState === 'visible') {
            fpsFrameCount += 1;
            const winMs = timestamp - fpsWindowStart;
            if (winMs >= 2500) {
              const avgFps = (fpsFrameCount * 1000) / winMs;
              fpsFrameCount = 0;
              fpsWindowStart = timestamp;
              if (avgFps < 22) {
                lowFpsStrikes += 1;
                if (!degradedPixelRatio) {
                  degradedPixelRatio = true;
                  renderer.setPixelRatio(1);
                } else if (lowFpsStrikes >= 2) {
                  setLite3dMode(true);
                  return;
                }
              } else {
                lowFpsStrikes = Math.max(0, lowFpsStrikes - 1);
              }
            }
          }

          auraShaderUniforms.uTime.value = now;
          auraShaderUniforms.uColor.value.setHex(isClashRef.current ? 0xfbbf24 : 0x38bdf8);
          ambientMotes.rotation.y = now * 0.14;
          ambientMotes.position.y = Math.sin(now * 1.1) * 0.05;
          arenaHalo.scale.setScalar(1 + Math.sin(now * 1.4) * 0.025);
          centerCoreRing.rotation.z = -now * 0.35;
          daisBevel.material.opacity = isClashRef.current ? 0.75 + Math.sin(now * 6) * 0.2 : 0.72;
          coliseumCrystals.forEach((item, idx) => {
            item.crystal.rotation.y = now * 1.2 + idx;
            item.crystal.position.y = 1.32 + Math.sin(now * 2.2 + idx) * 0.04;
            item.baseMat.emissiveIntensity = isClashRef.current ? 1.15 + Math.sin(now * 7) * 0.35 : 0.75;
          });

          // Camera trauma decay (GameFeel.js damped impulse)
          if (cameraTrauma > 0.001) {
            cameraTrauma = Math.max(0, cameraTrauma - delta * 3.8);
            const shakeAmt = cameraTrauma * cameraTrauma * 0.09;
            camera.position.x = (Math.random() * 2 - 1) * shakeAmt;
            camera.position.y = 2.1 + (Math.random() * 2 - 1) * shakeAmt * 0.6;
            camera.position.z = baseCameraZ;
          } else {
            camera.position.set(0, 2.1, baseCameraZ);
          }

          actors.forEach((actor) => {
            const lungeDuration = actor.role === 'assassin' ? 0.66 : actor.role === 'tank' ? 0.78 : 0.72;
            const inHitStop = now >= actor.hitStopStart && now < actor.hitStopUntil;
            if (!inHitStop) {
              actor.mixer.update(delta);
            }
            const curve = updateHeroRigProceduralLayer(
              actor.rig,
              actor.pose as RigPose,
              now,
              actor.actionStartedAt,
              lungeDuration,
              actor.id.length,
              THREE
            );
            if (actor.pose === 'idle') {
              actor.root.position.x = actor.homeX;
              actor.root.position.y = Math.sin(now * 2.2 + actor.id.length) * 0.018;
              actor.shadow.scale.setScalar(1 - actor.root.position.y * 1.4);
              actor.roleRing.scale.setScalar(1 + Math.sin(now * 2 + actor.id.length) * 0.035);
            } else {
              const isAttack = actor.pose === 'attack' || actor.pose === 'crit' || actor.pose === 'ultimate';
              const lungeFactor = curve ? curve.lunge : 0;
              if (isAttack && actor.dashTargetX !== 0) {
                const span = actor.dashTargetX - actor.homeX;
                actor.root.position.x = actor.homeX + lungeFactor * span;
                actor.root.position.y = Math.max(0, lungeFactor) * 0.08;
              } else {
                const flinch = actor.pose === 'hit' ? -0.18 * Math.sin(Math.min((now - actor.actionStartedAt) / 0.45, 1) * Math.PI) : 0;
                const dir = actor.side === 'left' ? 1 : -1;
                actor.root.position.x = actor.homeX + flinch * dir;
                actor.root.position.y = 0;
              }
              actor.shadow.scale.setScalar(1);
              actor.roleRing.scale.setScalar(1 + Math.max(0, lungeFactor) * 0.18);
            }
          });
          const elapsed = performance.now() / 1000;
          for (let index = effects.length - 1; index >= 0; index -= 1) {
            const effect = effects[index];
            const progress = Math.min((elapsed - effect.startedAt) / effect.duration, 1);
            effect.update(progress);
            if (progress >= 1) {
              scene.remove(effect.root);
              disposeEffect(effect);
              effects.splice(index, 1);
            }
          }
          renderer.render(scene, camera);
          frame = requestAnimationFrame(render);
        };
        frame = requestAnimationFrame(render);
      } catch (error) {
        console.error('Failed to initialize the 3D battle scene:', error);
      }
    };

    void initialize();
    return () => {
      cancelled = true;
      runtimeRef.current = null;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      actors.forEach((actor) => {
        actor.mixer.stopAllAction();
        disposeHeroRig(actor.rig);
        scene?.remove(actor.root);
      });
      effects.forEach(disposeEffect);
      scene?.traverse((object) => {
        const mesh = object as Object3D & { geometry?: { dispose: () => void }; material?: unknown };
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => (item as { dispose?: () => void }).dispose?.());
        else (material as { dispose?: () => void } | undefined)?.dispose?.();
      });
      disposeEnv?.();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, []);

  useEffect(() => {
    runtimeRef.current?.sync(fighters);
  }, [fighters]);

  useEffect(() => {
    eventRef.current = { eventId, eventType, attackerId };
    if (eventId > 0) runtimeRef.current?.trigger(eventId, eventType, attackerId);
  }, [eventId, eventType, attackerId]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    />
  );
}

export default function BattleScene(props: BattleSceneProps) {
  return (
    <WebGLErrorBoundary fallback={null}>
      <BattleSceneCanvas {...props} />
    </WebGLErrorBoundary>
  );
}
