import type { Bone, Mesh, Object3D, SkinnedMesh } from 'three';
import type { HeroRole } from './heroModels';

const PALETTES = {
  assassin: { fabric: 0x354b68, leather: 0x51433d, armor: 0x415b79, cloth: 0x34747e, trim: 0xb59154 },
  tank: { fabric: 0x283b50, leather: 0x473b36, armor: 0x607b94, cloth: 0x315b75, trim: 0xb48a50 },
  healer: { fabric: 0xc2bba9, leather: 0x36525a, armor: 0x6c9298, cloth: 0x287a76, trim: 0xb69a61 },
} satisfies Record<HeroRole, Record<string, number>>;

export function applyHeroCostume(
  model: Object3D,
  bones: Partial<Record<string, Bone>>,
  role: HeroRole,
  THREE: typeof import('three')
): void {
  const left = bones.L_Upperarm;
  const right = bones.R_Upperarm;
  const spine = bones.Spine02;
  const neck = bones.NeckTwist01;
  const pelvis = bones.Pelvis;
  if (!left || !right || !spine || !neck || !pelvis) return;

  model.updateMatrixWorld(true);
  const position = (bone: Bone) => bone.getWorldPosition(new THREE.Vector3());
  const width = position(left).distanceTo(position(right));
  if (!Number.isFinite(width) || width < 0.001) return;
  const up = position(neck).sub(position(pelvis)).normalize();
  const side = position(right).sub(position(left));
  side.addScaledVector(up, -side.dot(up)).normalize();
  const front = new THREE.Vector3().crossVectors(side, up).normalize();
  if (bones.R_Foot && bones.R_ToeBase &&
      front.dot(position(bones.R_ToeBase).sub(position(bones.R_Foot))) < 0) {
    side.negate();
    front.negate();
  }
  const chest = position(spine);
  const head = bones.Head ? position(bones.Head) : null;
  const bounds = new THREE.Box3().setFromObject(model);
  const height = bounds.max.y - bounds.min.y;
  if (height <= 0) return;
  const palette = PALETTES[role];
  const fabric = new THREE.Color(palette.fabric);
  const leather = new THREE.Color(palette.leather);
  const skin = new THREE.Color(0xd59b72);
  const hair = new THREE.Color(0x292638);
  const point = new THREE.Vector3();
  const relative = new THREE.Vector3();
  const headRelative = new THREE.Vector3();
  const color = new THREE.Color();

  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.geometry.attributes.position) return;
    if (mesh.name.startsWith('Costume_')) return;
    const geometry = mesh.geometry.clone();
    mesh.geometry = geometry;
    const vertices = geometry.attributes.position;
    const colors = new Float32Array(vertices.count * 3);
    const coords = new Float32Array(vertices.count * 4);
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i);
      const skinned = mesh as SkinnedMesh;
      if (skinned.isSkinnedMesh) skinned.applyBoneTransform(i, point);
      point.applyMatrix4(mesh.matrixWorld);
      relative.copy(point).sub(chest);
      const h = (point.y - bounds.min.y) / height;
      coords[i * 4] = relative.dot(side) / width;
      coords[i * 4 + 1] = relative.dot(up) / width;
      coords[i * 4 + 2] = relative.dot(front) / width;
      coords[i * 4 + 3] = h;
      if (head) headRelative.copy(point).sub(head);
      const hy = head ? headRelative.dot(up) / width : -1;
      const hx = head ? Math.abs(headRelative.dot(side)) / width : 1;
      const hz = head ? headRelative.dot(front) / width : 0;
      if (hy > 0.015 && hx < 0.36) {
        color.copy(hy > 0.48 - 0.22 * hx || hz < -0.08 ? hair : skin);
      } else {
        color.copy(h < 0.19 || (h > 0.47 && h < 0.53) ? leather : fabric);
      }
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('costumeCoord', new THREE.BufferAttribute(coords, 4));
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const mat = material as import('three').MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial) continue;
      mat.color.set(0xffffff);
      mat.vertexColors = true;
      mat.metalness = role === 'tank' ? 0.30 : 0.12;
      mat.roughness = role === 'tank' ? 0.42 : 0.62;
      mat.metalnessMap = null;
      mat.roughnessMap = null;
      mat.normalScale.multiplyScalar(0.8);
      mat.envMapIntensity = 0.65;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = `attribute vec4 costumeCoord;
          varying vec4 vCostumeCoord;
        ` + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vCostumeCoord = costumeCoord;');
        shader.fragmentShader = `varying vec4 vCostumeCoord;
        ` + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 originalCostumeColor = diffuseColor.rgb;
          float costumeDetail = 1.0;
          #ifdef USE_MAP
            costumeDetail = 0.18 + 0.82 * dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            diffuseColor.rgb = vec3(costumeDetail);
          #endif
        `).replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 p = vCostumeCoord.xyz;
          ${role === 'tank' ? `
            diffuseColor.rgb = mix(diffuseColor.rgb, originalCostumeColor, 0.26);
          ` : ''}
          ${role === 'healer' ? `
            float headDetail = smoothstep(0.81, 0.85, vCostumeCoord.w);
            float warmSkin = smoothstep(1.08, 1.22,
              originalCostumeColor.r / max(originalCostumeColor.g, 0.01));
            float exposedArm = smoothstep(0.38, 0.48, abs(p.x))
              * smoothstep(-0.48, -0.35, p.y) * (1.0 - smoothstep(0.20, 0.30, p.y));
            diffuseColor.rgb = mix(diffuseColor.rgb, originalCostumeColor,
              max(headDetail, warmSkin * exposedArm));
          ` : ''}
        `);
      };
      mat.customProgramCacheKey = () => `hero-costume-v2-${role}`;
      mat.needsUpdate = true;
    }
  });
}
