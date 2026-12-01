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
import {
  HERO_MODEL_URLS,
  HERO_ROLE_COLORS,
  applySceneEnvironment,
  findClipName,
  type HeroRole,
} from '@/lib/heroModels';
import {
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
}

interface BattleSceneProps {
  fighters: SceneFighter[];
  eventId?: number;
  eventType?: SceneEventType;
  attackerId?: string;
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
  actionStartedAt: number;
  hitStopUntil: number;
}

interface Runtime {
  sync: (fighters: SceneFighter[]) => void;
  trigger: (eventId: number, eventType: SceneEventType, attackerId?: string) => void;
}

function actionNameFor(pose: FighterPose, role: HeroRole): string {
  if (pose === 'idle') return 'idle';
  if (pose === 'attack' || pose === 'crit') return 'slash';
  if (pose === 'hit' || pose === 'stun') return 'hurt';
  if (pose === 'defeat') return 'defeat_02';
  if (pose === 'heal' || pose === 'ultimate') return role === 'healer' ? 'cast_a_spell' : 'slash';
  return 'idle';
}

export default function BattleScene({
  fighters,
  eventId = 0,
  eventType = 'idle',
  attackerId,
  className = '',
  onReady,
}: BattleSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const fightersRef = useRef(fighters);
  const readyRef = useRef(onReady);
  const eventRef = useRef({ eventId, eventType, attackerId });

  useEffect(() => {
    fightersRef.current = fighters;
    readyRef.current = onReady;
  }, [fighters, onReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
        const [THREE, { GLTFLoader }, { clone: cloneSkinned }] = await Promise.all([
          import('three'),
          import('three/addons/loaders/GLTFLoader.js'),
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

        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(12, 8),
          new THREE.MeshBasicMaterial({ color: 0x111a2c, transparent: true, opacity: 0.26, depthWrite: false })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.025;
        scene.add(ground);

        const platform = new THREE.Mesh(
          new THREE.CircleGeometry(3.55, 64),
          new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.46, depthWrite: false })
        );
        platform.rotation.x = -Math.PI / 2;
        platform.position.y = -0.018;
        scene.add(platform);
        const arenaRim = new THREE.Mesh(
          new THREE.TorusGeometry(3.48, 0.026, 8, 80),
          new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.72, depthWrite: false })
        );
        arenaRim.rotation.x = Math.PI / 2;
        arenaRim.position.y = 0.008;
        scene.add(arenaRim);
        const innerRim = new THREE.Mesh(
          new THREE.TorusGeometry(1.65, 0.012, 6, 64),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, depthWrite: false })
        );
        innerRim.rotation.x = Math.PI / 2;
        innerRim.position.y = 0.006;
        scene.add(innerRim);
        const arenaHalo = new THREE.Mesh(
          new THREE.RingGeometry(1.05, 1.09, 64),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })
        );
        arenaHalo.position.set(0, 1.22, -1.1);
        scene.add(arenaHalo);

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
        renderer.domElement.setAttribute('aria-hidden', 'true');
        container.appendChild(renderer.domElement);
        disposeEnv = await applySceneEnvironment(THREE, renderer, scene, 0.72);
        if (cancelled) {
          disposeEnv();
          return;
        }

        const loader = new GLTFLoader();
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
          const clipName = findClipName(prototypes.get(actor.role)?.animations ?? [], actionNameFor(pose, actor.role));
          const next = clipName ? actor.actions.get(clipName) : undefined;
          actor.pose = pose;
          actor.actionStartedAt = performance.now() / 1000;
          if (!next || actor.currentAction === next) return;
          const isLoop = pose === 'idle' || (pose as RigPose) === 'victory';
          next.reset();
          configureTripoActionPlayback(next, clipName ?? 'idle', pose as RigPose, actor.role);
          next.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
          next.clampWhenFinished = !isLoop;
          next.fadeIn(0.1).play();
          actor.currentAction?.fadeOut(0.08);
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
          const rig = await setupHeroRig(model, fighter.role, THREE, {
            facingSign: fighter.side === 'left' ? 1 : -1,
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
            new THREE.MeshBasicMaterial({ color: HERO_ROLE_COLORS[fighter.role], transparent: true, opacity: 0.78, depthWrite: false })
          );
          roleRing.rotation.x = Math.PI / 2;
          roleRing.position.y = 0.014;
          root.add(roleRing);
          const teamAuraRing = new THREE.Mesh(
            new THREE.RingGeometry(0.47, 0.52, 32),
            new THREE.MeshBasicMaterial({
              color: fighter.side === 'left' ? 0x38bdf8 : 0xfb7185,
              transparent: true,
              opacity: 0.35,
              depthWrite: false,
              side: THREE.DoubleSide,
            })
          );
          teamAuraRing.rotation.x = -Math.PI / 2;
          teamAuraRing.position.y = 0.01;
          root.add(teamAuraRing);
          scene.add(root);

          const mixer = new THREE.AnimationMixer(model);
          const actions = new Map<string, AnimationAction>();
          for (const clip of prototype.animations) actions.set(clip.name, mixer.clipAction(clip));
          const actor: Actor = {
            id: fighter.id,
            role: fighter.role,
            side: fighter.side,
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
            actionStartedAt: performance.now() / 1000,
            hitStopUntil: 0,
          };
          mixer.addEventListener('finished', (event) => {
            if (event.action === actor.currentAction && actor.pose !== 'idle' && actor.pose !== 'defeat') {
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
            // Mobile GLBs face local -Z; mirror yaw so both teams face the arena center.
            actor.root.rotation.y = fighter.side === 'left' ? -Math.PI / 4 : Math.PI / 4;
            const squadScale = count >= 3 ? 0.85 : count === 2 ? 0.93 : 1;
            actor.root.scale.setScalar(squadScale);
          }
        };

        const syncActors = async (nextFighters: SceneFighter[]) => {
          if (!scene || cancelled) return;
          const desiredIds = new Set(nextFighters.map((fighter) => fighter.id));
          for (const [id, actor] of actors) {
            if (!desiredIds.has(id)) {
              scene.remove(actor.root);
              actor.mixer.stopAllAction();
              actors.delete(id);
            }
          }

          await Promise.all(
            nextFighters.map(async (fighter) => {
              let actor = actors.get(fighter.id);
              if (actor && actor.role !== fighter.role) {
                scene?.remove(actor.root);
                actor.mixer.stopAllAction();
                disposeHeroRig(actor.rig);
                actors.delete(fighter.id);
                actor = undefined;
              }
              if (!actor) {
                actor = (await createActor(fighter)) ?? undefined;
                if (actor) actors.set(fighter.id, actor);
              }
              if (!actor || cancelled) return;
              if (actor.pose !== fighter.pose) setPose(actor, fighter.pose);
            })
          );
          if (!cancelled) layoutActorTransforms(nextFighters);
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
            const from = source?.root.position.x ?? (type === 'enemy_attack' ? 1.2 : -1.2);
            const to = target?.root.position.x ?? -from;

            // Per-actor hit-stop + camera trauma + emissive armor pulse (GameFeel pattern)
            const isHeavy = type === 'player_crit' || type === 'ultimate' || type === 'enemy_attack';
            cameraTrauma = Math.min(1, cameraTrauma + (type === 'ultimate' ? 0.85 : isHeavy ? 0.55 : 0.25));
            if (source) {
              triggerRigFlash(source.rig, color, type === 'ultimate' ? 0.45 : 0.25);
            }
            if (target) {
              triggerRigFlash(target.rig, type === 'enemy_attack' ? 0xf43f5e : 0xffffff, 0.3);
            }
            if (isHeavy) {
              const freezeDur = type === 'ultimate' ? 0.1 : 0.07;
              if (source) source.hitStopUntil = nowSec + freezeDur;
              if (target) target.hitStopUntil = nowSec + freezeDur;
            }

            // Weapon tip emission point from real R_Hand bone socket
            const tipPos = source ? getWeaponTipWorldPosition(source.rig, source.root, THREE) : new THREE.Vector3(from, 0.95, 0.2);

            // Additive stretched slash crescent emitted along strike path
            const slash = new THREE.Mesh(
              new THREE.TorusGeometry(type === 'ultimate' ? 0.82 : 0.58, type === 'ultimate' ? 0.11 : 0.075, 8, 28, Math.PI * 1.35),
              new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.94,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
              })
            );
            slash.position.set(tipPos.x, Math.max(0.75, tipPos.y), Math.max(0.45, tipPos.z));
            slash.rotation.z = -0.45;
            addEffect(slash, 0.42, (progress) => {
              slash.position.x = tipPos.x + (to - tipPos.x) * Math.min(1, progress * 1.25);
              slash.scale.setScalar(0.55 + progress * 0.78);
              (slash.material as { opacity: number }).opacity = 0.94 * (1 - progress);
            });

            // Additive velocity-stretched impact sparks (VfxKit pattern)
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
                  opacity: 0.95,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                })
              );
              spark.rotation.z = angle - Math.PI / 2;
              burst.add(spark);
              velocities.push({ vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.75 + 0.25, vz: 0.18 });
            }
            burst.position.set(to, 0.88, 0.45);
            addEffect(burst, 0.46, (progress) => {
              burst.children.forEach((child, idx) => {
                const v = velocities[idx];
                child.position.set(v.vx * progress, v.vy * progress - 0.55 * progress * progress, v.vz * progress);
                child.scale.set(1, Math.max(0.25, 1.3 - progress), 1);
                ((child as Object3D & { material: { opacity: number } }).material).opacity = 0.95 * (1 - progress);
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
        const render = (timestamp: number) => {
          if (cancelled || !renderer || !scene || !camera) return;
          const now = timestamp / 1000;
          const delta = Math.min(now - previous, 0.05);
          previous = now;

          ambientMotes.rotation.y = now * 0.14;
          ambientMotes.position.y = Math.sin(now * 1.1) * 0.05;
          arenaHalo.scale.setScalar(1 + Math.sin(now * 1.4) * 0.025);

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
            const lungeDuration = actor.role === 'assassin' ? 0.56 : actor.role === 'tank' ? 0.72 : 0.62;
            if (now >= actor.hitStopUntil) {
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
              const distance = actor.role === 'assassin' ? 0.36 : actor.role === 'tank' ? 0.2 : 0.26;
              const direction = actor.side === 'left' ? 1 : -1;
              const lungeFactor = curve ? curve.lunge : 0;
              actor.root.position.x = actor.homeX + (isAttack ? lungeFactor * distance * direction : 0);
              actor.root.position.y = isAttack ? Math.max(0, lungeFactor) * 0.05 : 0;
              actor.shadow.scale.setScalar(1);
              actor.roleRing.scale.setScalar(1 + Math.max(0, lungeFactor) * 0.15);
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
