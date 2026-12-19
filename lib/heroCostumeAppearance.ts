import type { Bone, Mesh, Object3D, SkinnedMesh } from 'three';
import type { HeroRole } from './heroModels';

const PALETTES = {
  assassin: { fabric: 0x354b68, leather: 0x51433d, armor: 0x415b79, cloth: 0x34747e, trim: 0xb59154 },
  tank: { fabric: 0x283b50, leather: 0x473b36, armor: 0x607b94, cloth: 0x315b75, trim: 0xb48a50 },
  healer: { fabric: 0xc2bba9, leather: 0x36525a, armor: 0x6c9298, cloth: 0x287a76, trim: 0xb69a61 },
} satisfies Record<HeroRole, Record<string, number>>;

// Costume markings live on the original skinned surface, so they follow every pose.
const PATTERNS: Record<HeroRole, string> = {
  assassin: `
    float sashDistance = abs(p.y + 0.51 + 0.18 * p.x);
    clothMask = (1.0 - smoothstep(0.055, 0.075, sashDistance)) * torso;
    trimMask = (1.0 - smoothstep(0.008, 0.018, abs(sashDistance - 0.065))) * torso * 0.7;
    armorMask = max(shoulder * 0.85, torso * smoothstep(-0.34, -0.25, p.y) * 0.55);
  `,
  tank: `
    float plateEdge = 0.39 - 0.20 * max(0.0, -p.y);
    float plate = (1.0 - smoothstep(plateEdge, plateEdge + 0.025, abs(p.x)));
    float plateY = p.y - 0.26 * abs(p.x);
    armorMask = max(shoulder, torso * plate * smoothstep(-0.42, -0.39, plateY));
    float joint = min(abs(plateY + 0.18), abs(plateY - 0.10));
    trimMask = (1.0 - smoothstep(0.008, 0.018, joint)) * armorMask * 0.75;
    clothMask = torso * (1.0 - smoothstep(0.035, 0.055, abs(p.y + 0.53)));
    float helmet = smoothstep(0.53, 0.59, p.y)
      * (1.0 - smoothstep(0.36, 0.43, abs(p.x)));
    armorMask = max(armorMask, helmet);
    float brow = abs(p.y - 0.91 + 0.18 * abs(p.x));
    trimMask = max(trimMask, helmet * (1.0 - smoothstep(0.009, 0.022, brow)) * 0.7);
  `,
  healer: `
    float collarLine = p.y - 0.72 * abs(p.x);
    clothMask = torso * (1.0 - smoothstep(0.065, 0.085, abs(collarLine - 0.10)));
    float sash = torso * (1.0 - smoothstep(0.045, 0.065, abs(p.y + 0.47 + 0.20 * p.x)));
    clothMask = max(clothMask, sash);
    float robeEdge = smoothstep(0.22, 0.30, abs(p.x))
      * (1.0 - smoothstep(0.47, 0.55, abs(p.x)))
      * smoothstep(-2.05, -1.88, p.y) * (1.0 - smoothstep(-0.79, -0.70, p.y));
    clothMask = max(clothMask, robeEdge * 0.65);
    trimMask = torso * (1.0 - smoothstep(0.008, 0.018, abs(abs(collarLine - 0.10) - 0.075)));
    armorMask = shoulder * 0.55;
  `,
};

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
        shader.uniforms.costumeArmorColor = { value: new THREE.Color(palette.armor) };
        shader.uniforms.costumeClothColor = { value: new THREE.Color(palette.cloth) };
        shader.uniforms.costumeTrimColor = { value: new THREE.Color(palette.trim) };
        shader.vertexShader = `attribute vec4 costumeCoord;
          varying vec4 vCostumeCoord;
        ` + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n vCostumeCoord = costumeCoord;');
        shader.fragmentShader = `varying vec4 vCostumeCoord;
          uniform vec3 costumeArmorColor;
          uniform vec3 costumeClothColor;
          uniform vec3 costumeTrimColor;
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
          float torso = (1.0 - smoothstep(0.42, 0.48, abs(p.x)))
            * smoothstep(-0.70, -0.64, p.y) * (1.0 - smoothstep(0.43, 0.49, p.y))
            * smoothstep(0.015, 0.065, abs(p.z));
          float shoulder = smoothstep(0.32, 0.40, abs(p.x))
            * (1.0 - smoothstep(0.69, 0.76, abs(p.x)))
            * smoothstep(0.12, 0.20, p.y) * (1.0 - smoothstep(0.48, 0.55, p.y));
          float armorMask = 0.0;
          float clothMask = 0.0;
          float trimMask = 0.0;
          ${PATTERNS[role]}
          diffuseColor.rgb = mix(diffuseColor.rgb, costumeArmorColor * costumeDetail, armorMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, costumeClothColor * costumeDetail, clothMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, costumeTrimColor * costumeDetail, trimMask);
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
        `).replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.40, armorMask);
        `).replace('#include <metalnessmap_fragment>', `
          #include <metalnessmap_fragment>
          metalnessFactor = mix(metalnessFactor, 0.46, armorMask);
        `);
      };
      mat.customProgramCacheKey = () => `hero-costume-v2-${role}`;
      mat.needsUpdate = true;
    }
  });
}
