const fs = require('fs');
const lib = fs.existsSync('node_modules/three') ? '../node_modules/three' : '../../../UGE-City-P4/node_modules/three';
const T = require(lib);
const { mergeGeometries } = require(lib + '/examples/jsm/utils/BufferGeometryUtils.js');

const dom = {};
const noop = () => {};
function el() {
  return {
    style: {},
    classList: { toggle: noop },
    append: noop,
    addEventListener: noop,
    getContext: () => ({ fillText: noop, fillRect: noop, createRadialGradient: () => ({ addColorStop: noop }) })
  };
}
const document = {
  hidden: false,
  getElementById: k => (dom[k] ??= el()),
  createElement: el,
  querySelectorAll: () => [],
  addEventListener: noop,
  body: { prepend: noop, append: noop }
};
const window = {
  parent: { postMessage: noop },
  location: { origin: 'mock' },
  addEventListener: noop,
  innerWidth: 1200,
  innerHeight: 800,
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: noop,
  document
};
class OrbitControls {
  target = new T.Vector3();
  addEventListener = noop;
  update() {}
}

// Inline environment modules for Node smoke harness
const stripImportsExports = code =>
  code
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');

const envCode = [
  fs.readFileSync('city-sim/environment/landmarks.js', 'utf8'),
  fs.readFileSync('city-sim/environment/cityMaterials.js', 'utf8'),
  fs.readFileSync('city-sim/environment/cameraController.js', 'utf8'),
  fs.readFileSync('city-sim/environment/renderController.js', 'utf8')
].map(stripImportsExports).join('\n');

const stubLoader = `
const CITY_MODEL_URL = '/models/UGE_Landmarks.optimized.glb';
async function loadOptimizedCity() { return { cityRoot: new T.Group(), bounds: {}, meshCount: 19, triangleCount: 68618 }; }
function resetCityLoaderCache() {}
`;

const source = fs
  .readFileSync('city-sim/main.js', 'utf8')
  .replace(/^import .*$/gm, '')
  .replace(
    'new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })',
    '({domElement:el(),shadowMap:{},setSize:noop,setPixelRatio:noop,render:noop,clearDepth:noop,setViewport:noop})'
  );

Function(
  'window',
  'RoundedBoxGeometry',
  'T',
  'mergeGeometries',
  'OrbitControls',
  'el',
  'noop',
  ...Object.keys(window),
  envCode + '\n' + stubLoader + '\n' + source + `
frame(16); frame(1000);
if (plots.length !== 40) throw Error('bad board');
showPlot(plots[1]);
console.log(plots.length, 'plots verified');
$('night').onclick(); $('top').onclick(); $('reset').onclick();
if (sites.length !== 10) throw Error('expected 10 landmarks');
for (const f of sites) { inspect(f); frame(1050); }
cam.position.y = -50; clampCameraRig(cam, ctl);
if (cam.position.y < 10) throw Error('camera clamp failed');
const people = ['red', 'blue', 'green', 'purple'].map((color, id) => ({ color, id, position: 39 }));
receive({ players: people, properties: [], currentPlayerId: 0, phase: 'moving', origin: 39, diceResult: [3, 4], at: 1960, revision: 1 });
if (estates.filter(Boolean).length !== 0) throw Error('samples should be removed');
drawPieces(280);
if (markers[0].position.distanceTo(slot(0, -8.8, -6, .5)) > .01) throw Error('wrap');
reset(true);
const oldEye = cam.position.clone();
for (let j = 0; j < 60; j++) { drawPieces(j * 16); track(.016); }
if (!shot || markers[0].scale.y < 1.6 || ctl.target.distanceTo(markers[0].position) > 40) throw Error('tracking');
match.phase = 'building';
for (let j = 0; j < 160; j++) track(.016);
if (shot || cam.position.distanceTo(oldEye) > .01) throw Error('return');
console.log('FOLLOW PASS');
for (let n = 1; n <= 6; n++) {
  match.diceResult = [n, 7 - n]; match.phase = 'rolling'; drawPieces(1960);
  dice.forEach((o, j) => {
    if (new V(0, 0, 1).applyQuaternion(o.children[match.diceResult[j]].quaternion).applyQuaternion(o.quaternion).z < .999) throw Error('pip mismatch');
  });
}
receive({ ...match, phase: 'building', properties: [{ tileId: 1, ownerId: 1, buildingLevel: 5 }], revision: 2 });
frame(2000);
if (estates.filter(Boolean).length !== 1) throw Error('estate mismatch');
console.log('dice, crossing start, preview and real hotel passed');
if (sign.children.length !== 4 || signage.parent !== scene) throw Error('sign');
reset(true); tiltSign(); if (sign.rotation.x > -1.4) throw Error('overhead');
if (table.visible || paper.visible || room.visible) throw Error('map mode should hide surroundings');
console.log('billboard & clean map passed');
reset(false);
if (paper.children.length !== 16 || table.children.length !== 6 || scene.background !== garden) throw Error('table');
for (const o of paper.children) if (Math.max(Math.abs(o.position.x), Math.abs(o.position.z)) < 260) throw Error('paper on board');
console.log('Walnut, garden and 16 paper props passed');
reset(); roomLighting();
if (roomWalls.length !== 4 || !roomWalls[0].visible || roomWalls[2].visible || lamps.length !== 4 || lamps[0].intensity !== 21000) throw Error('night room');
$('night').onclick(); roomLighting();
if (lamps[0].intensity !== 9500) throw Error('day');
cam.position.set(-620, 330, 0); roomLighting();
if (roomWalls[1].visible || !roomWalls[2].visible) throw Error('cutaway');
console.log('Room, lamps and wall cutaways passed');
if (!lamps.every(l => l.parent === room)) throw Error('lights toggle');
let alpha = 1;
for (let z = 330; z <= 500; z++) {
  cam.position.set(0, 350, z); roomLighting();
  const a = roomWalls[2].userData.opacity;
  if (a > alpha || alpha - a > .012) throw Error('wall transition');
  alpha = a;
}
if (cam.near < 10) throw Error('depth precision');
for (let tile = 0; tile < 40; tile++) {
  reset();
  const dir = cam.position.clone().sub(ctl.target); dir.y = 0; dir.normalize();
  match.phase = 'moving'; match.origin = tile; match.diceResult = [6, 6]; match.at = 3360;
  for (let ms = 0; ms < 3360; ms += 32) {
    drawPieces(ms); track(.032);
    const delta = cam.position.clone().sub(ctl.target); delta.y = 0;
    if (delta.normalize().dot(dir) < .999) throw Error('heading flip');
  }
}
console.log('Stable lamps, wall fade, depth precision and 40 follow paths passed');
let count = 0;
scene.traverse(o => {
  if (o.geometry) {
    count++;
    o.geometry.computeBoundingSphere();
    if (!isFinite(o.geometry.boundingSphere.radius)) throw Error('invalid geometry');
  }
});
console.log('Geometries:', count, 'Landmarks:', sites.length);
`)(
  window,
  require(lib + '/examples/jsm/geometries/RoundedBoxGeometry.js').RoundedBoxGeometry,
  { ...T, TextureLoader: class { load() { return new T.Texture(); } } },
  mergeGeometries,
  OrbitControls,
  el,
  noop,
  ...Object.values(window)
);
