import * as T from 'three';

const WINDOW_MESHES = new Set([
  'Colombo - inclined lattice towers',
  'Colombo - curved skybridge towers',
  'City district 1',
  'City district 2',
  'City district 3',
  'City district 5',
  'City district 6'
]);

export function createCityMaterials() {
  const dayMat = new T.MeshLambertMaterial({
    vertexColors: true,
    color: 0xffffff
  });

  const nightMat = new T.MeshLambertMaterial({
    vertexColors: true,
    color: 0xb8c5dc,
    emissive: new T.Color(0x0d0b08),
    emissiveIntensity: 0.25
  });

  const nightWindowMat = new T.MeshLambertMaterial({
    vertexColors: true,
    color: 0xb8c5dc,
    emissive: new T.Color(0x0d0b08),
    emissiveIntensity: 0.25
  });

  // World-space procedural building window lights strictly for vertical building walls (never trees, roofs, or landmarks)
  nightWindowMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;\nvarying vec3 vVertCol;'
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);\n#ifdef USE_COLOR\nvVertCol = color;\n#else\nvVertCol = vec3(1.0);\n#endif'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;
        varying vec3 vVertCol;
        float winHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        bool isFoliage = (vVertCol.g > vVertCol.r * 1.12 && vVertCol.g > vVertCol.b * 1.12);
        if (!isFoliage && abs(vWorldNorm.y) < 0.12 && vWorldPos.y > 4.0) {
          vec2 uvWin = abs(vWorldNorm.x) > abs(vWorldNorm.z) ? vWorldPos.zy : vWorldPos.xy;
          vec2 cell = floor(uvWin * vec2(0.55, 0.42));
          vec2 f = fract(uvWin * vec2(0.55, 0.42));
          float pad = step(0.24, f.x) * step(f.x, 0.76) * step(0.26, f.y) * step(f.y, 0.74);
          float h = winHash(vec3(cell, floor(vWorldPos.x * 0.12 + vWorldPos.z * 0.12)));
          float lit = step(0.64, h) * pad;
          totalEmissiveRadiance += vec3(1.0, 0.78, 0.38) * lit * 1.1;
        }`
      );
  };
  nightWindowMat.customProgramCacheKey = () => 'uge-city-night-windows-v2';

  return { dayMat, nightMat, nightWindowMat };
}

export function applyCityMaterialMode(cityRoot, night, mats) {
  if (!cityRoot) return;
  cityRoot.traverse(obj => {
    if (obj.isMesh && obj.userData.isCityMesh) {
      const targetMat = night
        ? WINDOW_MESHES.has(obj.name)
          ? mats.nightWindowMat
          : mats.nightMat
        : mats.dayMat;
      if (obj.material !== targetMat) {
        obj.material = targetMat;
      }
    }
  });
}
