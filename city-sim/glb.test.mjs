import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANDMARKS, LANDMARK_BY_MESH } from './environment/landmarks.js';
import { RenderScheduler } from './environment/renderController.js';
import { configureOrbitControls, clampCameraRig } from './environment/cameraController.js';
import * as T from 'three';

test('Optimized GLB and self-hosted Meshopt decoder exist and meet size/mesh targets', () => {
  const glbPath = 'public/models/UGE_Landmarks.optimized.glb';
  const decoderPath = 'public/decoders/meshopt/meshopt_decoder.module.js';
  assert.equal(fs.existsSync(glbPath), true);
  assert.equal(fs.existsSync(decoderPath), true);

  const buf = fs.readFileSync(glbPath);
  assert.ok(buf.byteLength < 3 * 1024 * 1024, 'Optimized GLB should be under 3 MB');
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  assert.equal(gltf.meshes.length, 19);
  assert.equal(gltf.materials.length, 1);
  assert.ok((gltf.extensionsUsed || []).includes('EXT_meshopt_compression'));
});

test('Landmark metadata maps all major Sri Lankan landmarks', () => {
  assert.equal(LANDMARKS.length, 10);
  assert.ok(LANDMARK_BY_MESH.has('Colombo Lotus Tower'));
  assert.ok(LANDMARK_BY_MESH.has('Sigiriya and water gardens'));
  assert.ok(LANDMARK_BY_MESH.has('Nine Arch Bridge and blue train'));
  assert.ok(LANDMARK_BY_MESH.has('Galle Fort and lighthouse'));
});

test('OrbitControls configuration and camera clamping prevent clipping below board', () => {
  const ctl = { target: new T.Vector3(500, -20, 500) };
  const cam = { position: new T.Vector3(0, -100, 0) };
  configureOrbitControls(ctl);
  assert.equal(ctl.enableDamping, true);
  assert.ok(ctl.maxPolarAngle <= 1.4);
  clampCameraRig(cam, ctl);
  assert.equal(cam.position.y, 10);
  assert.equal(ctl.target.x, 230);
  assert.equal(ctl.target.y, 0);
  assert.equal(ctl.target.z, 230);
});

test('RenderScheduler skips frames when hidden and consumes dirty flag once', () => {
  const sched = new RenderScheduler();
  assert.equal(sched.consume(), true);
  assert.equal(sched.consume(), false);
  sched.invalidate();
  sched.hidden = true;
  assert.equal(sched.consume(), false);
  sched.hidden = false;
  assert.equal(sched.consume(), true);
});
