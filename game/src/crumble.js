// The twist's own clock and its dust: every so often one block of the main plate's rim gives way,
// alternating left and right, faster as the run goes on. Each break throws a handful of crumbs that
// fall into the void, so the edge visibly comes apart instead of just vanishing.
import { BLOCKS, CRUMBLE, PALETTE, TILE, WORLD } from './config.js';

const GRAVITY = 42;

export function createCrumble(world) {
  const debris = [];
  let clock = 0;
  let side = -1;
  let broken = 0;

  /** Seconds between two blocks giving way, at a given run time. */
  function interval(elapsed) {
    return Math.max(CRUMBLE.floor, CRUMBLE.start - elapsed * CRUMBLE.ramp);
  }

  /** Throw `count` crumbs off a cell that gave way. */
  function spray(cell, count) {
    const color = BLOCKS[cell.id].color ?? PALETTE.paper;
    for (let i = 0; i < count; i += 1) {
      debris.push({
        x: cell.x * TILE + TILE * (0.15 + Math.random() * 0.7),
        y: cell.y * TILE + TILE * (0.15 + Math.random() * 0.7),
        vx: (Math.random() - 0.5) * 90 + cell.side * 14,
        vy: -Math.random() * 70,
        size: 2 + Math.random() * 5,
        spin: (Math.random() - 0.5) * 8,
        angle: Math.random() * Math.PI,
        life: 1.1 + Math.random() * 0.9,
        age: 0,
        color,
      });
    }
  }

  function drift(dt) {
    for (let i = debris.length - 1; i >= 0; i -= 1) {
      const p = debris[i];
      p.age += dt;
      if (p.age > p.life) {
        debris.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.y > WORLD.height * TILE + 200) debris.splice(i, 1);
    }
  }

  /** Advance the clock; returns how many rim blocks gave way this step. */
  function update(dt, elapsed) {
    clock += dt;
    let hits = 0;
    let guard = 0;
    while (clock >= interval(elapsed) && guard < 8) {
      clock -= interval(elapsed);
      guard += 1;
      const cell = world.crumbleEdge(side);
      side = -side;
      if (!cell) continue;
      spray(cell, 9);
      broken += 1;
      hits += 1;
    }
    return hits;
  }

  return { debris, drift, update, interval, broken: () => broken, reset: () => { clock = 0; side = -1; broken = 0; debris.length = 0; } };
}
