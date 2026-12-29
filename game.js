// Pick-up game simulation for the 3D court: pure logic, same metres as court.js.
export const LEN = 29.5;
const WIN = 11, G = 9.81, R = 0.123, RIM_H = 3.05, ARC = 6.75;
// Attacking spots as [x, metres out from the rim].
const SPOTS = [[7.5, 7.6], [2.3, 5.4], [12.7, 5.4], [0.5, 0], [14.5, 0], [4.9, 4.2], [10.1, 4.2], [4.8, 0.4], [10.2, 0.4], [4, 6.6], [11, 6.6]];

export function createGame(size, random = Math.random) {
  const between = (a, b) => a + random() * (b - a);
  const players = Array.from({ length: 2 * size }, (_, i) => ({
    team: i < size ? 0 : 1, x: 2 + (i % size) * (11 / (size - 1)), y: i < size ? 9 : 6.5, heading: Math.PI, speed: 0, jump: 0, action: 'run',
    vx: 0, vy: 0, tx: 7.5, ty: 8, top: 4, air: 0, hang: 0, lift: 0, spot: i % size, move: 0,
  }));
  const ball = { x: 7.5, y: 8, h: R, holder: null };
  const game = { size, players, ball, score: [0, 0], phase: 'inbound', winner: null, step };
  // Possession: team with the ball, time played since the last shot, and whether it still has to clear the arc (3x3).
  let offence = 0, clock = 0, clear = false;
  let t = 0, think = 1, beat = 0, drive = false, actor = 0, to = 0, make = false, tried = 0;
  let vx = 0, vy = 0, vh = 0;

  const half = size === 3;
  const rimOf = (team) => (half || team === 0 ? 1.575 : LEN - 1.575);
  const into = (team) => (rimOf(team) < LEN / 2 ? 1 : -1);
  const at = (team, v) => rimOf(team) + into(team) * v;
  const rimDist = (p, team = offence) => Math.hypot(p.x - 7.5, p.y - rimOf(team));
  const isLong = (p) => rimDist(p) > ARC || (Math.abs(p.x - 7.5) > 6.6 && (p.y - rimOf(offence)) * into(offence) < 1.4);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const manOf = (i) => (i + size) % (2 * size);
  const go = (p, x, y, top = 5) => { p.tx = x; p.ty = y; p.top = top; };
  const setPhase = (name) => { game.phase = name; t = 0; };
  const jump = (p, hang, lift) => { if (!p.hang) { p.hang = hang; p.lift = lift; p.air = 0; } };
  const nearest = (team, x, y, skip = -1) => {
    let best = -1, d = Infinity;
    for (let i = 0; i < players.length; i++) {
      const p = players[i], e = Math.hypot(p.x - x, p.y - y);
      if (p.team === team && i !== skip && e < d) { best = i; d = e; }
    }
    return best;
  };

  // Ballistic launch that reaches (x, y, h) after T seconds.
  function launch(x, y, h, T) {
    ball.holder = null;
    vx = (x - ball.x) / T;
    vy = (y - ball.y) / T;
    vh = (h - ball.h) / T + (G * T) / 2;
  }

  function fly(dt) {
    ball.x += vx * dt;
    ball.y += vy * dt;
    ball.h += vh * dt - (G * dt * dt) / 2;
    vh -= G * dt;
  }

  // Free ball: fall, bounce, roll to rest, stay where players can reach it.
  function bounce(dt) {
    fly(dt);
    if (ball.h < R) {
      ball.h = R;
      vh = vh < -0.8 ? -vh * 0.7 : 0;
      vx *= 0.85;
      vy *= 0.85;
    }
    if (ball.h === R) { const k = Math.exp(-1.5 * dt); vx *= k; vy *= k; }
    const far = half ? 13.5 : LEN - 0.2;
    if (ball.x < 0.2 || ball.x > 14.8) { vx = -vx * 0.6; ball.x = Math.min(14.8, Math.max(0.2, ball.x)); }
    if (ball.y < 0.2 || ball.y > far) { vy = -vy * 0.6; ball.y = Math.min(far, Math.max(0.2, ball.y)); }
  }

  // The ball eases into the hand, so a catch or pickup never snaps.
  function carry(dt, pose) {
    const p = players[ball.holder], s = Math.sin(p.heading), c = Math.cos(p.heading);
    let front = 0.35, right = 0.25, h = 1.15;
    if (pose === 'dribble') {
      beat += dt;
      h = R + 0.83 * Math.abs(Math.cos((beat * Math.PI) / 0.5));
    } else if (pose === 'shoot') { front = 0.25; right = 0.1; h = 2.15 + p.jump; }
    const dx = p.x + s * front - c * right - ball.x, dy = p.y + c * front + s * right - ball.y, dh = h - ball.h;
    const d = Math.hypot(dx, dy, dh), k = d > 0 ? Math.min(1, (13 * dt) / d) : 0;
    ball.x += dx * k;
    ball.y += dy * k;
    ball.h = Math.max(R, ball.h + dh * k);
  }

  function take(i) {
    const p = players[i];
    ball.holder = i;
    if (p.team !== offence) { offence = p.team; clear = half; }
    drive = false;
    think = between(0.5, 1.3);
    beat = 0;
    go(p, p.x, p.y);
    setPhase('live');
  }

  function pass(j) {
    const q = players[j], T = 0.25 + gap(players[ball.holder], q) / 13;
    const x = Math.min(14.5, Math.max(0.5, q.x + q.vx * T * 0.6)), y = q.y + q.vy * T * 0.6;
    go(q, x, y, 5);
    to = j;
    tried = 0;
    launch(x, y, 1.25, T);
    setPhase('pass');
    think = T;
  }

  function shoot() {
    actor = ball.holder;
    const p = players[actor];
    go(p, p.x + p.vx * 0.15, p.y + p.vy * 0.15);
    jump(p, 0.7, rimDist(p) < 2.5 ? 0.75 : 0.4);
    clock = 0;
    drive = false;
    setPhase('shoot');
  }

  // Attackers hold spots and cut; defenders stay between their man and the rim.
  function spread(dt) {
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (i === ball.holder) continue;
      if (p.team === offence) {
        if ((p.move -= dt) <= 0) {
          let s;
          do s = (random() * SPOTS.length) | 0;
          while (players.some((q) => q !== p && q.team === p.team && q.spot === s));
          p.spot = s;
          p.move = between(1.5, 3.5);
        }
        go(p, SPOTS[p.spot][0], at(offence, SPOTS[p.spot][1]), rimDist(p) > 9 ? 6 : 4.8);
      } else {
        const man = players[manOf(i)], d = rimDist(man) || 1;
        const off = Math.min(d * 0.7, manOf(i) === ball.holder ? 1 : 1.5);
        go(p, man.x + ((7.5 - man.x) / d) * off, man.y + ((rimOf(offence) - man.y) / d) * off, rimDist(p) > 9 ? 5.8 : 4.6);
      }
    }
  }

  function award(points) {
    game.score[offence] += points;
    if (game.score[offence] >= WIN) {
      game.winner = offence;
      setPhase('over');
    } else setPhase('drop');
    vx = vy = 0;
    vh = -2.5;
  }

  // Dead ball: the given team fetches it.
  function restart(team) {
    offence = team;
    clear = half;
    ball.holder = null;
    actor = nearest(team, ball.x, ball.y);
    to = -1;
    setPhase('inbound');
  }

  const phases = {
    inbound(dt) {
      spread(dt);
      const p = players[actor];
      if (ball.holder === null) {
        bounce(dt);
        go(p, ball.x, ball.y, 5);
        // Everyone else gives the fetcher room.
        for (const q of players) {
          const d = gap(q, ball);
          if (q !== p && d < 1.6) go(q, ball.x + ((q.x - ball.x) / (d || 1)) * 2, ball.y + ((q.y - ball.y) / (d || 1)) * 2, 3);
        }
        if (gap(p, ball) < 0.8 && ball.h < 2) {
          if (half) return take(actor);
          ball.holder = actor;
          t = 0;
        }
        return;
      }
      // Full court: carry it behind the baseline that was just scored on, then pass in.
      const out = at(1 - offence, -2.2);
      if (to < 0) to = nearest(offence, 7.5, out, actor);
      go(p, 9.8, out, 5);
      go(players[to], 8, at(1 - offence, 3), 5);
      carry(dt, 'hold');
      if (Math.hypot(p.x - 9.8, p.y - out) > 0.4) t = 0;
      else if (t > 0.3 && (gap(players[to], p) < 8 || t > 2)) pass(to);
    },

    live(dt) {
      spread(dt);
      const i = ball.holder, p = players[i], d = rimDist(p), open = gap(p, players[manOf(i)]);
      carry(dt, 'dribble');
      think -= dt;
      if (clear) {
        if (d > ARC + 0.4) { clear = false; think = between(0.3, 0.9); }
        else if (think <= 0 && random() < 0.4) {
          const j = nearest(offence, 7.5, at(offence, 8), i);
          if (rimDist(players[j]) > ARC) { clear = false; return pass(j); }
          think = 0.6;
        }
        if (clear) return go(p, p.x * 0.5 + 3.75, at(offence, 8), 4.5);
      }
      // Never shoot from behind the board or straight up through the net: step out first.
      if (d < 0.9 || (p.y - rimOf(offence)) * into(offence) < 0) return go(p, p.x < 7.5 ? 5.8 : 9.2, at(offence, 1.2), 4);
      if (d > 9.5) go(p, 7.5 + (p.x - 7.5) * 0.6, at(offence, 7.5), 6);
      if (drive) {
        go(p, p.x < 7.5 ? 6.6 : 8.4, at(offence, 0.9), 5.6);
        if (d < 2 || (d < 3.5 && clock > 7.5)) return shoot();
      }
      if (think > 0) return;
      think = between(0.35, 0.8);
      const r = random();
      if (clock > 7.5) {
        if (d < ARC || (d < 8.3 && random() < 0.6)) return shoot();
        drive = true;
      } else if (d < 8.3 && clock > 1 && r < (isLong(p) ? (half ? 0.3 : 0.8) : d < 2.5 ? 0.85 : 0.34) + (open > 1.8 ? 0.08 : 0)) {
        shoot();
      } else if (r < 0.62) {
        let j = i;
        while (j === i) j = offence * size + ((random() * size) | 0);
        if (gap(p, players[j]) > 2) pass(j);
      } else if (!drive && d < 9.5) {
        if (r < 0.9) drive = true;
        else {
          const s = SPOTS[(random() * 3) | 0];
          go(p, s[0], at(offence, s[1]), 4);
        }
      }
    },

    shoot(dt) {
      spread(dt);
      const p = players[actor];
      carry(dt, 'shoot');
      if (t < 0.32) return;
      const d = rimDist(p), open = gap(p, players[manOf(actor)]);
      const chance = (d < 2.3 ? 0.8 : isLong(p) ? 0.45 : 0.59) - (open < 1.1 ? 0.12 : open < 1.8 ? 0.05 : -0.04);
      make = random() < chance;
      const T = 0.65 + d * 0.07, rim = rimOf(offence);
      if (make) launch(7.5, rim, RIM_H, T);
      else if (random() < 0.35) launch(7.5 + between(-0.6, 0.6), rim - into(offence) * (0.375 - R), between(3.25, 3.7), T);
      else {
        const a = between(0, 2 * Math.PI);
        launch(7.5 + Math.cos(a) * 0.23, rim + Math.sin(a) * 0.23, RIM_H + R, T);
      }
      think = T;
      setPhase('shot');
    },

    shot(dt) {
      spread(dt);
      for (let i = 0; i < players.length; i++) {
        // Everyone inside crashes the boards as the ball comes down.
        const p = players[i];
        if (t > 0.35 && i !== actor && rimDist(p) < 5) go(p, p.x * 0.6 + 3, p.y * 0.6 + at(offence, 1.2) * 0.4, 4);
      }
      const left = think - t + dt;
      fly(Math.min(dt, left));
      if (t < think) return;
      if (make) return award((isLong(players[actor]) ? 2 : 1) + (half ? 0 : 1));
      vx = between(-2.2, 2.2);
      vy = into(offence) * between(0.8, 3);
      vh = between(1.5, 3.5);
      setPhase('loose');
    },

    drop(dt) {
      bounce(dt);
      spread(dt);
      if (t > 0.6) restart(1 - offence);
    },

    loose(dt) {
      bounce(dt);
      spread(dt);
      for (let team = 0; team < 2; team++) {
        const a = nearest(team, ball.x, ball.y), b = nearest(team, ball.x, ball.y, a);
        for (const i of [a, b]) go(players[i], ball.x + vx * 0.3, ball.y + vy * 0.3, i === a ? 5.5 : 4);
      }
      if (t < 0.25) return;
      let best = -1, d = 0.75;
      for (let i = 0; i < players.length; i++) {
        const p = players[i], e = gap(p, ball);
        if (e < 1.2 && ball.h > 1.9 && ball.h < 3.2 && vh < 0) jump(p, 0.55, 0.6);
        if (e < d && ball.h < 2.3 + p.jump) { best = i; d = e; }
      }
      if (best < 0) return;
      take(best);
    },

    pass(dt) {
      spread(dt);
      const q = players[to];
      go(q, ball.x + vx * (think - t), ball.y + vy * (think - t), 5.5);
      fly(Math.min(dt, Math.max(0, think - t + dt)));
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.team === offence || tried & (1 << i) || t < 0.15 || ball.h > 2.2 || gap(p, ball) > 0.6) continue;
        tried |= 1 << i;
        if (clock < 6 && random() < 0.07) return take(i);
      }
      if (t < think) return;
      if (gap(q, ball) < 1.3) return take(to);
      vx *= 0.3;
      vy *= 0.3;
      setPhase('loose');
    },

    over(dt) {
      bounce(dt);
      for (const p of players) {
        go(p, p.x, p.y);
        if (p.team === game.winner) jump(p, 0.5, between(0.3, 0.55));
      }
      if (t < 4) return;
      const loser = 1 - game.winner;
      game.score[0] = game.score[1] = 0;
      game.winner = null;
      restart(loser);
    },
  };

  function move(dt) {
    for (const p of players) {
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      const want = Math.min(p.top, Math.sqrt(10 * d), d * 6);
      const ax = (d ? (dx / d) * want : 0) - p.vx, ay = (d ? (dy / d) * want : 0) - p.vy;
      const k = Math.min(1, (11 * dt) / (Math.hypot(ax, ay) || 1));
      p.vx += ax * k;
      p.vy += ay * k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    // Soft bodies: overlapping pairs ease apart at a bounded speed.
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i], b = players[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= 0.7) continue;
        const ux = d ? dx / d : 1, uy = d ? dy / d : 0;
        const closing = Math.max(0, (a.vx - b.vx) * ux + (a.vy - b.vy) * uy) / 2;
        a.vx -= ux * closing;
        a.vy -= uy * closing;
        b.vx += ux * closing;
        b.vy += uy * closing;
        const push = Math.min((0.7 - d) / 2, 0.8 * dt);
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      p.x = Math.min(15.8, Math.max(-0.8, p.x));
      p.y = half ? Math.min(14, Math.max(0, p.y)) : Math.min(LEN + 0.9, Math.max(-0.9, p.y));
      p.speed = Math.hypot(p.vx, p.vy);
      const mine = ball.holder === i, man = players[manOf(i)];
      const playing = game.phase === 'live' || game.phase === 'pass' || game.phase === 'shoot';
      const guarding = playing && p.team !== offence && gap(p, man) < 2.2;
      p.action = game.phase === 'shoot' && mine || game.phase === 'shot' && i === actor && t < 0.45 ? 'shoot'
        : mine && game.phase === 'live' ? 'dribble' : guarding && p.speed < 3 ? 'guard' : 'run';
      // Face the run when moving fast, otherwise whatever matters.
      let fx = ball.x - p.x, fy = ball.y - p.y;
      if (p.action === 'shoot' || mine) { fx = 7.5 - p.x; fy = rimOf(offence) - p.y; }
      else if (p.action === 'guard') { fx = man.x - p.x; fy = man.y - p.y; }
      if (p.speed > 2.5 && p.action !== 'shoot' && p.action !== 'guard') { fx = p.vx; fy = p.vy; }
      let turn = Math.atan2(fx, fy) - p.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      p.heading += Math.max(-8 * dt, Math.min(8 * dt, turn));
      if (p.hang) {
        p.air += dt;
        const u = p.air / p.hang;
        p.jump = u < 1 ? 4 * p.lift * u * (1 - u) : 0;
        if (u >= 1) p.hang = 0;
      }
    }
  }

  function step(dt) {
    const n = Math.ceil(Math.min(dt, 0.1) * 60 - 1e-6);
    for (let i = 0; i < n; i++) {
      const h = Math.min(dt, 0.1) / n;
      t += h;
      clock += h;
      phases[game.phase](h);
      move(h);
    }
  }

  restart(random() < 0.5 ? 0 : 1);
  return game;
}
