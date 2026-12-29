// Draws the demo game: turns the plain numbers from game.js into animated players.
// Each player is one smooth skin over a small skeleton, modelled standing with arms down:
// feet at the origin, facing +z, right hand on -x.
import * as THREE from './vendor/three-0.188.min.js';

// Kits follow the team photos: Croxies in white and black, East River in crimson and white.
const KITS = [
  { top: 0xeeeee8, trim: 0x17191d, shorts: 0x1b1d22, hem: 0xeeeee8, shoe: 0x1c1e22 },
  { top: 0x9c1c31, trim: 0xf1f1ec, shorts: 0xeeeee8, hem: 0x9c1c31, shoe: 0xf1f1ec },
];
const SKIN = [0xc08a63, 0xad744d, 0xcb9870, 0x9c6843, 0xb8805a];
const HAIR = 0x14110f, SOLE = 0xd9d9d4, SOCK = 0xf1f1ec;
const NUMBERS = [7, 23, 11, 9, 5, 26, 12, 22, 8, 3];
const SUN = [1.5, -0.5]; // how far a shadow runs across x and y per metre of height: the sun in court.js

const [HIPS, CHEST, HEAD, ARM_R, FORE_R, HAND_R, ARM_L, FORE_L, HAND_L, LEG_R, SHIN_R, FOOT_R, LEG_L, SHIN_L, FOOT_L] = Array(15).keys();
const THIGH = 0.45, SHIN = 0.41, ANKLE = 0.08, UPPER = 0.29, LOWER = 0.3;
const JOINTS = [ // parent, then the resting place
  [-1, 0, 0.94, 0], [HIPS, 0, 1.06, 0], [CHEST, 0, 1.53, 0],
  [CHEST, -0.205, 1.43, 0], [ARM_R, -0.205, 1.14, 0], [FORE_R, -0.205, 0.88, 0],
  [CHEST, 0.205, 1.43, 0], [ARM_L, 0.205, 1.14, 0], [FORE_L, 0.205, 0.88, 0],
  [HIPS, -0.095, 0.94, 0], [LEG_R, -0.095, 0.49, 0], [SHIN_R, -0.095, ANKLE, 0],
  [HIPS, 0.095, 0.94, 0], [LEG_L, 0.095, 0.49, 0], [SHIN_L, 0.095, ANKLE, 0],
];

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const TORSO = [[0.86, 0.186, 0.142], [0.98, 0.172, 0.128], [1.1, 0.16, 0.116], [1.24, 0.178, 0.126], [1.36, 0.186, 0.128], [1.44, 0.168, 0.11], [1.495, 0.1, 0.08]];

function body(kit, skin, number, look) {
  const pos = [], uv = [], col = [], bone = [], weight = [], index = [];
  const paint = new THREE.Color();
  const vertex = (x, y, z, color, [a, b, t], u = 0.998, v = 0.002) => {
    pos.push(x, y, z);
    uv.push(u, v);
    paint.set(color);
    col.push(paint.r, paint.g, paint.b);
    bone.push(a, b, 0, 0);
    weight.push(1 - t, t, 0, 0);
  };
  // Rings [height, half width, half depth, x, z] joined into a closed surface.
  function loft(rings, color, bones, sides = 14) {
    const start = pos.length / 3;
    for (const [y, rx, rz, cx = 0, cz = 0] of rings) for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      vertex(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz, color, bones(y));
    }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
      const a = start + r * sides + i, b = start + r * sides + ((i + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
    for (const [r, up] of [[0, false], [rings.length - 1, true]]) {
      const [y, , , cx = 0, cz = 0] = rings[r], mid = pos.length / 3;
      vertex(cx, y, cz, color, bones(y));
      for (let i = 0; i < sides; i++) {
        const a = start + r * sides + i, b = start + r * sides + ((i + 1) % sides);
        index.push(...(up ? [mid, b, a] : [mid, a, b]));
      }
    }
  }
  const only = (b) => () => [b, b, 0];
  const blob = (x, y, z, rx, ry, rz, color, b, sides = 8) => loft([-0.98, -0.8, -0.35, 0.35, 0.8, 0.98].map((k) => { const s = Math.sqrt(1 - k * k); return [y + k * ry, rx * s, rz * s, x, z]; }), color, only(b), sides);

  const spine = (y) => [HIPS, CHEST, smooth(0.96, 1.2, y)];
  loft(TORSO, kit.top, spine, 20);
  loft([[0.852, 0.191, 0.147], [0.882, 0.19, 0.146]], kit.trim, spine, 20);
  loft([[1.465, 0.085, 0.074], [1.5, 0.084, 0.073]], kit.trim, only(CHEST), 16);
  loft([[1.4, 0.05, 0.05], [1.5, 0.064, 0.06, 0, -0.006], [1.55, 0.054, 0.056], [1.63, 0.052, 0.056]], skin, (y) => [CHEST, HEAD, smooth(1.48, 1.58, y)]);

  const head = only(HEAD);
  loft([[1.562, 0.022, 0.026, 0, 0.05], [1.575, 0.042, 0.046, 0, 0.036], [1.605, 0.061, 0.072, 0, 0.018], [1.65, 0.071, 0.087, 0, 0.01], [1.7, 0.076, 0.094, 0, 0.005], [1.75, 0.076, 0.095], [1.8, 0.064, 0.08], [1.83, 0.03, 0.04]], skin, head, 16);
  const tall = [0, 0.004, 0.018][look];
  loft([[1.635, 0.056, 0.05, 0, -0.045], [1.69, 0.079, 0.079, 0, -0.026], [1.735, 0.082, 0.088, 0, -0.018], [1.765, 0.083, 0.103, 0, -0.002], [1.805, 0.076, 0.094, 0, -0.002], [1.83 + tall, 0.058, 0.074, 0, 0.001], [1.844 + tall, 0.03, 0.04, 0, 0.002]], HAIR, head, 16);
  if (look === 1) loft([[1.735, 0.084, 0.103, 0, -0.001], [1.768, 0.086, 0.106, 0, -0.001]], kit.trim, head, 16);
  blob(0, 1.672, 0.101, 0.012, 0.02, 0.016, skin, HEAD);
  for (const s of [-1, 1]) {
    blob(s * 0.077, 1.685, -0.004, 0.012, 0.026, 0.018, skin, HEAD);
    blob(s * 0.029, 1.695, 0.0915, 0.0125, 0.008, 0.006, 0x1c1613, HEAD);
    blob(s * 0.03, 1.718, 0.0915, 0.019, 0.005, 0.006, HAIR, HEAD);
  }
  blob(0, 1.632, 0.092, 0.022, 0.006, 0.006, 0x8a4a3c, HEAD);

  loft([[0.78, 0.1, 0.09], [0.84, 0.155, 0.118], [0.95, 0.15, 0.112]], kit.shorts, only(HIPS), 18);
  for (const [s, arm, fore, hand, leg, shin, foot] of [[-1, ARM_R, FORE_R, HAND_R, LEG_R, SHIN_R, FOOT_R], [1, ARM_L, FORE_L, HAND_L, LEG_L, SHIN_L, FOOT_L]]) {
    const x = s * 0.095, ax = s * 0.205;
    const knee = (y) => [shin, leg, smooth(0.43, 0.55, y)], elbow = (y) => [fore, arm, smooth(1.09, 1.19, y)];
    const hip = (y) => [leg, HIPS, smooth(0.84, 1.0, y) * 0.8];
    loft([[0.24, 0.047, 0.055, x, -0.01], [0.32, 0.053, 0.062, x, -0.014], [0.4, 0.049, 0.054, x, -0.008], [0.46, 0.05, 0.053, x, 0.002], [0.51, 0.053, 0.057, x, 0.005], [0.6, 0.062, 0.067, x], [0.75, 0.075, 0.08, x]], skin, knee);
    loft([[0.07, 0.036, 0.042, x], [0.13, 0.036, 0.041, x], [0.22, 0.047, 0.054, x, -0.008], [0.262, 0.052, 0.059, x, -0.011]], SOCK, only(shin));
    loft([[0.535, 0.108, 0.116, x + s * 0.012], [0.57, 0.107, 0.114, x + s * 0.01]], kit.hem, hip);
    loft([[0.57, 0.106, 0.114, x + s * 0.01], [0.7, 0.1, 0.112, x + s * 0.004], [0.82, 0.088, 0.113, x], [0.93, 0.064, 0.1, x]], kit.shorts, hip);
    // Shoes: heel at the back, toe spring at the front.
    loft([[0.004, 0.044, 0.142, x, 0.055], [0.03, 0.049, 0.147, x, 0.056]], SOLE, only(foot), 16);
    loft([[0.03, 0.046, 0.142, x, 0.055], [0.06, 0.046, 0.132, x, 0.045], [0.085, 0.043, 0.088, x, 0.008], [0.125, 0.043, 0.054, x, -0.008]], kit.shoe, only(foot), 16);
    loft([[0.87, 0.022, 0.028, ax], [0.93, 0.026, 0.031, ax], [1.05, 0.038, 0.041, ax], [1.11, 0.037, 0.039, ax], [1.16, 0.037, 0.04, ax], [1.26, 0.045, 0.048, ax], [1.36, 0.051, 0.055, ax], [1.425, 0.055, 0.06, ax - s * 0.008], [1.465, 0.044, 0.048, ax - s * 0.018], [1.482, 0.018, 0.02, ax - s * 0.026]], skin, elbow);
    if (look === 2 && s < 0) loft([[0.93, 0.031, 0.036, ax], [1.05, 0.043, 0.046, ax], [1.11, 0.042, 0.044, ax], [1.16, 0.042, 0.045, ax], [1.25, 0.049, 0.052, ax]], kit.trim, elbow);
    else loft([[0.895, 0.027, 0.033, ax], [0.925, 0.03, 0.035, ax]], kit.trim, only(fore));
    blob(ax, 0.815, 0.004, 0.017, 0.075, 0.038, skin, hand, 10);
    blob(ax - s * 0.008, 0.838, 0.042, 0.011, 0.034, 0.012, skin, hand);
  }

  // The number, laid over the curve of the jersey front and back.
  const girth = (y) => { const i = TORSO.findIndex((r) => r[0] >= y), [y0, x0, z0] = TORSO[i - 1], [y1, x1, z1] = TORSO[i], t = (y - y0) / (y1 - y0); return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; };
  for (const [face, low, high, wide] of [[1, 1.16, 1.32, 0.075], [-1, 1.13, 1.36, 0.105]]) {
    const start = pos.length / 3;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
      const y = low + ((high - low) * j) / 4, x = (i / 3 - 1) * wide, [rx, rz] = girth(y);
      vertex(x * face, y, face * (rz * Math.sqrt(1 - (x / rx) ** 2) + 0.005), kit.trim, spine(y), (number + 0.04 + (i / 6) * 0.92) / 11, 0.04 + j * 0.23);
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const a = start + j * 7 + i; index.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); }
  }

  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['skinWeight', weight, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function numberSheet() { // ten numbers in a row, then a plain white cell for everything else
  const c = document.createElement('canvas');
  c.width = 1408;
  c.height = 128;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  const print = () => {
    g.clearRect(0, 0, 1408, 128);
    g.fillStyle = '#fff';
    g.font = '700 124px Phudu, Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    NUMBERS.forEach((n, i) => g.fillText(n, i * 128 + 64, 70, 116));
    g.fillRect(1290, 0, 118, 128);
    t.needsUpdate = true;
  };
  print();
  document.fonts.load('700 124px Phudu', '0').then(print, () => {}); // again once the site's font is in
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Cast shadows without redrawing the whole court's shadow map: flatten the body onto the ground along the sun.
function castShadow() {
  const m = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.5, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      vec4 onGround = modelMatrix * vec4( transformed, 1.0 );
      onGround.xz += vec2( ${SUN[0].toFixed(3)}, ${SUN[1].toFixed(3)} ) * max( onGround.y, 0.0 );
      onGround.y = 0.02;
      vec4 mvPosition = viewMatrix * onGround;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,.6)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}

const X = new THREE.Vector3(1, 0, 0), DOWN = new THREE.Vector3(0, -1, 0);
const v = new THREE.Vector3(), aim = new THREE.Quaternion(), bend = new THREE.Quaternion(), euler = new THREE.Euler();

export function createFigures(world, ball, game) {
  const group = new THREE.Group();
  world.add(group);
  const sheet = numberSheet(), cast = castShadow(), contact = contactShadow();
  const skinMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, map: sheet, alphaTest: 0.5, roughness: 0.72 });
  const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const flat = (parent, size) => { const m = new THREE.Mesh(disc, contact); m.position.y = 0.015; m.scale.setScalar(size); parent.add(m); return m; };

  const figures = game.players.map((p, i) => {
    const root = new THREE.Group();
    const bones = JOINTS.map(() => new THREE.Bone());
    JOINTS.forEach(([parent, x, y, z], b) => {
      const from = parent < 0 ? [0, 0, 0, 0] : JOINTS[parent];
      bones[b].position.set(x - from[1], y - from[2], z - from[3]);
      (parent < 0 ? root : bones[parent]).add(bones[b]);
    });
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones), geometry = body(KITS[p.team], SKIN[(i * 2 + p.team) % 5], i % 10, (i * 2 + p.team) % 3);
    for (const material of [skinMaterial, cast]) {
      const skin = new THREE.SkinnedMesh(geometry, material);
      skin.frustumCulled = false;
      skin.receiveShadow = material === skinMaterial;
      root.add(skin);
      skin.bind(skeleton);
    }
    flat(root, 0.75);
    root.scale.setScalar(0.97 + ((i * 7) % 5) * 0.02);
    group.add(root);
    return { root, bones, skeleton, geometry, stride: i * 1.7, going: 0, side: 0, crouch: 0 };
  });
  const ballContact = flat(group, 0.4), ballCast = new THREE.Mesh(ball.geometry, cast);
  ballCast.frustumCulled = false;
  group.add(ballCast);
  const last = new THREE.Vector3(game.ball.x, game.ball.h, game.ball.y), axis = new THREE.Vector3();
  let clock = 0;

  // Two-bone reach: put a hand on a point in the court's own coordinates.
  function reach(f, arm, x, h, y, ease) {
    const [upper, fore, hand] = [f.bones[arm], f.bones[arm + 1], f.bones[arm + 2]];
    f.bones[CHEST].worldToLocal(world.localToWorld(v.set(x, h, y))).sub(upper.position);
    const d = Math.min(UPPER + LOWER - 0.01, Math.max(0.22, v.length()));
    const inner = Math.acos((UPPER * UPPER + LOWER * LOWER - d * d) / (2 * UPPER * LOWER)), elbow = Math.PI - inner;
    aim.setFromUnitVectors(DOWN, v.normalize());
    bend.setFromAxisAngle(X, Math.atan2(LOWER * Math.sin(elbow), UPPER + LOWER * Math.cos(elbow)));
    upper.quaternion.slerp(aim.multiply(bend), ease);
    fore.quaternion.slerp(bend.setFromAxisAngle(X, -elbow), ease);
    hand.quaternion.slerp(bend.setFromAxisAngle(X, 0.25), ease);
  }

  function pose(f, p, i, dt) {
    const { bones, root } = f, ease = 1 - Math.exp(-13 * dt), held = game.ball.holder === i;
    const s = Math.sin(p.heading), c = Math.cos(p.heading);
    root.position.set(p.x, 0, p.y);
    root.rotation.y = p.heading;
    // Speed along and across the way the body faces, so guards shuffle and back-pedal.
    f.going += (p.vx * s + p.vy * c - f.going) * ease;
    f.side += (p.vx * c - p.vy * s - f.side) * ease;
    const pace = Math.hypot(f.going, f.side), run = Math.min(1, pace / 4.5), air = p.jump > 0.04;
    f.stride += ((Math.PI * 2 * pace) / (1 + 0.32 * pace)) * dt;
    const won = game.winner === p.team, lost = game.winner !== null && !won;
    const crouch = p.action === 'guard' ? 0.62 : p.action === 'dribble' ? 0.34 : p.action === 'shoot' && !air ? 0.4 : 0.1 + run * 0.16;
    f.crouch += (crouch - f.crouch) * ease;
    const low = f.crouch, set = (b, x, y = 0, z = 0, k = ease) => bones[b].quaternion.slerp(aim.setFromEuler(euler.set(x, y, z)), k);

    // Legs: thigh swing with the knee folding on the way forward; the planted foot stays flat.
    let longest = 0;
    const ahead = pace > 0.05 ? f.going / pace : 0, across = pace > 0.05 ? f.side / pace : 0, swing = Math.min(0.78, 0.14 + pace * 0.13) * Math.min(1, pace * 2);
    for (const [leg, turn, out] of [[LEG_R, 0, -1], [LEG_L, Math.PI, 1]]) {
      const phase = f.stride + turn, lift = Math.max(0, Math.cos(phase)) * Math.min(1, pace * 1.2);
      let hip = -Math.sin(phase) * swing * ahead - low - lift * run * 0.35, knee = low * 1.9 + lift * (0.35 + run * 1.15);
      if (air) [hip, knee] = [out < 0 ? -0.35 : -0.12, out < 0 ? 0.75 : 0.35];
      const splay = out * (p.action === 'guard' ? 0.24 : 0.035) + Math.sin(phase) * swing * across * 0.55;
      set(leg, hip, 0, splay);
      set(leg + 1, knee);
      set(leg + 2, air ? 0.55 : -(hip + knee) * (1 - lift * 0.5) + lift * 0.35);
      longest = Math.max(longest, (THIGH * Math.cos(hip) + SHIN * Math.cos(hip + knee)) * Math.cos(splay));
    }
    const grounded = longest + ANKLE + (run > 0.5 ? Math.abs(Math.sin(f.stride)) * 0.035 * run : 0);
    bones[HIPS].position.y += ((air ? 0.92 : grounded) - bones[HIPS].position.y) * (air ? ease : Math.min(1, ease * 1.6));
    // The jump itself is exact, so the shooter and the ball leave together.
    root.position.y = p.jump;

    const twist = Math.sin(f.stride) * run * 0.24, breath = Math.sin(clock * 2.1 + i) * 0.012;
    set(HIPS, 0.04 + run * 0.1, -twist * 0.5, -across * run * 0.08);
    set(CHEST, air ? -0.06 : 0.05 + low * 0.42 + run * 0.08 + breath, twist * 1.5, 0);
    // Heads follow the ball, or the rim for a shooter.
    const bx = game.ball.x - p.x, by = game.ball.y - p.y;
    const look = Math.max(-1.1, Math.min(1.1, Math.atan2(bx * c - by * s, bx * s + by * c)));
    set(HEAD, lost ? 0.55 : p.action === 'shoot' ? -0.35 : -low * 0.42 - Math.min(0.4, Math.max(0, game.ball.h - 1.8) * 0.22), held || lost ? 0 : look * 0.8, 0, ease * 0.6);

    const freeArm = (arm, out) => {
      const phase = f.stride + (out < 0 ? Math.PI : 0), pump = -Math.sin(phase) * (0.25 + run * 0.65) * Math.min(1, pace) * Math.sign(f.going || 1);
      if (won) set(arm, air ? -2.9 : -2.3, 0, out * 0.3), set(arm + 1, -0.35);
      else if (lost) set(arm, 0.45, 0, out * 0.75), set(arm + 1, -1.75, 0, -out * 0.9); // hands on hips
      else if (p.action === 'shoot') set(arm, out < 0 ? -2.72 : -2.5, 0, out * 0.12), set(arm + 1, out < 0 ? -0.12 : -0.6), set(arm + 2, out < 0 ? -1.1 : 0); // follow-through
      else if (air) set(arm, -2.85, 0, out * 0.1), set(arm + 1, -0.15);
      else if (p.action === 'guard') set(arm, -0.75, 0, out * 0.95), set(arm + 1, -0.75), set(arm + 2, -0.3);
      else if (p.action === 'dribble') set(arm, -0.55, 0, out * 0.5), set(arm + 1, -1.35); // off arm shields the ball
      else set(arm, pump - 0.05, 0, out * (0.1 + run * 0.08)), set(arm + 1, -0.3 - run * 1.15);
      if (p.action !== 'shoot' && p.action !== 'guard') set(arm + 2, 0);
    };
    if (!held) { freeArm(ARM_R, -1); freeArm(ARM_L, 1); return; }
    bones[CHEST].updateWorldMatrix(true, false);
    const { x, y, h } = game.ball, quick = 1 - Math.exp(-24 * dt);
    if (p.action === 'dribble') {
      reach(f, ARM_R, x, Math.max(0.86, h + 0.13), y, quick); // the palm rides on top of the ball
      freeArm(ARM_L, 1);
    } else if (p.action === 'shoot') {
      reach(f, ARM_R, x - s * 0.08, h - 0.1, y - c * 0.08, quick);
      reach(f, ARM_L, x + c * 0.12, h - 0.02, y - s * 0.12, quick);
    } else {
      reach(f, ARM_R, x - c * 0.13, h, y + s * 0.13, quick);
      reach(f, ARM_L, x + c * 0.13, h, y - s * 0.13, quick);
    }
  }

  return {
    update(dt) {
      clock += dt;
      game.players.forEach((p, i) => pose(figures[i], p, i, dt));
      const { x, y, h } = game.ball;
      ball.position.set(x, h, y);
      ballCast.position.copy(ball.position);
      ballContact.position.set(x, 0.015, y);
      ballContact.scale.setScalar(0.36 + h * 0.1);
      axis.set(y - last.z, 0, last.x - x); // rolls the way it travels
      const moved = axis.length();
      if (moved > 1e-4) ball.rotateOnWorldAxis(axis.divideScalar(moved), Math.min(moved * 4, 0.5));
      last.set(x, h, y);
    },
    remove() {
      world.remove(group);
      for (const f of figures) { f.geometry.dispose(); f.skeleton.dispose(); }
      for (const used of [disc, sheet, contact.map, contact, cast, skinMaterial]) used.dispose();
    },
  };
}
