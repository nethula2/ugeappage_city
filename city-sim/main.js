import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LANDMARKS, LANDMARK_BY_MESH } from './environment/landmarks.js';
import { createCityMaterials, applyCityMaterialMode } from './environment/cityMaterials.js';
import { loadOptimizedCity, resetCityLoaderCache } from './environment/cityLoader.js';
import { configureOrbitControls, clampCameraRig } from './environment/cameraController.js';
import { RenderScheduler } from './environment/renderController.js';

const $ = s => document.getElementById(s);
const V = T.Vector3;
const pi = Math.PI;

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(48, 1, 0.25, 2400);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.prepend(r.domElement);

const canvas = r.domElement;
const ctl = new OrbitControls(cam, canvas);
configureOrbitControls(ctl);

r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;

const sun = new T.DirectionalLight(0xffefd3, 2.35);
const sky = new T.HemisphereLight(0xdff4ff, 0xffe0c4, 1.78);
scene.add(sun, sky);
sun.position.set(-200, 360, 180);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -260,
  right: 260,
  bottom: -260,
  top: 260,
  near: 1,
  far: 900
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.18;
sun.shadow.bias = -0.00015;

let seed = 128;
function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const layers = {};
const staticParts = new Map();
const mats = {};
const sites = [];

function layer(name) {
  const o = new T.Group();
  layers[name] = o;
  scene.add(o);
  return o;
}

const city = layer('City');
const board = layer('Board');
const labels = layer('Labels');

const material = c => (typeof c === 'object' ? c : (mats[c] ??= new T.MeshStandardMaterial({ color: c })));

function add(parent, geo, c, x, y, z, rot = 0) {
  const m = material(c);
  if (parent.parent === scene) {
    const key = parent.id + '-' + m.id;
    if (!staticParts.has(key)) staticParts.set(key, { parent, m, list: [] });
    staticParts.get(key).list.push(geo.rotateY(rot).translate(x, y, z));
  } else {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.y = rot;
    parent.add(o);
  }
}

function box(p, c, x, y, z, w, h, d, a = 0) {
  add(p, new T.BoxGeometry(w, h, d), c, x, y, z, a);
}
function cyl(p, c, x, y, z, rt, rb, h, n = 16) {
  add(p, new T.CylinderGeometry(rt, rb, h, n), c, x, y, z);
}

function texture(size, draw) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d'), size);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Twin-post waterfront display (centered in the open bay, scaled larger)
const signage = layer('Billboard');
const sign = new T.Group();
signage.add(sign);
sign.position.set(-18, 25, 130);
for (const x of [-52, 16]) {
  cyl(signage, '#16161a', x, 12.5, 130, 1.0, 1.3, 25);
  box(signage, '#C9A24B', x, 1.2, 130, 5, 2.4, 5);
}
box(sign, '#101014', 0, 0, 0, 106, 36, 1.6);
box(sign, '#C9A24B', 0, 0, 0, 105, 35, 1.8);
const poster = new T.TextureLoader().load('data:image/jpeg;base64,__UGE_POSTER__');
poster.colorSpace = T.SRGBColorSpace;
poster.anisotropy = 8;
const print = new T.MeshBasicMaterial({ map: poster, toneMapped: false, fog: false });
for (const side of [1, -1]) {
  const panel = new T.Mesh(new T.PlaneGeometry(104, 34), print);
  panel.rotation.y = side === 1 ? 0 : pi;
  panel.position.z = side * 0.96;
  sign.add(panel);
}
function tiltSign() {
  sign.rotation.x = -Math.min(1.52, Math.max(0, ((cam.position.y - 25) / 260) * 1.52));
}

// Clean white board base
box(board, '#e6e6e9', 0, -6, 0, 446, 8, 446);

// 40 Sri Lankan property & event tiles
const plots = [];
const palette = ['#7D5A50', '#4A6B8A', '#8C4A5E', '#B57B45', '#A63A3A', '#C9A24B', '#2E7D4F', '#5B6275'];
const sides = [
  'Launch Gate|Thanamalwila|City Fund|Siyambalanduwa|Income Tax|Polgahawela Railway Station|Buttala|Signal|Wellawaya|Mahiyanganaya',
  'Customs Hall|Monaragala|Ceylon Electricity Board|Polonnaruwa|Badulla|Kandy Railway Station|Ratnapura|City Fund|Dambulla|Anuradhapura',
  'Rest Plaza|Matara|Signal|Jaffna|Trincomalee|Maradana Railway Station|Kurunegala|Negombo|National Water Supply & Drainage Board|Nuwara Eliya',
  'Inspection|Galle|Kandy|City Fund|Sri Jayawardenepura Kotte|Colombo Fort Railway Station|Signal|Colombo|Luxury Tax|Colombo Port City'
];
const values = [
  2000, 500, 0, 500, 2000, 2000, 800, 0, 800, 1000,
  0, 1200, 1500, 1200, 1500, 2000, 1800, 0, 1800, 2000,
  0, 2500, 0, 2500, 3000, 2000, 3500, 3500, 1500, 4000,
  500, 5000, 5000, 0, 6000, 2000, 0, 8000, 1000, 10000
];
const special = {
  0: ['←', 'COLLECT Rs. 2,000'],
  2: ['◆', 'FUND CARD'],
  4: ['%', 'PAY Rs. 2,000'],
  7: ['?', 'EVENT CARD'],
  10: ['▥', 'VISITORS'],
  12: ['ϟ', 'Rs. 1,500'],
  17: ['◆', 'FUND CARD'],
  20: ['P', 'REST STOP'],
  22: ['?', 'EVENT CARD'],
  28: ['≈', 'Rs. 1,500'],
  30: ['↙', 'FEE Rs. 500'],
  33: ['◆', 'FUND CARD'],
  36: ['?', 'EVENT CARD'],
  38: ['%', 'PAY Rs. 1,000']
};
for (const n of [5, 15, 25, 35]) special[n] = ['⇆', 'Rs. 2,000'];

function printTile(i, name, color) {
  const el = document.createElement('canvas');
  const w = (el.width = i % 10 ? 320 : 480);
  const h = (el.height = 480);
  const c = el.getContext('2d');
  const event = special[i];
  const ink = '#111111';
  const accent = '#8B6B1F';
  c.fillStyle = event ? '#FAF8F5' : '#FFFFFF';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#D4D4D8';
  c.fillRect(2, 2, w - 4, 2);
  c.fillRect(2, h - 4, w - 4, 2);
  c.fillRect(2, 2, 2, h - 4);
  c.fillRect(w - 4, 2, 2, h - 4);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  function write(str, y, size, col = ink) {
    c.fillStyle = col;
    c.font = '700 ' + size + 'px Poppins, Arial, sans-serif';
    c.fillText(str, w / 2, y, w - 24);
  }
  if (!event) {
    c.fillStyle = color;
    c.fillRect(4, 4, w - 8, 30);
    c.fillStyle = '#D4D4D8';
    c.fillRect(4, 34, w - 8, 2);
    write('UGE · ' + String(i).padStart(2, '0'), 66, 24, '#555555');
  } else {
    write(event[0], i % 10 ? 100 : 122, i % 10 ? 132 : 164, [7, 22, 36].includes(i) ? '#B3261E' : '#111111');
  }
  const parts = name.toUpperCase().split(' ');
  parts.forEach((s, j) => write(s, (event ? 248 : 210) + (j - (parts.length - 1) / 2) * 50, i % 10 ? 40 : 48, ink));
  c.fillStyle = '#D4D4D8';
  c.fillRect(w * 0.22, 356, w * 0.56, 2);
  write(event ? event[1] : 'Rs. ' + values[i], 414, i % 10 ? 34 : 36, event ? '#111111' : accent);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map });
}

for (let k = 0; k < 4; k++) {
  const a = (k * pi) / 2;
  const s = Math.sin(a);
  const c = Math.cos(a);
  sides[k].split('|').forEach((name, j) => {
    const i = k * 10 + j;
    const u = j ? ((5 - j) * 330) / 9 : 193.5;
    const x = u * c - 193.5 * s;
    const z = u * s + 193.5 * c;
    const w = j ? 330 / 9 : 57;
    const color = palette[k * 2 + (j >= 6 ? 1 : 0)];
    box(board, '#203b48', x, -0.86, z, w, 2, 57, -a);
    const mesh = new T.Mesh(new T.PlaneGeometry(w - 1, 55.9).rotateX(-pi / 2), printTile(i, name, color));
    mesh.position.set(x, 0.19, z);
    mesh.rotation.y = -a;
    board.add(mesh);
    const plot = {
      name,
      x,
      z,
      y: 1,
      mesh,
      desc: 'Space ' + (i + 1) + ' / 40 · ' + (special[i]?.[1] || 'Property · Rs. ' + values[i])
    };
    mesh.userData.plot = plot;
    plots.push(plot);
  });
}

function showPlot(f) {
  cancelShot();
  if (!standalone) {
    window.parent.postMessage({ kind: 'plot', tile: plots.indexOf(f) }, location.origin);
    return;
  }
  active = null;
  $('info').hidden = false;
  $('title').textContent = f.name;
  $('desc').textContent = f.desc;
  ctl.target.set(f.x, 0, f.z);
  cam.position.set(f.x + f.x * 0.085, Math.max(96, 85 / cam.aspect), f.z + f.z * 0.085);
  ctl.update();
  scheduler.invalidate();
}

// Landmark floating labels
for (const lm of LANDMARKS) {
  const btn = document.createElement('button');
  btn.className = 'tag';
  btn.textContent = lm.name;
  document.body.append(btn);
  const f = {
    name: lm.name,
    x: lm.focusTarget[0],
    y: lm.focusTarget[1],
    z: lm.focusTarget[2],
    cameraDistance: lm.cameraDistance,
    desc: lm.desc,
    btn
  };
  sites.push(f);
  btn.onclick = () => inspect(f);
}

for (const { parent, m, list } of staticParts.values()) {
  const mesh = new T.Mesh(mergeGeometries(list), m);
  mesh.castShadow = parent === city;
  mesh.receiveShadow = true;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  parent.add(mesh);
  list.forEach(g => g.dispose());
}
staticParts.clear();

// Freestanding walnut tabletop
const table = layer('Walnut table');
const paper = layer('Notes and cards');
const wood = new T.TextureLoader().load('data:image/jpeg;base64,__WALNUT__');
wood.colorSpace = T.SRGBColorSpace;
wood.anisotropy = 8;
const garden = new T.TextureLoader().load('data:image/jpeg;base64,__GARDEN__');
garden.colorSpace = T.SRGBColorSpace;

const polish = new T.MeshStandardMaterial({ map: wood, roughness: 0.43, metalness: 0.035, fog: false });
const brass = new T.MeshStandardMaterial({ color: 0xe5b35e, roughness: 0.3, metalness: 0.45, fog: false });

function furniture(parent, geo, mat, x, y, z) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const timber = furniture(table, new T.CircleGeometry(400, 192).rotateX(-pi / 2), polish, 0, -10.02, 0);
timber.receiveShadow = true;
furniture(table, new T.CylinderGeometry(400, 396, 24, 192), material('#71351f'), 0, -22.1, 0);
for (const [radius, tube, height, mat] of [
  [380, 1.1, -10, brass],
  [384, 0.48, -10, brass],
  [399, 2, -11.8, material('#874421')],
  [398, 1.1, -21, brass]
]) {
  furniture(table, new T.TorusGeometry(radius, tube, 10, 192).rotateX(-pi / 2), mat, 0, height, 0);
}

function stationery(x, z, angle, label, ink, card = false, thick = 0.6) {
  const pack = new T.Group();
  paper.add(pack);
  pack.position.set(x, -9.94, z);
  pack.rotation.y = angle;
  const w = card ? 38 : 63;
  const d = card ? 53 : 29;
  const face = texture(512, (c, s) => {
    c.fillStyle = ink;
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#C9A24B';
    for (const k of [12, 22]) {
      c.fillRect(k, k, 512 - k * 2, 3);
      c.fillRect(k, 509 - k, 512 - k * 2, 3);
      c.fillRect(k, k, 3, 512 - k * 2);
      c.fillRect(509 - k, k, 3, 512 - k * 2);
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = card ? 'bold 37px Georgia' : 'bold 44px Georgia';
    c.fillText('UGE', 256, 79);
    c.font = card ? 'bold 54px Georgia' : 'bold 168px Georgia';
    c.fillText(card ? label : 'Rs. ' + label, 256, 248, 426);
    c.font = card ? 'bold 23px Arial' : 'bold 30px Arial';
    c.fillText(card ? 'APPAGE CITY' : 'RESERVE NOTE', 256, 427);
    if (!card) {
      for (const bx of [62, 450]) for (let i = 0; i < 11; i++) c.fillRect(bx - 10, 122 + 24 * i, 20, 10);
    }
  });
  furniture(
    pack,
    new T.PlaneGeometry(w + 2, d + 2).rotateX(-pi / 2),
    new T.MeshBasicMaterial({ color: 0x000000, opacity: 0.5, transparent: true, depthWrite: false }),
    thick * 0.48,
    0.06,
    -thick * 0.35
  );
  const stock = furniture(pack, new T.BoxGeometry(w, thick, d), material('#141416'), 0, thick / 2 + 0.12, 0);
  stock.castShadow = true;
  furniture(pack, new T.PlaneGeometry(w, d).rotateX(-pi / 2), new T.MeshStandardMaterial({ map: face, roughness: 0.75, fog: false }), 0, thick + 0.15, 0);
}

const chipsGroup = new T.Group();
scene.add(chipsGroup);
for (const [x, z, a] of [
  [-277, 69, 1.28],
  [279, -74, -1.35],
  [-88, -278, 2.94],
  [79, 278, 0.2]
]) {
  for (let j = 0; j < 3; j++) {
    const b = a + 0.13 * j;
    stationery(x - 14 * j * Math.sin(a), z + 14 * j * Math.cos(a), b, ['20', '50', '100'][j], ['#132a1e', '#17171a', '#1a241b'][j], false, 0.75 + j * 0.55);
  }
  const stack = new T.Group();
  chipsGroup.add(stack);
  stack.position.set(x + 32 * Math.cos(a), -9.9, z + 32 * Math.sin(a));
  for (let c = 0; c < 5; c++) {
    const chip = new T.Mesh(new T.CylinderGeometry(5.5, 5.5, 1.2, 24), material(c % 2 ? '#C9A24B' : '#151518'));
    chip.position.y = c * 1.25 + 0.6;
    chip.castShadow = true;
    stack.add(chip);
  }
}

stationery(-111, 276, -0.22, 'SIGNAL', '#133f56', true, 6);
stationery(111, -277, 3.28, 'FUND', '#8d3834', true, 6);
stationery(-279, -92, 1.7, 'TITLE', '#285949', true, 4);
stationery(277, 100, -1.72, 'TITLE', '#285949', true, 4);

// Indoor library room
const room = layer('Game room');
const roomWalls = [];
const lamps = [];
const ivory = material('#f3e2bc');
const oak = material('#59301e');
const walnut = material('#321f1b');
const plaster = material('#41615c');
const linen = new T.MeshBasicMaterial({ color: 0xffe1a0 });
const glass = new T.MeshBasicMaterial({ map: garden, color: 0xfff7db, fog: false });
const cube = new T.BoxGeometry();

function beam(g, m, x, y, z, w, h, d) {
  const b = furniture(g, cube, m, x, y, z);
  b.scale.set(w, h, d);
  return b;
}
function group(parent, x, y, z, angle = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  g.rotation.y = angle;
  return g;
}

const parquet = wood.clone();
parquet.repeat.set(1, 0.092);
parquet.offset.y = 0.014;
parquet.needsUpdate = true;
const boards = ['#be9c82', '#d9b490', '#aa8768', '#cda480'].map(color => new T.MeshStandardMaterial({ map: parquet, color }));
const floor = group(room, 0, 0, 0);
beam(floor, walnut, 0, -263, 0, 3700, 12, 3700);
for (let j = -9; j <= 9; j++) {
  for (let i = -9; i <= 9; i++) {
    const vertical = (j + i) & 1;
    for (const offset of [-47.5, 47.5]) {
      const b = beam(floor, boards[Math.floor(rand() * 4)], j * 190 + (vertical ? offset : 0), -254, i * 190 + (vertical ? 0 : offset), 189, 6, 94);
      if (vertical) b.rotation.y = pi / 2;
    }
  }
}

for (const [i, d] of [1010, 987, 973, 948, 925, 901, 892].entries()) {
  beam(floor, material(['#66302a', '#cb974f', '#263e43', '#8b4631', '#cfaa76', '#203a41', '#26484d'][i]), 0, -249 + i * 0.48, 0, d, 1, d * 0.94);
}
for (const side of [-1, 1]) {
  for (let i = -11; i <= 11; i++) {
    beam(floor, brass, side * 478, -245, i * 38, 13, 1, 13).rotation.y = pi / 4;
    beam(floor, brass, i * 39, -245, side * 449, 13, 1, 13).rotation.y = pi / 4;
  }
}
for (const [y, rt, rb, h, m] of [
  [-135, 83, 69, 202, oak],
  [-226, 90, 143, 37, walnut],
  [-202, 87, 87, 11, brass],
  [-48, 155, 90, 30, walnut]
]) {
  furniture(floor, new T.CylinderGeometry(rt, rb, h, 48), m, 0, y, 0);
}

const bookColors = ['#854036', '#324b5c', '#a26c34', '#40685b', '#d0a879', '#68333b'].map(material);
function shelf(g, x) {
  beam(g, walnut, x, 51, -597, 206, 530, 62);
  for (const s of [-1, 1]) beam(g, oak, x + s * 103, 51, -565, 11, 538, 66);
  for (let j = 0; j < 7; j++) {
    const y = -156 + j * 79;
    beam(g, oak, x, y, -565, 209, 9, 75);
    if (j === 6) break;
    for (let k = 0; k < 16; k++) {
      const h = 39 + rand() * 27;
      const u = x - 89 + k * 11.8;
      beam(g, bookColors[Math.floor(rand() * 6)], u, y + 5 + h / 2, -551, 11, h, 41);
      beam(g, brass, u, y + h - 5, -530, 9, 2, 1);
    }
  }
  beam(g, brass, x, 327, -563, 222, 4, 79);
}

function floorLamp(g, x) {
  const z = -468;
  furniture(g, new T.CylinderGeometry(44, 52, 10, 32), walnut, x, -241, z);
  furniture(g, new T.CylinderGeometry(5, 6, 309, 16), brass, x, -87, z);
  furniture(g, new T.CylinderGeometry(37, 61, 83, 40), linen, x, 97, z);
  for (const [y, radius] of [[56, 61], [138, 37]]) {
    furniture(g, new T.CylinderGeometry(radius, radius, 4, 40), brass, x, y, z);
  }
  const glow = new T.PointLight(0xffb569, 9000, 495, 1.65);
  glow.position.set(x, 79, z + 35);
  g.add(glow);
  lamps.push(glow);
}

function chair(g, x, z, angle) {
  const seat = group(g, x, 0, z, angle);
  const leather = material('#813f25');
  for (const s of [-1, 1]) for (const t of [-1, 1]) beam(seat, oak, 72 * s, -186, 68 * t, 11, 119, 11);
  furniture(seat, new RoundedBoxGeometry(184, 41, 165, 3, 14), leather, 0, -122, 0);
  const back = furniture(seat, new RoundedBoxGeometry(184, 155, 38, 3, 14), leather, 0, -34, -71);
  back.rotation.x = -0.11;
  for (const s of [-1, 1]) furniture(seat, new RoundedBoxGeometry(28, 79, 165, 3, 11), leather, 80 * s, -87, 0);
}

for (let i = 0; i < 4; i++) {
  const wall = group(room, 0, 0, 0, (i * pi) / 2);
  roomWalls.push(wall);
  beam(wall, plaster, 0, 224, -670, 1480, 960, 18);
  beam(wall, oak, 0, -203, -640, 1480, 116, 41);
  beam(wall, walnut, 0, 680, -640, 1480, 39, 41);
  if (i % 2 === 0) {
    shelf(wall, 188);
    shelf(wall, 427);
    floorLamp(wall, 55);
    floorLamp(wall, 560);
    for (const [n, x] of [[-465, -465], [-210, -210], [-210, 48]].entries()) {
      const u = [-465, -210, -14][n];
      beam(wall, oak, u, 83, -650, 193, 275, 19);
      beam(wall, ivory, u, 83, -638, 155, 241, 4);
      furniture(wall, new T.CylinderGeometry(42, 42, 4, 32).rotateX(pi / 2), material('#cb864c'), u, 83, -635);
      beam(wall, oak, u, 30, -635, 111, 83, 4);
    }
    chair(wall, -165, -455, 0.3);
    chair(wall, 165, -455, -0.3);
  } else {
    for (const x of [-258, 258]) {
      furniture(wall, new T.PlaneGeometry(317, 456), glass, x, 131, -656);
      for (const s of [-1, 1]) beam(wall, oak, x + s * 165, 131, -647, 25, 483, 27);
      for (const y of [-103, 131, 365]) beam(wall, oak, x, y, -645, 358, 25, 27);
      beam(wall, oak, x, 131, -647, 11, 456, 17);
      for (const s of [-1, 1]) {
        beam(wall, material('#933f3b'), x + s * 138, 131, -617, 69, 497, 28);
        beam(wall, brass, x + s * 116, 131, -601, 6, 497, 6);
      }
      beam(wall, brass, x, 386, -617, 386, 8, 8);
    }
  }
}

room.updateMatrixWorld(true);
for (const l of lamps) room.attach(l);
for (const w of roomWalls) {
  w.traverse(obj => {
    if (!obj.isMesh) return;
    obj.material = obj.material.clone();
    obj.material.transparent = true;
    if (obj.material.map === garden) obj.userData.windowPane = true;
  });
}

r.shadowMap.autoUpdate = false;
r.shadowMap.needsUpdate = true;

let priorLightX = 1e9;
let priorLightY = 1e9;
let priorLightZ = 1e9;
let priorLightNight = null;

function roomLighting() {
  const p = cam.position;
  if (priorLightX === p.x && priorLightY === p.y && priorLightZ === p.z && priorLightNight === night) return;
  priorLightX = p.x;
  priorLightY = p.y;
  priorLightZ = p.z;
  priorLightNight = night;

  const near = [-p.z, -p.x, p.z, p.x];
  roomWalls.forEach((g, i) => {
    const opacity = 1 - T.MathUtils.smoothstep(near[i], 340, 485);
    g.visible = opacity > 0;
    if (g.userData.opacity !== opacity || g.userData.night !== night) {
      g.userData.opacity = opacity;
      g.userData.night = night;
      g.traverse(o => {
        if (!o.isMesh) return;
        o.material.opacity = opacity;
        if (o.userData.windowPane) o.material.color.set(night ? 0x33446a : 0xfff7db);
        if (o.geometry && o.material.isMeshBasicMaterial && !o.material.map) o.material.color.set(night ? 0xffb45e : 0xffe6b5);
      });
    }
  });

  const clip = Math.max(0.25, Math.min(34, p.y * 0.055));
  if (Math.abs(cam.near - clip) > 0.002) {
    cam.near = clip;
    cam.updateProjectionMatrix();
  }
  glass.color.set(night ? 0x33446a : 0xfff7db);
  linen.color.set(night ? 0xffb45e : 0xffe6b5);
  for (const l of lamps) l.intensity = night ? 21000 : 9500;
}

const cityMats = createCityMaterials();
const cityGlow = new T.PointLight(0xffbe6b, 0, 280, 1.35);
cityGlow.position.set(0, 58, 0);
scene.add(cityGlow);
let cityRoot = null;
const scheduler = new RenderScheduler();

let active = null;
let night = false;
let mapOnly = false;
let drag = null;
let last = 0;
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (innerWidth > 980) $('layers').open = true;

function lighting() {
  $('night').classList.toggle('on', night);
  $('night').textContent = night ? 'Day' : 'Night';
  if (!mapOnly) {
    scene.background = garden;
    scene.backgroundIntensity = night ? 0.03 : 1.04;
    scene.fog = new T.FogExp2(night ? 0x000000 : 0xffefd5, night ? 0.00075 : 0.00031);
  }
  sun.color.set(night ? '#c8dcff' : '#ffe2b6');
  sky.intensity = night ? 0.82 : 1.78;
  sun.intensity = night ? 0.26 : 2.25;
  sky.color.set(night ? '#809eff' : '#dff4ff');
  cityGlow.intensity = night ? 6800 : 0;
  applyCityMaterialMode(cityRoot, night, cityMats);
  scheduler.invalidate();
}

$('night').onclick = () => {
  night = !night;
  lighting();
};
lighting();

for (const [name, obj] of Object.entries(layers)) {
  const row = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = name !== 'Labels';
  row.append(name, cb);
  $('checks').append(row);
  cb.onchange = () => {
    obj.visible = cb.checked;
    r.shadowMap.needsUpdate = true;
    scheduler.invalidate();
  };
}

let resized = true;
function resize() {
  resized = true;
  cam.aspect = innerWidth / innerHeight;
  cam.far = Math.max(5200, 3400 / cam.aspect);
  cam.updateProjectionMatrix();
  r.setPixelRatio(Math.min(devicePixelRatio, match?.low ? 1 : 1.25));
  r.setSize(innerWidth, innerHeight);
  scheduler.invalidate();
}
onresize = resize;

function reset(top = false) {
  cancelShot();
  active = null;
  $('info').hidden = true;
  mapOnly = top;
  table.visible = !top;
  paper.visible = !top;
  room.visible = !top;
  chipsGroup.visible = !top;
  $('top').classList.toggle('on', top);
  $('orbit').classList.toggle('on', !top);
  if (top) {
    scene.background = new T.Color(0x000000);
    scene.fog = null;
  } else {
    lighting();
  }
  const k = Math.max(1, 1 / cam.aspect);
  ctl.maxDistance = 1250 * k;
  ctl.target.set(0, 0, top ? 0 : 36);
  cam.position.set(...(top ? [0, Math.max(525 * k, (505 * innerHeight) / Math.max(220, innerHeight - 80)), 0.01] : [125 * k, 357 * k, 611 * k]));
  ctl.update();
  scheduler.invalidate();
}

function inspect(f) {
  cancelShot();
  active = f;
  $('title').textContent = f.name;
  $('desc').textContent = f.desc;
  $('info').hidden = false;
  const dist = f.cameraDistance || 125;
  ctl.target.set(f.x, (f.y || 20) * 0.5, f.z);
  cam.position.set(f.x + dist * 0.52, (f.y || 20) + dist * 0.45, f.z + dist * 0.72);
  ctl.update();
  scheduler.invalidate();
}

$('orbit').onclick = () => reset();
$('reset').onclick = () => reset();
$('top').onclick = () => reset(true);
$('close').onclick = () => {
  $('info').hidden = true;
  active = null;
};
onkeydown = e => {
  if (e.key.toLowerCase() === 'r' || e.key === 'Escape') reset();
};

ctl.addEventListener('change', () => scheduler.invalidate());

canvas.addEventListener('pointerdown', e => {
  drag = [e.clientX, e.clientY, e.clientX, e.clientY];
});
const ray = new T.Raycaster();
canvas.addEventListener('pointercancel', () => (drag = null));
canvas.addEventListener('pointerup', e => {
  if (drag && Math.hypot(e.clientX - drag[2], e.clientY - drag[3]) < 5) {
    ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam);
    const hit = ray.intersectObjects([board, city].filter(g => g.visible), true)[0];
    if (hit?.object.userData.plot) {
      showPlot(hit.object.userData.plot);
      drag = null;
      return;
    }
    if (hit) {
      const lm = LANDMARK_BY_MESH.get(hit.object.name);
      if (lm) {
        inspect({
          name: lm.name,
          x: lm.focusTarget[0],
          y: lm.focusTarget[1],
          z: lm.focusTarget[2],
          cameraDistance: lm.cameraDistance,
          desc: lm.desc
        });
      }
    }
  }
  drag = null;
});

// Load optimized Sri Lankan city GLB once
async function initCity() {
  const statusEl = $('city-status');
  const msgEl = $('city-msg');
  const retryEl = $('city-retry');
  if (statusEl) statusEl.hidden = false;
  if (retryEl) retryEl.hidden = true;
  if (msgEl) msgEl.textContent = 'Loading Sri Lankan city…';

  try {
    const res = await loadOptimizedCity({
      material: night ? cityMats.nightMat : cityMats.dayMat,
      onProgress: p => {
        if (msgEl) msgEl.textContent = `Loading city ${Math.round(p * 100)}%`;
      }
    });
    cityRoot = res.cityRoot;
    city.add(cityRoot);
    r.shadowMap.needsUpdate = true;
    scheduler.invalidate();
    if (statusEl) statusEl.hidden = true;
  } catch (err) {
    console.error('City GLB load failed:', err);
    if (msgEl) msgEl.textContent = 'City model failed to load.';
    if (retryEl) {
      retryEl.hidden = false;
      retryEl.onclick = () => {
        resetCityLoaderCache();
        initCity();
      };
    }
  }
}

// Multiplayer gameplay objects (independent of GLB city)
const standalone = window.parent === window;
const pieces = new T.Group();
scene.add(pieces);
const slot = (i, x, z, y) => {
  const a = (Math.floor(i / 10) * pi) / 2;
  return new V(plots[i].x + x * Math.cos(a) - z * Math.sin(a), y, plots[i].z + x * Math.sin(a) + z * Math.cos(a));
};
const markers = [];
const estates = [];
const halo = new T.Mesh(new T.RingGeometry(8.7, 9.6, 48), new T.MeshBasicMaterial({ color: 0xffda55, side: T.DoubleSide }));
halo.rotation.x = -pi / 2;
pieces.add(halo);
const selectMat = new T.MeshBasicMaterial({ color: 0xffca41, transparent: true, opacity: 0.32 });
const focusTile = new T.Mesh(new T.PlaneGeometry(1, 1), selectMat);
pieces.add(focusTile);
let match;

function pawn(color) {
  const root = new T.Group();
  pieces.add(root);
  root.scale.set(1.4, 1.7, 1.4);
  const enamel = new T.MeshStandardMaterial({ color, metalness: 0.18, roughness: 0.2, emissive: color, emissiveIntensity: 0.25 });
  cyl(root, '#102038', 0, 1, 0, 5.6, 6, 2, 24);
  cyl(root, enamel, 0, 3, 0, 5, 5.6, 2, 24);
  cyl(root, enamel, 0, 8, 0, 2.4, 4.3, 9, 24);
  cyl(root, '#fae9ab', 0, 11, 0, 3.7, 3.7, 1, 24);
  add(root, new T.SphereGeometry(4.3, 24, 16), enamel, 0, 15, 0);
  return root;
}

function estate(i, level, owner, demo) {
  const root = new T.Group();
  pieces.add(root);
  root.position.copy(slot(i, 0, -21, 0.26));
  root.rotation.y = (-Math.floor(i / 10) * pi) / 2;
  box(root, owner || '#C9A24B', 0, 0.52, 0, 32, 1, 10);
  if (demo) for (let n = -14; n <= 14; n += 4) box(root, '#222226', n, 1.09, 4, 0.95, 0.15, 1.6);
  if (level >= 5) {
    const hotels = level - 4;
    const vis = Math.min(4, hotels);
    const span = vis > 1 ? 22 / (vis - 1) : 0;
    const w = vis === 1 ? 19 : vis === 2 ? 12 : vis === 3 ? 8.5 : 6.4;
    for (let hIdx = 0; hIdx < vis; hIdx++) {
      const x = vis === 1 ? 0 : -11 + hIdx * span;
      const h = 18 + Math.min(10, Math.floor((hotels - 1) / 4) * 4);
      box(root, '#1c1c20', x, h / 2 + 0.5, 0, w, h, 8);
      box(root, '#C9A24B', x, h + 1.3, 0, w + 1.5, 1.2, 9.5);
      box(root, '#2c2824', x, h + 2.6, 0, w * 0.65, 1.8, 6);
      for (const y of [5, 10, 15]) box(root, '#e8c574', x, y, 0, w * 0.45, 2.4, 8.2);
    }
  } else {
    const count = Math.min(4, Math.max(0, level));
    const span = count > 1 ? 22 / (count - 1) : 0;
    for (let n = 0; n < count; n++) {
      const x = count === 1 ? 0 : -11 + n * span;
      const w = count >= 3 ? 6.2 : 9.2;
      box(root, '#8c877e', x, 4.6, 0, w, 7.4, 7.6);
      add(root, new T.ConeGeometry(w * 0.78, 5.2, 4), '#5e5a53', x, 10.8, 0, pi / 4);
      box(root, '#1c1c20', x, 3.3, 0, 2.1, 4.4, 7.8);
    }
  }
  return root;
}

const whiteTint = new T.Color(0xffffff);
const ownerTint = new T.Color();
function refresh() {
  if (!match) return;
  for (let i = 0; i < match.players.length; i++) if (!markers[i]) markers.push(pawn(match.players[i].color));
  const lands = new Map(match.properties.map(p => [p.tileId, p]));
  const owners = new Map(match.players.map(p => [p.id, p]));
  for (let i = 0; i < 40; i++) {
    const land = lands.get(i);
    const owner = land && owners.get(land.ownerId);
    const tileMat = plots[i]?.mesh?.material;
    if (tileMat?.color) {
      if (owner) {
        ownerTint.set(land.mortgaged ? '#9ca3af' : owner.color).lerp(whiteTint, land.mortgaged ? 0.5 : 0.65);
        tileMat.color.copy(ownerTint);
      } else {
        tileMat.color.setHex(0xffffff);
      }
    }
    const level = owner ? land.buildingLevel : null;
    const color = owner ? (land.mortgaged ? '#868b90' : owner.color) : null;
    const old = estates[i];
    if (old) {
      if (old.level === level && old.color === color) continue;
      pieces.remove(old.root);
      old.root.traverse(o => o.geometry?.dispose());
      estates[i] = null;
    }
    if (level !== null) estates[i] = { root: estate(i, level, color, false), level, color };
  }
  scheduler.invalidate();
}

// Independent dice rendering pass
const tray = new T.Scene();
const eye = new T.OrthographicCamera(-3, 3, 1.6, -1.6, 0.1, 50);
eye.position.z = 12;
tray.add(new T.AmbientLight(0xffffff, 1.9));
const keyLight = new T.DirectionalLight(0xffedda, 2.3);
keyLight.position.set(-4, 7, 9);
tray.add(keyLight);
const faces = [[0, 0, 0], [0, pi / 2, 0], [pi / 2, 0, 0], [-pi / 2, 0, 0], [0, -pi / 2, 0], [0, pi, 0]];
const dots = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const dice = [0, 1].map(j => {
  const obj = new T.Group();
  tray.add(obj);
  add(obj, new RoundedBoxGeometry(1.72, 1.72, 1.72, 3, 0.16), j ? '#141416' : '#F2EDE2', 0, 0, 0);
  faces.forEach((rot, i) => {
    const face = new T.Group();
    face.rotation.set(...rot);
    obj.add(face);
    for (const n of dots[i]) add(face, new T.CircleGeometry(0.125, 18), '#C9A24B', (n % 3 - 1) * 0.46, (Math.floor(n / 3) - 1) * 0.46, 0.864);
  });
  return obj;
});

// Follow camera
let tracking = true;
let shot = null;
function cancelShot() {
  if (shot) {
    shot = null;
    ctl.enabled = true;
  }
}
$('follow').onclick = () => {
  tracking = !tracking;
  $('follow').classList.toggle('on', tracking);
  $('follow').textContent = tracking ? 'Follow on' : 'Follow off';
  if (!tracking) cancelShot();
};

function track(dt) {
  if (!match || !tracking || match.still) {
    cancelShot();
    return;
  }
  const moving = match.phase === 'moving';
  const rolling = match.phase === 'rolling';
  const i = match.players.findIndex(p => p.id === match.currentPlayerId);
  if ((moving || rolling) && i >= 0) {
    if (!shot) shot = { eye: cam.position.clone(), aim: ctl.target.clone(), dir: new V(), hold: 0 };
    shot.i = i;
    shot.hold = 0.85;
    ctl.enabled = false;
  } else if (shot) {
    shot.hold -= dt;
  }
  if (!shot) return;
  if (shot.hold > 0) {
    const pos = markers[shot.i].position;
    const aim = followAim.set(pos.x, 14, pos.z);
    if (!shot.dir.lengthSq()) {
      shot.dir.copy(shot.eye).sub(shot.aim);
      shot.dir.y = 0;
      if (shot.dir.lengthSq() < 0.001) shot.dir.set(0, 0, 1);
      shot.dir.normalize();
    }
    const range = Math.max(1, 0.85 / cam.aspect);
    const eyePos = followEye.copy(aim).addScaledVector(shot.dir, 69 * range);
    eyePos.y += 155 * range;
    const blend = 1 - Math.exp(-dt * (rolling ? 3.5 : 9));
    ctl.target.lerp(aim, blend);
    cam.position.lerp(eyePos, blend);
  } else {
    const blend = 1 - Math.exp(-dt * 4.3);
    ctl.target.lerp(shot.aim, blend);
    cam.position.lerp(shot.eye, blend);
    if (shot.hold < -1.35) {
      cam.position.copy(shot.eye);
      ctl.target.copy(shot.aim);
      cancelShot();
    }
  }
  ctl.update();
  scheduler.invalidate();
}

const pawnPaths = [];
const followAim = new V();
const followEye = new V();
function drawPieces(now) {
  if (!match) return;
  const { players, phase, currentPlayerId, at, diceResult, origin, still, selected } = match;
  const moving = phase === 'moving';
  markers.forEach((o, k) => {
    const p = players[k];
    o.visible = !!p && !p.out;
    if (!o.visible) return;
    const lead = p.id === currentPlayerId;
    let f = p.position;
    if (lead && moving && diceResult) {
      const steps = diceResult[0] + diceResult[1];
      f = origin + T.MathUtils.clamp(steps - (at - now) / 280, 0, steps);
      if (still) f = Math.floor(f);
    }
    const i = Math.floor(f) % 40;
    const u = f % 1;
    const ox = k < 4 ? (k % 2 ? 8.8 : -8.8) : k % 2 ? 4.4 : -4.4;
    const oz = k < 2 ? -6 : k < 4 ? 12 : k < 6 ? 2 : 17;
    const path = (pawnPaths[k] ??= Array.from({ length: 40 }, (_, n) => slot(n, ox, oz, 0.5)));
    o.position.copy(path[i]).lerp(path[(i + 1) % 40], u * u * (3 - 2 * u));
    o.position.y += Math.sin(u * pi) * 10;
    if (lead) {
      halo.position.copy(o.position);
      halo.position.y = 0.61;
    }
  });
  focusTile.visible = selected >= 0 && selected < 40;
  if (focusTile.visible) {
    focusTile.position.copy(slot(selected, 0, 0, 0.23));
    focusTile.rotation.set(-pi / 2, (-Math.floor(selected / 10) * pi) / 2, 0, 'YXZ');
    focusTile.scale.set(selected % 10 ? 35 : 55, 55, 1);
  }
  if (!diceResult) return;
  const f = phase === 'rolling' && !still ? T.MathUtils.clamp(1 - (at - now) / 1600, 0, 1) : 1;
  dice.forEach((o, j) => {
    const rot = faces[diceResult[j] - 1];
    const spin = (1 - f) ** 2;
    o.rotation.set(-rot[0] + spin * pi * 6, -rot[1] + spin * pi * (j ? 8 : -8), spin * pi * 4);
    o.position.set((j ? 1 : -1) * (1.06 + 0.43 * spin), Math.abs(Math.sin(f * pi * 4)) * (1 - f) * 0.49, 0);
  });
}

function drawDice() {
  if (!match?.diceResult) return;
  const w =
    match.phase === 'rolling'
      ? Math.min(innerWidth * 0.86, innerHeight * 1.2, 440)
      : Math.min(innerWidth * 0.65, innerHeight * 0.62, 260);
  const h = (w * 3.2) / 6;
  r.autoClear = false;
  r.clearDepth();
  r.setViewport((innerWidth - w) / 2, match.phase === 'rolling' ? (innerHeight - h) / 2 : shot ? innerHeight - h - 3 : 138, w, h);
  r.render(tray, eye);
  r.setViewport(0, 0, innerWidth, innerHeight);
  r.autoClear = true;
}

function receive(x) {
  if (match && x.revision < match.revision) return;
  match = x;
  refresh();
  if (x.low !== undefined && r.shadowMap.enabled === x.low) {
    r.shadowMap.enabled = !x.low;
    r.shadowMap.needsUpdate = true;
    resize();
  }
  scheduler.invalidate();
}

window.addEventListener('message', e => {
  if (!standalone && e.source === window.parent && e.origin === location.origin && e.data?.kind === 'match') {
    if (!match && !night) {
      night = true;
      lighting();
    }
    receive(e.data);
  }
});

$('demo').hidden = !standalone;
if (standalone) {
  const players = ['#A63A3A', '#4A6B8A', '#5A7247', '#B5893A'].map((color, i) => ({ id: i, color, position: 0 }));
  receive({ players, currentPlayerId: 0, properties: [], phase: 'waiting', selected: -1, offset: 0, still: reduced, revision: 0 });
  $('demo').onclick = () => {
    if (match.phase !== 'waiting') return;
    const p = players[match.currentPlayerId];
    const rolls = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    Object.assign(match, { phase: 'rolling', origin: p.position, diceResult: rolls, at: Date.now() + 1600 });
    $('demo').disabled = true;
    scheduler.invalidate();
    setTimeout(() => {
      const n = rolls[0] + rolls[1];
      match.phase = 'moving';
      match.at = Date.now() + n * 280;
      scheduler.invalidate();
      setTimeout(() => {
        p.position = (p.position + n) % 40;
        match.phase = 'waiting';
        match.currentPlayerId = (p.id + 1) % 4;
        $('demo').disabled = false;
        scheduler.invalidate();
      }, n * 280);
    }, 1600);
  };
}

resize();
const siteProjection = new V();
const priorMat = new Float32Array(32);
let priorFlags = '';
let priorMatch = null;

function renderBoard() {
  cam.updateMatrixWorld();
  const mw = cam.matrixWorld.elements;
  const pm = cam.projectionMatrix.elements;
  let camChanged = false;
  for (let i = 0; i < 16; i++) {
    if (priorMat[i] !== mw[i] || priorMat[i + 16] !== pm[i]) {
      camChanged = true;
      priorMat[i] = mw[i];
      priorMat[i + 16] = pm[i];
    }
  }
  const flags = `${night}|${poster.version}|${wood.version}|${garden.version}|${match?.phase}|${match?.selected}|${match?.currentPlayerId}|${!!shot}|${city.visible}|${board.visible}|${labels.visible}|${signage.visible}|${table.visible}|${paper.visible}|${room.visible}`;
  const animating = match?.phase === 'moving' || match?.phase === 'rolling';
  const full =
    resized ||
    camChanged ||
    priorFlags !== flags ||
    priorMatch !== match ||
    r.shadowMap.needsUpdate ||
    animating ||
    scheduler.consume();
  priorFlags = flags;
  priorMatch = match;
  resized = false;
  if (!full) return;

  r.render(scene, cam);
  drawDice();
}

canvas.addEventListener('webglcontextrestored', () => {
  resized = true;
  scheduler.invalidate();
});

document.addEventListener('visibilitychange', () => {
  scheduler.hidden = document.hidden;
  if (!document.hidden) scheduler.invalidate();
});

function frame(ms) {
  const dt = Math.min(0.06, (ms - last) / 1000);
  last = ms;

  if (!shot) {
    ctl.update();
    clampCameraRig(cam, ctl);
  }
  drawPieces(Date.now() + (match?.offset || 0));
  track(dt);
  roomLighting();
  tiltSign();
  renderBoard();

  for (const f of sites) {
    if (!labels.visible) {
      if (!f.btn.hidden) f.btn.hidden = true;
      continue;
    }
    const p = siteProjection.set(f.x, f.y + 3, f.z).project(cam);
    f.btn.hidden = !labels.visible || Math.abs(p.z) > 1 || Math.abs(p.x) > 0.94 || Math.abs(p.y) > 0.92 || (innerWidth < 680 && f.y < 30);
    f.btn.style.left = (p.x + 1) * 50 + '%';
    f.btn.style.top = (1 - p.y) * 50 + '%';
  }
  requestAnimationFrame(frame);
}

labels.visible = false;
reset(false);
initCity();
requestAnimationFrame(frame);
