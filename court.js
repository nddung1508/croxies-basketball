// 3D model of the Croxies court. Positions are metres solved from the drone video,
// using the painted FIBA lines as the ruler: x runs across the court (0-15), y along it (0-LEN).
import * as THREE from './vendor/three-0.188.min.js';
import { OrbitControls } from './vendor/three-0.188.min.js';
import { createGame } from './game.js';
import { createFigures } from './players.js';

const LEN = 29.5;
const PLAZA = { x0: -24, y0: -22, w: 56, h: 64 };
const BEDS = [
  [18, -9.6, 22.3, 0.2], [18.3, 3.2, 21.8, 8.4], [18.4, 11.4, 22, 21.2],
  [-5.6, 3.8, -1.4, 8.3], [-5.3, -6.2, -1.4, 0.5], [-20, -9.6, -15.6, 0.3], [-19.3, 3.4, -15.6, 8.7],
];
const TREES = [
  [20.2, -4.6, 5], [20.1, 5.6, 5.4], [20.3, 16.3, 6.4], [-3.5, 5.9, 4.8], [-3.4, -4, 7.4],
  [-17.8, -5, 4.8], [-17.5, 6, 4.8], [3, 36.5, 4.8], [15, 36.5, 5],
];

const canvas = document.querySelector('#court');
const stage = canvas.parentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = Math.min(screen.width, screen.height) < 700;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rnd() * (b - a);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const HAZE = 0x5b6474;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HAZE, 75, 260);

function paint(w, h, draw, repeat, color = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Tileable cloud noise as an alpha mask in one colour.
function noise(size, cells, [r, g, b], low, high) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const octaves = [1, 2, 4, 8].map((k) => {
    const n = cells * k;
    return { n, k, grid: Float32Array.from({ length: n * n }, rnd) };
  });
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const { n, k, grid } of octaves) {
        const fx = (x / size) * n, fy = (y / size) * n, ix = fx | 0, iy = fy | 0;
        const u = smooth(fx - ix), w = smooth(fy - iy), jx = (ix + 1) % n, jy = (iy + 1) % n;
        v += ((grid[iy * n + ix] * (1 - u) + grid[iy * n + jx] * u) * (1 - w) + (grid[jy * n + ix] * (1 - u) + grid[jy * n + jx] * u) * w) / k;
      }
      const a = Math.min(1, Math.max(0, (v / 1.875 - low) / (high - low)));
      img.data.set([r, g, b, a * 255], (y * size + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function sky() {
  const clouds = noise(512, 4, [176, 150, 158], 0.42, 0.95);
  const shade = noise(512, 5, [30, 40, 60], 0.4, 0.85);
  const map = paint(2048, 1024, (g, w, h) => {
    const fill = g.createLinearGradient(0, 0, 0, h / 2);
    fill.addColorStop(0, '#1d2b44');
    fill.addColorStop(0.7, '#56637d');
    fill.addColorStop(1, '#8d8088');
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 1024) {
      g.globalAlpha = 0.75; g.drawImage(clouds, x, 0, 1024, h * 0.46);
      g.globalAlpha = 0.5; g.drawImage(shade, x, 20, 1024, h * 0.44);
    }
    g.globalAlpha = 1;
    const haze = g.createLinearGradient(0, h * 0.3, 0, h * 0.5);
    haze.addColorStop(0, 'rgba(91,100,116,0)');
    haze.addColorStop(1, 'rgba(91,100,116,1)');
    g.fillStyle = haze;
    g.fillRect(0, h * 0.3, w, h * 0.7);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, toneMapped: false }));
  const lightScene = new THREE.Scene();
  lightScene.add(dome.clone());
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(lightScene, 0.02, 1, 500).texture;
  scene.environmentIntensity = 1.35;
  scene.add(dome);
}
sky();

const sun = new THREE.DirectionalLight(0xc4d2f0, 1.5);
sun.position.set(-36, 24, 12);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(phone ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, far: 110 });
sun.shadow.normalBias = 0.04;
sun.shadow.bias = -0.0004;
sun.shadow.radius = 5;
scene.add(sun);

const world = new THREE.Group();
world.position.set(-7.5, 0, -LEN / 2);
scene.add(world);

const mats = new Map();
const mat = (color) => {
  if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  return mats.get(color);
};
const gloss = (color, metalness = 0.1, roughness = 0.28) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function add(geometry, material, x, height, y, parent = world) {
  const mesh = new THREE.Mesh(geometry, typeof material === 'number' ? mat(material) : material);
  mesh.position.set(x, height, y);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d, material, x, height, y, parent) => add(new THREE.BoxGeometry(w, h, d), material, x, height, y, parent);
const UP = new THREE.Vector3(0, 1, 0);
function span(geometryOf, from, to, material, parent = world) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const mesh = add(geometryOf(a.distanceTo(b)), material, 0, 0, 0, parent);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
  return mesh;
}
const tube = (from, to, radius, material, parent, top = radius) => span((l) => new THREE.CylinderGeometry(top, radius, l, 12), from, to, material, parent);
const beam = (from, to, size, material, parent) => span((l) => new THREE.BoxGeometry(size, l, size), from, to, material, parent);
function profile(points, depth, material, parent, bevel = 0.04) {
  const shape = new THREE.Shape();
  shape.splineThru(points.map((p) => new THREE.Vector2(...p)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  return add(g, material, 0, 0, 0, parent);
}
function group(x, y, turn) {
  const g = new THREE.Group();
  g.position.set(x, 0, y);
  g.rotation.y = turn;
  world.add(g);
  return g;
}

function courtLines(s) {
  const c = document.createElement('canvas');
  c.width = PLAZA.w * s;
  c.height = PLAZA.h * s;
  const g = c.getContext('2d');
  g.scale(s, s);
  g.translate(-PLAZA.x0, -PLAZA.y0);
  const half = (alpha) => {
    g.strokeStyle = `rgba(246,246,240,${alpha})`;
    g.lineWidth = 0.075;
    g.beginPath();
    g.moveTo(0, LEN / 2); g.lineTo(0, 0); g.lineTo(15, 0); g.lineTo(15, LEN / 2);
    g.rect(5.05, 0, 4.9, 5.8);
    g.moveTo(9.3, 5.8); g.arc(7.5, 5.8, 1.8, 0, Math.PI);
    const bend = Math.acos(6.6 / 6.75);
    g.moveTo(14.1, 0); g.lineTo(14.1, 1.575 + 6.75 * Math.sin(bend));
    g.arc(7.5, 1.575, 6.75, bend, Math.PI - bend);
    g.lineTo(0.9, 0);
    for (const side of [5.05, 9.95]) for (const at of [1.75, 2.6, 3, 3.85, 4.7]) { g.moveTo(side, at); g.lineTo(side + (side < 7 ? -0.12 : 0.12), at); }
    g.stroke();
  };
  half(1);
  g.beginPath(); g.moveTo(0, LEN / 2); g.lineTo(15, LEN / 2); g.stroke();
  g.save(); g.translate(15, LEN); g.rotate(Math.PI); half(0.62); g.restore(); // this half is badly worn
  g.globalCompositeOperation = 'destination-out'; // scuffs eat into the paint
  const scuffs = noise(512, 24, [0, 0, 0], 0.5, 1.0);
  for (let x = PLAZA.x0; x < 32; x += 9) for (let y = PLAZA.y0; y < 42; y += 9) g.drawImage(scuffs, x, y, 9, 9);
  return c;
}

const TILE = 0.4;
function plazaColour() {
  const s = phone ? 32 : 60;
  return paint(PLAZA.w * s, PLAZA.h * s, (g) => {
    g.scale(s, s);
    g.translate(-PLAZA.x0, -PLAZA.y0);
    for (let x = PLAZA.x0; x < PLAZA.x0 + PLAZA.w; x += TILE) {
      for (let y = PLAZA.y0; y < PLAZA.y0 + PLAZA.h; y += TILE) {
        const brick = (x < -2.5 && y > 9.4) || (x < -6 && y > -14) || y < -14;
        const l = between(-2.5, 2.5);
        const faded = rnd() < 0.12;
        g.fillStyle = brick ? `hsl(${between(5, 13)} ${faded ? 8 : between(14, 22)}% ${48 + l}%)` : `hsl(${between(30, 50)} 4% ${55 + l}%)`;
        g.fillRect(x, y, TILE + 0.02, TILE + 0.02);
      }
    }
    g.fillStyle = 'rgba(196,196,188,.8)'; // cement repairs seen in the video
    for (const [x, y, w, h] of [[6.6, 1.1, 0.9, 0.5], [5.9, 3, 0.8, 0.35], [8, 3, 0.9, 0.4], [7, 11.5, 0.9, 0.4], [8.3, 11, 0.4, 0.4], [11.2, 8, 0.6, 0.4], [6.2, 21, 0.8, 0.7], [7, 21.2, 0.5, 0.35], [8.8, 31.4, 1.2, 0.7], [10, 31.8, 1, 0.6]]) g.fillRect(x, y, w, h);
    g.drawImage(courtLines(s), PLAZA.x0, PLAZA.y0, PLAZA.w, PLAZA.h);

    const cover = (mask, size) => { for (let x = PLAZA.x0; x < 32; x += size) for (let y = PLAZA.y0; y < 42; y += size) g.drawImage(mask, x, y, size, size); };
    cover(noise(512, 4, [38, 38, 40], 0.42, 1.5), 32); // damp and dirt
    cover(noise(512, 6, [194, 195, 193], 0.52, 1.5), 21); // dust
    cover(noise(256, 32, [30, 30, 32], 0.45, 2.6), 11);
    for (const [x0, y0, x1, y1] of BEDS) { // grime collects along the kerbs
      for (let i = 1; i <= 6; i++) { g.fillStyle = 'rgba(35,33,28,.07)'; const o = i * 0.09; g.fillRect(x0 - o, y0 - o, x1 - x0 + 2 * o, y1 - y0 + 2 * o); }
    }
  });
}

// Close-up relief: small squares, with a fan circle where four tiles meet, as in the photos.
const relief = (repeat) => paint(512, 512, (g, w) => {
  const t = w / 4;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, w);
  g.strokeStyle = '#8d8d8d';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (i > 0 && i < 3 && j > 0 && j < 3) continue;
    for (let k = 1; k < 3; k++) {
      g.beginPath();
      g.moveTo(i * t + (k * t) / 3, j * t); g.lineTo(i * t + (k * t) / 3, (j + 1) * t);
      g.moveTo(i * t, j * t + (k * t) / 3); g.lineTo((i + 1) * t, j * t + (k * t) / 3);
      g.stroke();
    }
  }
  for (const r of [0.35, 0.62, 0.92]) { g.beginPath(); g.arc(w / 2, w / 2, r * t, 0, 7); g.stroke(); }
  for (let a = 0; a < 24; a++) {
    const dx = Math.cos((a * Math.PI) / 12), dy = Math.sin((a * Math.PI) / 12);
    g.beginPath(); g.moveTo(w / 2 + dx * t * 0.62, w / 2 + dy * t * 0.62); g.lineTo(w / 2 + dx * t * 0.92, w / 2 + dy * t * 0.92); g.stroke();
  }
  g.strokeStyle = '#4c4c4c';
  g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, w); g.moveTo(0, i * t); g.lineTo(w, i * t); g.stroke(); }
}, repeat, false);

const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe2ac, toneMapped: false });
function lamp(x, h, y, atX, atY, power) {
  const light = new THREE.SpotLight(0xffe6cb, power, 80, 0.5, 0.9, 1.6);
  light.position.set(x, h, y);
  light.target.position.set(atX, 0, atY);
  world.add(light, light.target);
}

function ground() {
  const flat = (w, d, material, x, y, h) => {
    const m = add(new THREE.PlaneGeometry(w, d), material, x, h, y);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    return m;
  };
  const dark = noise(512, 8, [52, 66, 30], 0.35, 0.8), dry = noise(512, 5, [158, 146, 92], 0.5, 0.95);
  const meadow = (repeat) => new THREE.MeshStandardMaterial({ roughness: 1, map: paint(512, 512, (g) => { g.fillStyle = '#6f8245'; g.fillRect(0, 0, 512, 512); g.drawImage(dark, 0, 0); g.drawImage(dry, 0, 0); }, repeat) });
  const lane = (repeat) => new THREE.MeshStandardMaterial({ roughness: 0.95, map: paint(256, 256, (g) => { g.fillStyle = '#aeaca5'; g.fillRect(0, 0, 256, 256); g.drawImage(noise(256, 6, [80, 78, 72], 0.4, 1.4), 0, 0); }, repeat) });
  flat(600, 600, meadow([36, 36]), 7.5, 15, -0.12);
  const detail = relief([PLAZA.w / 1.6, PLAZA.h / 1.6]);
  flat(PLAZA.w, PLAZA.h, new THREE.MeshStandardMaterial({ map: plazaColour(), aoMap: detail, aoMapIntensity: 0.75, bumpMap: detail, bumpScale: 0.3, roughness: 0.92 }), PLAZA.x0 + PLAZA.w / 2, PLAZA.y0 + PLAZA.h / 2, 0);
  flat(260, 8, lane([30, 1]), 7.5, -26, -0.05);
  flat(5.5, 120, lane([1, 20]), 34.8, 20, -0.04);

  const pitch = paint(512, 512, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4d8058' : '#568a61'; g.fillRect(0, i * 64, 512, 64); } }, [1, 1.5]);
  flat(46, 62, new THREE.MeshStandardMaterial({ map: pitch, roughness: 1 }), 74, 10, -0.05); // football pitch across the lane
  for (const [w, d, x, y] of [[44, 0.15, 74, -20], [44, 0.15, 74, 40], [0.15, 60, 52, 10], [0.15, 60, 96, 10], [44, 0.15, 74, 10]]) flat(w, d, 0xe6ece4, x, y, -0.02);
  for (const y of [-20, 40]) for (const x of [71, 77]) { tube([x, 0, y], [x, 2.2, y], 0.06, 0xf2f2ee); if (x === 71) tube([71, 2.2, y], [77, 2.2, y], 0.06, 0xf2f2ee); }
  for (const y of [-12, 14, 40]) { tube([39, 0, y], [39, 8, y], 0.09, 0x9fa4a6, world, 0.05); tube([39, 8, y], [37.2, 8.5, y], 0.045, 0x9fa4a6); box(0.6, 0.1, 0.25, lampGlow, 37, 8.4, y); }
}

const leafMap = paint(256, 256, (g) => { // a spray of broad leaves, like the trees around the plaza
  g.translate(128, 128);
  for (let i = 0; i < 13; i++) {
    g.save();
    g.rotate((i * 2.4) + between(-0.2, 0.2));
    const reach = between(82, 122), wide = between(20, 29);
    const tone = g.createLinearGradient(0, 0, reach, 0);
    const l = between(62, 88);
    tone.addColorStop(0, `hsl(84 26% ${l - 26}%)`);
    tone.addColorStop(1, `hsl(80 34% ${l}%)`);
    g.fillStyle = tone;
    g.beginPath(); g.moveTo(8, 0); g.bezierCurveTo(reach * 0.45, -wide, reach * 0.85, -wide, reach, 0); g.bezierCurveTo(reach * 0.85, wide, reach * 0.45, wide, 8, 0); g.fill();
    g.strokeStyle = 'rgba(235,240,205,.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(8, 0); g.lineTo(reach - 6, 0); g.stroke();
    g.restore();
  }
});

function planting() {
  const leaf = { position: [], normal: [], uv: [], color: [], index: [] };
  const o = new THREE.Object3D(), v = new THREE.Vector3(), n = new THREE.Vector3(), tint = new THREE.Color();
  const card = (centre, size, core, low, high, hue) => {
    o.position.copy(centre);
    o.rotation.set(-Math.PI / 2 + between(-0.8, 0.8), between(-0.8, 0.8), between(0, 6.3));
    o.scale.setScalar(size);
    o.updateMatrix();
    const at = leaf.position.length / 3;
    const depth = Math.min(1, Math.max(0, (centre.y - low) / (high - low)));
    tint.setHSL(hue + between(-0.015, 0.02), between(0.42, 0.58), between(0.11, 0.18) + depth * 0.14);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x / 2, y / 2, 0).applyMatrix4(o.matrix);
      n.copy(v).sub(core).normalize();
      n.y += 0.35;
      n.normalize();
      leaf.position.push(v.x, v.y, v.z);
      leaf.normal.push(n.x, n.y, n.z);
      leaf.uv.push((x + 1) / 2, (y + 1) / 2);
      leaf.color.push(tint.r, tint.g, tint.b);
    }
    leaf.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };

  const bark = new THREE.MeshStandardMaterial({ color: 0x85776a, roughness: 1 });
  const tree = (x, y, h, near) => {
    const lean = [between(-0.3, 0.3), between(-0.3, 0.3)];
    const top = [x + lean[0], h * 0.86, y + lean[1]];
    tube([x, 0, y], top, 0.07 + h * 0.012, bark, world, 0.035);
    const low = h * 0.36, core = new THREE.Vector3(x, h * 0.62, y), hue = between(0.235, 0.28);
    const boughs = near ? 19 : 8;
    for (let i = 0; i < boughs; i++) {
      const t = i / (boughs - 1), a = i * 2.4 + between(-0.3, 0.3);
      const out = h * (0.12 + 0.25 * Math.sin(Math.PI * (0.25 + t * 0.7))) * between(0.75, 1.15);
      const from = 0.33 + t * 0.5;
      const tip = new THREE.Vector3(x + lean[0] * t + Math.cos(a) * out, h * (from + 0.13), y + lean[1] * t + Math.sin(a) * out);
      if (near) tube([x + lean[0] * from, h * from, y + lean[1] * from], tip.toArray(), 0.035, bark, world, 0.012);
      for (let k = near ? (phone ? 24 : 38) : 9; k > 0; k--) {
        v.set(between(-1, 1), between(-0.55, 0.6), between(-1, 1)).multiplyScalar(h * 0.135);
        card(v.clone().add(tip), (near ? between(0.45, 0.8) : between(1.1, 1.7)) * (h / 5.5), core, low, h, hue);
      }
    }
  };
  TREES.forEach((t) => tree(...t, true));
  for (let i = 0; i < 40; i++) tree(between(-80, 105), between(-54, -36), between(5, 10), false);
  for (let i = 0; i < 12; i++) tree(between(41, 49), between(-34, 52), between(3, 5), false);
  for (let i = 0; i < 20; i++) tree(between(100, 125), between(-45, 70), between(7, 12), false);
  for (let i = 0; i < 14; i++) tree(between(-60, -40), between(-34, 60), between(5, 10), false);

  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(leaf[name], size));
  g.setIndex(leaf.index);
  const foliage = new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 });
  // Light both sides of a leaf card by the shape of the crown, not by which way the card faces.
  foliage.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
  add(g, foliage, 0, 0, 0);

  const blades = [];
  for (const [x0, y0, x1, y1] of BEDS) {
    const w = x1 - x0, d = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (const [bw, bd, bx, by] of [[w, 0.12, cx, y0], [w, 0.12, cx, y1], [0.12, d, x0, cy], [0.12, d, x1, cy]]) box(bw, 0.17, bd, 0x9a978d, bx, 0.085, by);
    box(w - 0.1, 0.1, d - 0.1, 0x5c6b34, cx, 0.07, cy);
    for (let i = w * d * (phone ? 60 : 130); i > 0; i--) {
      const px = between(x0 + 0.12, x1 - 0.12), py = between(y0 + 0.12, y1 - 0.12);
      const clump = 0.5 + 0.5 * Math.sin(px * 2.1 + py) * Math.cos(py * 1.7 - px);
      blades.push([px, py, 0.55 + clump * 0.9 + between(-0.2, 0.3)]);
    }
  }
  const blade = new THREE.BufferGeometry(); // three crossed, bent blades
  const p = [], bn = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, c = Math.cos(a), s = Math.sin(a), q = 0.016;
    const base = [[-q * s, 0, q * c], [q * s, 0, -q * c]], mid = [[c * 0.04 - q * s * 0.8, 0.17, s * 0.04 + q * c * 0.8], [c * 0.04 + q * s * 0.8, 0.17, s * 0.04 - q * c * 0.8]], tip = [c * 0.13, 0.31, s * 0.13];
    for (const tri of [[base[0], base[1], mid[0]], [base[1], mid[1], mid[0]], [mid[0], mid[1], tip]]) for (const pt of tri) { p.push(...pt); bn.push(c * 0.3, 0.95, s * 0.3); }
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), blades.length);
  blades.forEach(([x, y, tall], i) => {
    o.position.set(x, 0.1, y); o.rotation.set(0, between(0, 6.3), 0); o.scale.set(1.2, tall, 1.2); o.updateMatrix();
    grass.setMatrixAt(i, o.matrix);
    grass.setColorAt(i, tint.setHSL(between(0.215, 0.27), between(0.45, 0.62), between(0.13, 0.24)));
  });
  grass.receiveShadow = true;
  world.add(grass);
}

// Board stands `reach` metres in front of the base; the hoop faces +z.
function hoop(x, y, reach, turn) {
  const g = group(x, y, turn);
  const steel = gloss(0xe9ebe8, 0.15, 0.45), dark = gloss(0x34373b, 0.4, 0.5), back = -reach;
  for (const side of [-0.5, 0.5]) beam([side, 0.1, back - 0.95], [side, 0.1, back + 0.75], 0.09, steel, g);
  for (const z of [-0.95, -0.3, 0.75]) beam([-0.5, 0.1, back + z], [0.5, 0.1, back + z], 0.09, steel, g);
  box(0.86, 0.16, 0.5, 0x8f908c, 0, 0.19, back - 0.62, g);
  beam([0, 0.1, back], [0, 2.45, back], 0.15, steel, g);
  beam([0, 2.42, back - 0.03], [0, 3.42, -0.2], 0.12, steel, g);
  for (const side of [-0.48, 0.48]) tube([side, 0.12, back - 0.92], [0, 2.3, back - 0.02], 0.028, steel, g);
  for (const side of [-0.4, 0.4]) { tube([0, 3.4, -0.24], [side, 3.78, -0.04], 0.02, dark, g); tube([0, 3.4, -0.24], [side, 3.1, -0.04], 0.02, dark, g); }
  const face = paint(720, 420, (c, w, h) => {
    c.fillStyle = '#f3f4f1'; c.fillRect(0, 0, w, h);
    c.drawImage(noise(256, 3, [120, 112, 96], 0.55, 1.7), 0, 0, w, h);
    c.strokeStyle = '#2b2e33'; c.lineWidth = 16; c.strokeRect(12, 12, w - 24, h - 24);
    c.lineWidth = 18; c.strokeRect(242, 170, 236, 180);
  });
  const plain = gloss(0xeceeea, 0, 0.5);
  add(new THREE.BoxGeometry(1.8, 1.05, 0.04), [plain, plain, plain, plain, gloss(0xffffff, 0, 0.45), plain], 0, 3.425, 0, g).material[4].map = face;
  for (const [a, b] of [[[-0.88, 2.93], [0.88, 2.93]], [[-0.88, 3.92], [0.88, 3.92]], [[-0.88, 2.93], [-0.88, 3.92]], [[0.88, 2.93], [0.88, 3.92]]]) beam([...a, -0.04], [...b, -0.04], 0.035, steel, g);
  const orange = gloss(0xc94a22, 0.2, 0.45);
  box(0.2, 0.14, 0.14, orange, 0, 3.03, 0.08, g);
  add(new THREE.TorusGeometry(0.225, 0.011, 10, 40), orange, 0, 3.05, 0.375, g).rotation.x = Math.PI / 2;
  const cord = mat(0xf1f1ea);
  for (let i = 0; i < 12; i++) for (const way of [1, -1]) {
    const strand = [0, 1, 2, 3, 4].map((k) => { const a = ((i + way * k * 0.5) * Math.PI) / 6, r = [0.222, 0.19, 0.155, 0.135, 0.13][k]; return new THREE.Vector3(Math.cos(a) * r, 3.04 - k * 0.105, 0.375 + Math.sin(a) * r); });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand), 10, 0.0045, 4), cord, 0, 0, 0, g);
  }
}

const rubber = mat(0x1a1b1d), chrome = gloss(0xb9bdc0, 0.9, 0.25);
function scooter(x, y, turn, color) {
  const g = group(x, y, turn); // front faces +x
  const body = gloss(color, 0.1, 0.25);
  g.scale.setScalar(0.95);
  for (const wx of [-0.62, 0.64]) {
    add(new THREE.TorusGeometry(0.2, 0.065, 12, 28), rubber, wx, 0.265, 0, g);
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20), chrome, wx, 0.265, 0, g).rotation.x = Math.PI / 2;
  }
  profile([[-0.92, 0.62], [-0.72, 0.8], [-0.2, 0.74], [0.02, 0.5], [-0.02, 0.3], [-0.35, 0.36], [-0.62, 0.52]], 0.24, body, g, 0.06); // tail
  profile([[-0.12, 0.27], [0.36, 0.27], [0.36, 0.34], [-0.12, 0.34]], 0.26, body, g, 0.02); // floor
  profile([[0.34, 0.3], [0.46, 0.34], [0.52, 0.7], [0.42, 1.0], [0.34, 0.98], [0.38, 0.65]], 0.26, body, g, 0.05); // front shield
  profile([[0.42, 0.5], [0.66, 0.53], [0.88, 0.42], [0.8, 0.4], [0.62, 0.47], [0.44, 0.42]], 0.12, body, g, 0.02); // mudguard
  profile([[-0.86, 0.84], [-0.5, 0.92], [-0.14, 0.86], [-0.1, 0.78], [-0.5, 0.78], [-0.84, 0.77]], 0.2, rubber, g, 0.045); // seat
  tube([0.4, 0.95, 0], [0.34, 1.1, 0], 0.04, body, g);
  tube([0.3, 1.1, -0.33], [0.3, 1.1, 0.33], 0.016, rubber, g);
  add(new THREE.SphereGeometry(0.1, 20, 14), body, 0.39, 1.09, 0, g);
  add(new THREE.SphereGeometry(0.065, 16, 12), gloss(0xfaf8ec, 0, 0.1), 0.46, 1.09, 0, g);
  add(new THREE.SphereGeometry(0.055, 14, 10), gloss(0xa31b1b, 0, 0.2), -0.95, 0.68, 0, g);
  for (const side of [-0.26, 0.26]) { tube([0.32, 1.1, side], [0.28, 1.3, side * 1.2], 0.008, rubber, g); add(new THREE.SphereGeometry(0.055, 14, 10), rubber, 0.28, 1.32, side * 1.25, g).scale.x = 0.3; }
  tube([-0.85, 0.3, 0.2], [-0.35, 0.28, 0.2], 0.045, chrome, g);
  box(0.02, 0.14, 0.19, 0xf4f4f0, -0.99, 0.5, 0, g);
  tube([-0.05, 0.28, -0.1], [-0.12, 0, -0.28], 0.012, rubber, g);
}

function car(x, y) {
  const g = group(x, y, 0.1);
  const paintwork = gloss(0x0d1014, 0.55, 0.18), glass = gloss(0x2c363d, 0.3, 0.05), alloy = gloss(0xaeb3b7, 0.9, 0.3);
  profile([[-2.3, 0.42], [-2.36, 0.8], [-2.2, 1.02], [-1.2, 1.06], [0.9, 1.02], [1.9, 0.92], [2.32, 0.74], [2.34, 0.42], [1.2, 0.32], [-1.2, 0.32]], 1.66, paintwork, g, 0.1);
  profile([[-2.1, 1.02], [-1.75, 1.46], [-1.2, 1.62], [0, 1.64], [0.55, 1.5], [1.2, 1.02], [0, 0.98]], 1.36, glass, g, 0.1);
  profile([[-1.75, 1.56], [-1.1, 1.65], [0, 1.67], [0.42, 1.58], [0, 1.6], [-1.1, 1.59]], 1.22, paintwork, g, 0.06);
  for (const wx of [-1.42, 1.44]) for (const wz of [-0.86, 0.86]) {
    add(new THREE.TorusGeometry(0.27, 0.1, 14, 32), rubber, wx, 0.36, wz, g);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 6), alloy, wx, 0.36, wz, g).rotation.x = Math.PI / 2;
  }
  for (const z of [-0.62, 0.62]) { box(0.06, 0.1, 0.42, gloss(0xeef2f4, 0, 0.1), 2.4, 0.76, z, g); box(0.06, 0.12, 0.4, gloss(0x9d1a1a, 0, 0.2), -2.44, 0.86, z, g); box(0.16, 0.12, 0.2, paintwork, 0.75, 1.1, z * 1.62, g); }
}

function houses() {
  const roofs = [0x8d4a3c, 0x7a4238, 0x54606b, 0x96564a], walls = [0xdcd7ca, 0xe4e1d8, 0xcfd4d2, 0xd9cfb8];
  const build = (x, y, turn, i) => {
    const g = group(x, y, turn), w = between(8, 12), d = between(8, 11), h = i % 3 ? 3.6 : 7;
    box(w, h, d, walls[i % 4], 0, h / 2, 0, g);
    const roof = add(new THREE.ConeGeometry(1, 2.4, 4), roofs[i % 4], 0, h + 1.2, 0, g);
    roof.geometry.rotateY(Math.PI / 4);
    roof.scale.set(w * 0.8, 1, d * 0.8);
    for (let f = 0; f < h / 3.6 - 0.1; f++) for (const wx of [-0.3, 0, 0.3]) box(1.3, 1.5, 0.1, rnd() < 0.45 ? lampGlow : 0x2a3138, wx * w, 1.8 + f * 3.4, d / 2 + 0.02, g);
  };
  for (let i = 0; i < 9; i++) build(-80 + i * 21 + between(-3, 3), -62 + between(-5, 3), between(-0.06, 0.06), i);
  for (let i = 0; i < 5; i++) build(-68 + between(-3, 3), -22 + i * 21, Math.PI / 2, i + 1);
}

ground();
lamp(37, 12, -12, 8, 5, 1150); // the lane lamps, aimed so the court is the brightest thing in view
lamp(37, 12, 14, 8, 15, 850);
lamp(37, 12, 40, 8, 25, 1150);
planting();
houses();
hoop(7.5, 1.2, 3, 0);
hoop(7.5, LEN - 1.2, 2.2, Math.PI);
car(9.6, -11.2);
for (let i = 0; i < 5; i++) tube([8.3 + i * 1.4, 0, -17.5], [8.3 + i * 1.4, 9, -17.5], 0.05, chrome);
scooter(4.4, -2.8, -1.3, 0xa01c24);
scooter(5.8, -3.8, -2, 0xeceae4);
scooter(10.4, -3.2, -1, 0x20242a);
scooter(-4.6, -8, 0.4, 0x24282d);
scooter(-3, -8.6, 0.7, 0x59636b);
const ball = add(new THREE.SphereGeometry(0.123, 32, 24), new THREE.MeshStandardMaterial({ roughness: 0.6, map: paint(512, 256, (g, w, h) => {
  g.fillStyle = '#c8602b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2a1a14'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2);
  for (const x of [0, w / 2, w]) { g.moveTo(x, 0); g.lineTo(x, h); }
  g.stroke();
  for (const x of [w / 4, (3 * w) / 4]) { g.beginPath(); g.ellipse(x, h / 2, 62, 84, 0, 0, 7); g.stroke(); }
}) }));
const restBall = () => { ball.position.set(6.2, 0.123, 8.6); ball.rotation.set(0.5, 0.4, 0.9); };
restBall();

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 3;
controls.maxDistance = 75;
canvas.style.touchAction = 'pan-y'; // one finger still scrolls the page; sideways drag turns the court
canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true });

const VIEWS = {
  drone: { eye: [-13, 20, 27], at: [1.5, 0, 0.5] },
  top: { eye: [0, 45, 0.1], at: [0, 0, 0] },
  hoop: { eye: [-2.6, 1.7, -4.6], at: [0, 2.9, -13] },
  three: { eye: [-9.5, 8, 5.5], at: [0, 0.6, -8.2], tall: { eye: [-3.5, 8.5, 5], at: [0, 0, -7.6] } }, // no buttons for these two: the demo games open on them
  five: { eye: [-17, 19.5, 18], at: [0.5, 0, 2], tall: { eye: [-6, 17, 21], at: [0, 0, 1.5] } },
};
let framing = 1;
let current = 'drone';
function pose(name) {
  const view = (camera.aspect < 1 && VIEWS[name].tall) || VIEWS[name]; // upright phones look along the court
  const at = new THREE.Vector3(...view.at);
  const eye = new THREE.Vector3(...view.eye);
  if (name === 'top' && camera.aspect > 1) eye.set(-0.1, 38, 0); // lay the court sideways on wide screens
  if (name !== 'hoop') eye.sub(at).multiplyScalar(framing).add(at);
  return { eye, at };
}

renderer.shadowMap.autoUpdate = false; // nothing but the demo game moves, and its players bring their own shadows
renderer.shadowMap.needsUpdate = true;
let queued = false;
function draw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; renderer.render(scene, camera); });
}
controls.addEventListener('change', draw);

let flight = 0;
function flyTo(name, from = { eye: camera.position.clone(), at: controls.target.clone() }, ms = 1400) {
  const id = ++flight;
  const to = pose(name);
  current = name;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === name));
  const start = performance.now();
  const step = (now) => {
    if (id !== flight) return;
    const t = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / ms));
    const e = t * t * (3 - 2 * t);
    camera.position.lerpVectors(from.eye, to.eye, e);
    controls.target.lerpVectors(from.at, to.at, e);
    controls.update();
    draw();
    if (t < 1) requestAnimationFrame(step);
  };
  step(start);
}
let interrupted = null;
controls.addEventListener('start', () => { interrupted = current; flight++; current = null; document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', false)); });
// The browser cancels the touch when it turns out to be a page scroll: carry on with the view.
canvas.addEventListener('pointercancel', () => { if (interrupted) flyTo(interrupted); });
canvas.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; draw(); });
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => flyTo(b.dataset.view)));

new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = stage;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  framing = Math.max(1, Math.min(1.7, 1.45 / camera.aspect));
  if (current && !flight) flyTo(current, { eye: new THREE.Vector3(-1, 2.2, 9), at: new THREE.Vector3(0, 1.5, -8) }, 3200); // rises off the court like the video
  else if (current) flyTo(current);
  draw();
}).observe(stage);
stage.classList.add('ready');

// Demo games. 3v3 runs from the start, unless the visitor asked for less motion. Games pause while the court is off screen.
const board = document.querySelector('.board');
const points = board.querySelectorAll('b');
const gameButtons = document.querySelectorAll('[data-game]');
let play = null;
let onScreen = true;
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) tick(); }).observe(stage);

function setGame(size, view = size === 3 ? 'three' : size === 5 ? 'five' : 'drone') {
  play?.figures.remove();
  play = null;
  if (size) {
    const game = createGame(size);
    play = { game, figures: createFigures(world, ball, game), last: performance.now(), queued: false };
  } else restBall();
  ball.castShadow = !size;
  renderer.setPixelRatio(Math.min(devicePixelRatio, size ? 1.5 : 2)); // a moving picture can be a little softer: saves battery
  renderer.shadowMap.needsUpdate = true; // the resting ball's shadow is baked into the scene
  board.hidden = !size;
  gameButtons.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.game === size));
  if (view) flyTo(view);
  tick();
}
function tick() {
  if (!play || play.queued || !onScreen) return;
  const now = play;
  now.queued = true;
  requestAnimationFrame((time) => {
    now.queued = false;
    if (now !== play) return;
    const dt = Math.min(0.05, Math.max(0, (time - now.last) / 1000));
    now.last = time;
    now.game.step(dt);
    now.figures.update(dt);
    now.game.score.forEach((n, team) => { if (points[team].textContent !== `${n}`) points[team].textContent = n; });
    board.dataset.winner = now.game.winner ?? '';
    draw();
    tick();
  });
}
gameButtons.forEach((b) => b.addEventListener('click', () => setGame(b.getAttribute('aria-pressed') === 'true' ? 0 : +b.dataset.game)));
if (!reduced) setGame(3, null); // the opening flight already ends on the drone view
