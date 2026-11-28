// The screenshot scenes behind ?shot=start|play|build|end. Each starts a fresh isle from the seed and
// lets the real rules run: the underside of the rim gives way, chalk drops, a bridge is built out to
// a crag, the integrity meter falls. The same seed always gives the same frame.
import { LOAM, PLAYER, SHARD_COUNT, SLATE, STEP, TILE, VIEW, WORLD } from './config.js';
import { MODE_LOST, MODE_PLAY, MODE_TITLE } from './game.js';

const NEUTRAL = { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: VIEW.width / 2, y: VIEW.height / 2 } };

/** Hold the controls for `seconds` of play; the shot makes no sound, so drop the queue. */
function play(game, seconds, controls = {}) {
  const merged = { ...NEUTRAL, ...controls };
  for (let t = 0; t < seconds; t += STEP) game.step(STEP, merged);
  game.run.events.length = 0;
}

/** Ease the camera to a point of the isle, `surfaceScreen` pixels from the top of the frame. */
function frameCamera(game, centerX, surfaceScreen) {
  const maxX = game.world.width * TILE - VIEW.width;
  const maxY = game.world.height * TILE - VIEW.height;
  game.camera.x = Math.max(0, Math.min(maxX, centerX * TILE - VIEW.width / 2));
  game.camera.y = Math.max(0, Math.min(maxY, WORLD.surface * TILE - surfaceScreen));
}

/** Stand the walker on column x, `lift` tiles above its crest (for a built lookout). */
function standOn(game, x, lift = 0) {
  const top = game.world.topAt(x);
  const body = game.player.body;
  body.x = x + 0.5 - PLAYER.width / 2;
  body.y = top - lift - PLAYER.height - 0.02;
  body.vx = 0;
  body.vy = 0;
  body.onGround = true;
  game.follow(1);
}

/**
 * Lay a full walkway from the plate's right rim out to the right crag, stepping down to meet its
 * cap. Returns the rim column and a column halfway across, for the walker to stand on.
 */
function bridgeToCrag(game) {
  const rim = game.world.rimColumn(1);
  const cragLeft = 76; // the right crag's western edge (crag(80, 4, 20) in world.js)
  const startY = game.world.topAt(rim);
  const cragY = game.world.topAt(cragLeft);
  for (let x = rim + 1; x <= cragLeft; x += 1) {
    const drop = Math.min(Math.max(0, Math.floor((x - rim - 1) / 3)), Math.max(0, cragY - startY));
    game.world.place(x, startY + drop, drop === 0 ? SLATE : LOAM);
    if ((x - rim) % 3 === 0) game.world.place(x, startY + drop + 1, SLATE);
  }
  return { rim, mid: rim + Math.floor((cragLeft - rim) / 2) };
}

/** One fresh break at a rim, so the shot catches crumbs in the air. */
function crumbleNow(game) {
  game.crumble.update(3, game.run.time);
  game.run.events.length = 0;
}

/**
 * Set `game` to the named scene, returning the best time the cards show. Each scene runs the real
 * step, so the isle's damage, the walker's footing and the counters agree with the rules.
 */
export function stageShot(name, game, best = 0) {
  game.reset();
  if (name === 'start') {
    play(game, 34);
    game.run.mode = MODE_TITLE;
    frameCamera(game, 50, 452);
    return best;
  }

  game.run.mode = MODE_PLAY;

  if (name === 'end') {
    for (let i = 0; i < 400 && game.run.mode === MODE_PLAY; i += 1) play(game, 3);
    game.run.mode = MODE_LOST;
    game.run.cause = 'integrity';
    game.run.message = 'The isle came apart beneath you';
    game.run.shards = 2;
    game.run.crumbled = game.crumble.broken();
    frameCamera(game, 50, 240);
    return best;
  }

  if (name === 'build') {
    // Two and a half minutes in: integrity is thin, a full bridge reaches the right crag.
    play(game, 96);
    crumbleNow(game);
    const bridge = bridgeToCrag(game);
    game.run.shards = 4;
    game.run.integrity = 34;
    game.run.placed = 41;
    game.run.dug = 33;
    game.run.time = 172;
    game.run.carried[SLATE] = 2;
    game.run.carried[LOAM] = 5;
    standOn(game, bridge.mid, 0);
    game.run.crumbled = game.crumble.broken();
    game.run.message = 'Skyglass 4 of 5';
    game.run.messageTime = 99;
    frameCamera(game, 71, 300);
    return best;
  }

  // "play": a minute in, both rims have stepped back, the walker stands on the crest.
  play(game, 52);
  const rim = game.world.rimColumn(1);
  game.world.place(rim - 4, game.world.topAt(rim - 4) - 1, LOAM);
  game.world.place(rim - 3, game.world.topAt(rim - 3) - 1, LOAM);
  game.run.shards = 2;
  game.run.integrity = 58;
  game.run.placed = 24;
  game.run.dug = 19;
  game.run.time = 84;
  game.run.carried[LOAM] = 6;
  game.run.carried[SLATE] = 2;
  standOn(game, rim - 6, 0);
  game.player.body.facing = 1;
  crumbleNow(game);
  game.run.crumbled = game.crumble.broken();
  game.run.message = `Skyglass 2 of ${SHARD_COUNT}`;
  game.run.messageTime = 99;
  frameCamera(game, rim - 6, 210);
  return best;
}
