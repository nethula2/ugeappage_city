import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const CITY_MODEL_URL = '/models/UGE_Landmarks.optimized.glb?v=1';

let activeLoad = null;

export async function loadOptimizedCity({
  url = CITY_MODEL_URL,
  material,
  onProgress
} = {}) {
  if (activeLoad) return activeLoad;

  activeLoad = (async () => {
    await MeshoptDecoder.ready;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const gltf = await loader.loadAsync(url, evt => {
      if (onProgress && evt.total > 0) {
        onProgress(Math.min(1, evt.loaded / evt.total));
      }
    });

    const cityRoot = gltf.scene;
    cityRoot.name = 'UGE_STATIC_CITY';

    const box = new T.Box3().setFromObject(cityRoot);
    const size = new T.Vector3();
    const center = new T.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let meshCount = 0;
    let triangleCount = 0;

    cityRoot.traverse(object => {
      if (object.isMesh) {
        meshCount++;
        object.userData.isCityMesh = true;
        if (material) object.material = material;
        object.castShadow = true;
        object.receiveShadow = true;
        object.updateMatrix();
        object.matrixAutoUpdate = false;
        object.frustumCulled = true;
        const geo = object.geometry;
        if (geo) {
          if (!geo.boundingBox) geo.computeBoundingBox();
          if (!geo.boundingSphere) geo.computeBoundingSphere();
          triangleCount += geo.index
            ? geo.index.count / 3
            : (geo.attributes.position?.count || 0) / 3;
        }
      }
    });

    return {
      cityRoot,
      bounds: { min: box.min.clone(), max: box.max.clone(), size, center },
      meshCount,
      triangleCount: Math.round(triangleCount)
    };
  })();

  try {
    return await activeLoad;
  } catch (err) {
    activeLoad = null;
    throw err;
  }
}

export function resetCityLoaderCache() {
  activeLoad = null;
}
