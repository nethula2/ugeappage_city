import fs from "node:fs";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import {
  dedup,
  prune,
  weld,
  reorder,
  quantize,
  meshopt
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const ROOT = process.cwd();
const SRC_GLB = path.join(ROOT, "assets", "source", "UGE_Landmarks.glb");
const OUT_GLB = path.join(ROOT, "public", "models", "UGE_Landmarks.optimized.glb");
const DECODER_SRC = path.join(ROOT, "node_modules", "three", "examples", "jsm", "libs", "meshopt_decoder.module.js");
const DECODER_OUT = path.join(ROOT, "public", "decoders", "meshopt", "meshopt_decoder.module.js");

function collectStats(doc) {
  let meshes = 0;
  let primitives = 0;
  let vertices = 0;
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    meshes++;
    for (const prim of mesh.listPrimitives()) {
      primitives++;
      const pos = prim.getAttribute("POSITION");
      const vCount = pos ? pos.getCount() : 0;
      const idx = prim.getIndices();
      const tCount = idx ? idx.getCount() / 3 : vCount / 3;
      vertices += vCount;
      triangles += tCount;
    }
  }
  return {
    meshes,
    primitives,
    materials: doc.getRoot().listMaterials().length,
    textures: doc.getRoot().listTextures().length,
    vertices,
    triangles: Math.round(triangles)
  };
}

async function main() {
  if (!fs.existsSync(SRC_GLB)) {
    throw new Error(`Source GLB not found: ${SRC_GLB}`);
  }
  await MeshoptEncoder.ready;

  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression])
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });

  const doc = await io.read(SRC_GLB);
  const beforeBytes = fs.statSync(SRC_GLB).size;
  const before = collectStats(doc);

  await doc.transform(
    dedup(),
    prune(),
    weld({ tolerance: 0.0001 }),
    reorder({ encoder: MeshoptEncoder }),
    quantize({
      quantizePosition: 14,
      quantizeNormal: 8,
      quantizeColor: 8
    }),
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium"
    })
  );

  fs.mkdirSync(path.dirname(OUT_GLB), { recursive: true });
  await io.write(OUT_GLB, doc);

  fs.mkdirSync(path.dirname(DECODER_OUT), { recursive: true });
  if (fs.existsSync(DECODER_SRC)) {
    fs.copyFileSync(DECODER_SRC, DECODER_OUT);
  }

  const afterBytes = fs.statSync(OUT_GLB).size;
  const after = collectStats(doc);

  console.log("=== UGE_Landmarks GLB Optimization ===");
  console.log(`Input:  ${(beforeBytes / 1024 / 1024).toFixed(2)} MB (${beforeBytes} bytes)`);
  console.log(`Output: ${(afterBytes / 1024 / 1024).toFixed(2)} MB (${afterBytes} bytes)`);
  console.log(`Reduction: ${((1 - afterBytes / beforeBytes) * 100).toFixed(1)}%`);
  console.log("Before stats:", before);
  console.log("After stats: ", after);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
