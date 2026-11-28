// The rules of a run: the isle and the walker, the blocks carried, the skyglass found, the clock,
// island integrity and how a run ends (five shards, integrity 0, or the long drop into the void).
// One step lets the rim give way, settles falling chalk, moves the walker and does the dig or place
// the mouse asked for. Rules never play a sound themselves: they queue named events for the loop.
import {
  AIR,
  BLOCKS,
  CRUMBLE,
  HOTBAR,
  LOAM,
  SHARD_COUNT,
  SKYGLASS,
  START_CARRIED,
  TILE,
  VIEW,
  WORLD,
} from './config.js';
import { createCrumble } from './crumble.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

function startingRun() {
  return {
    mode: MODE_TITLE,
    time: 0,
    integrity: CRUMBLE.startIntegrity,
    shards: 0,
    slot: 0,
    carried: { ...START_CARRIED },
    dug: 0,
    placed: 0,
    crumbled: 0,
    message: '',
    messageTime: 0,
    events: [],
    cause: '',
  };
}

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const crumble = createCrumble(world);
  const run = startingRun();
  const camera = { x: 0, y: 0 };

  function reset() {
    world.generate();
    crumble.reset();
    player.spawn(WORLD.center);
    Object.assign(run, startingRun());
    follow(1);
  }

  /** Ease the camera toward the walker, kept inside the sky box. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function say(message, seconds) {
    run.message = message;
    run.messageTime = seconds;
  }

  function lose(cause, message) {
    run.mode = MODE_LOST;
    run.cause = cause;
    run.message = message;
    run.messageTime = 0;
    run.events.push({ name: 'lose' });
  }

  /** Dig the cell: loose blocks go into the pack, skyglass goes into the run's count. */
  function digAt(cx, cy) {
    if (run.mode !== MODE_PLAY || !player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    run.events.push({ name: 'dig' });
    if (id === SKYGLASS) {
      run.shards += 1;
      run.integrity = Math.min(100, run.integrity + CRUMBLE.perShard);
      say(run.shards === SHARD_COUNT ? 'The last shard — the isle steadies' : `Skyglass ${run.shards} of ${SHARD_COUNT}`, 2.6);
      run.events.push({ name: 'shard' });
      if (run.shards === SHARD_COUNT) {
        run.mode = MODE_WON;
        run.events.push({ name: 'win' });
      }
    } else if (id in run.carried) {
      run.carried[id] += 1;
      say(`${BLOCKS[id].name} +1`, 0.9);
    }
    return true;
  }

  /** Place the selected block: only blocks already in the pack, and never inside the walker. */
  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.mode !== MODE_PLAY) return false;
    if (run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    run.integrity = Math.min(100, run.integrity + CRUMBLE.perPlace);
    run.events.push({ name: 'place' });
    return true;
  }

  /** One step of play. */
  function step(dt, controls) {
    crumble.drift(dt);
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;

    const gave = crumble.update(dt, run.time);
    if (gave > 0) {
      run.crumbled += gave;
      run.integrity = Math.max(0, run.integrity - gave * CRUMBLE.integrityHit);
      run.events.push({ name: 'crumble' });
      if (run.integrity <= 0) {
        lose('integrity', 'The isle came apart beneath you');
        return;
      }
    }

    world.settle(dt);
    if (player.update(dt, controls.move, controls.jump)) {
      lose('void', 'You fell into the quiet below');
      return;
    }
    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);
    follow(0.14);
  }

  reset();
  return { world, player, crumble, run, camera, reset, step, follow, cellAt, digAt, placeAt, blockName: (id) => BLOCKS[id].name };
}
