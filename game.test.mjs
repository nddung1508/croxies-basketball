// node game.test.mjs
import assert from 'node:assert/strict';
import { createGame, LEN } from './game.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const RIMS = [1.575, LEN - 1.575], DT = 1 / 60, MINUTES = 20, SEEDS = [1, 2, 3, 4, 5];

for (const size of [3, 5]) {
  const sum = { points: 0, shots: 0, makes: 0, long: 0, poss: 0, games: 0, steals: 0, minutes: 0, dry: 0 };
  for (const seed of SEEDS) {
    const g = createGame(size, seeded(seed * 7919));
    const { players, ball } = g;
    const where = () => `size ${size} seed ${seed} t ${(f * DT).toFixed(2)} ${g.phase}`;
    const close = new Map(), scored = [0, 0];
    let f = 0, phase = g.phase, score = [0, 0], lastShot = 0, team = null, games = 0, holder = null;
    const before = players.map((p) => ({ x: p.x, y: p.y }));
    const was = { ...ball };
    for (; f < MINUTES * 60 / DT; f++) {
      g.step(DT);
      assert.ok([ball.x, ball.y, ball.h, ...g.score].every(Number.isFinite), where());
      assert.ok(ball.h >= 0.12, `ball under floor, ${where()}`);
      assert.ok(Math.hypot(ball.x - was.x, ball.y - was.y, ball.h - was.h) < 0.35, `ball jumped, ${where()}`);
      assert.ok(ball.x > -1.5 && ball.x < 16.5 && ball.y > -1.5 && ball.y < LEN + 1.5, `ball out, ${where()}`);
      Object.assign(was, ball);
      players.forEach((p, i) => {
        assert.ok([p.x, p.y, p.heading, p.speed, p.jump].every(Number.isFinite), where());
        assert.ok(p.x >= -1.5 && p.x <= 16.5 && p.y >= -1.5 && p.y <= (size === 3 ? 14 : LEN + 1.5), `player out, ${where()}`);
        assert.ok(Math.hypot(p.x - before[i].x, p.y - before[i].y) / DT < 8, `player too fast, ${where()}`);
        before[i].x = p.x;
        before[i].y = p.y;
        for (let j = i + 1; j < players.length; j++) {
          const key = i * 16 + j;
          const n = Math.hypot(p.x - players[j].x, p.y - players[j].y) < 0.35 ? (close.get(key) || 0) + 1 : 0;
          close.set(key, n);
          assert.ok(n * DT < 0.75, `bodies stuck together, ${where()}`);
        }
      });
      if (g.phase === 'shot' && phase !== 'shot') {
        const p = players[holder], rim = RIMS[size === 3 ? 0 : p.team];
        sum.shots++;
        if (Math.hypot(p.x - 7.5, p.y - rim) > 6.75 || (Math.abs(p.x - 7.5) > 6.6 && Math.abs(p.y - rim) < 1.4)) sum.long++;
        lastShot = f;
      }
      if (g.phase === 'over') lastShot = f;
      sum.dry = Math.max(sum.dry, (f - lastShot) * DT);
      assert.ok((f - lastShot) * DT < 15, `no shot for 15 s, ${where()}`);
      for (const t of [0, 1]) {
        const d = g.score[t] - score[t];
        if (!d) continue;
        if (d < 0) { assert.deepEqual(g.score, [0, 0]); continue; }
        assert.ok((size === 3 ? [1, 2] : [2, 3]).includes(d), `gain ${d}, ${where()}`);
        assert.ok(Math.hypot(ball.x - 7.5, ball.y - RIMS[size === 3 ? 0 : t], ball.h - 3.05) < 0.15, `scored away from rim, ${where()}`);
        sum.points += d;
        sum.makes++;
        scored[t]++;
      }
      score = [...g.score];
      if (g.phase === 'over' && phase !== 'over') {
        games++;
        assert.ok(g.score[g.winner] >= 11 && g.winner !== null);
      }
      if (phase === 'over' && g.phase !== 'over') assert.ok(g.winner === null && g.score[0] + g.score[1] === 0);
      if (ball.holder !== null) {
        holder = ball.holder;
        if (players[holder].team !== team) {
          if (phase === 'pass') sum.steals++;
          team = players[holder].team;
          sum.poss++;
        }
      }
      phase = g.phase;
    }
    assert.ok(scored[0] && scored[1], 'both teams score');
    assert.ok(games >= 2, `games finish and restart, got ${games}`);
    sum.games += games;
    sum.minutes += MINUTES;
  }
  console.log(`${size}v${size}: ${(sum.points / sum.minutes).toFixed(1)} pts/min, a basket every ${(sum.minutes * 60 / sum.makes).toFixed(1)} s, ` +
    `shooting ${(100 * sum.makes / sum.shots).toFixed(0)}%, long ${(100 * sum.long / sum.shots).toFixed(0)}% of attempts, ` +
    `possession ${(sum.minutes * 60 / sum.poss).toFixed(1)} s, ${sum.games} games, ${sum.steals} pass steals, longest wait for a shot ${sum.dry.toFixed(1)} s`);
}

// Uneven and large frame times must behave the same way.
for (const size of [3, 5]) {
  const random = seeded(99), g = createGame(size, seeded(5));
  for (let i = 0; i < 20000; i++) {
    g.step(i % 3 ? random() * 0.1 : i % 2 ? 0.1 : 0);
    assert.ok(g.ball.h >= 0.12 && Number.isFinite(g.ball.x + g.players[0].x + g.players[0].heading));
  }
}
console.log('ok');
