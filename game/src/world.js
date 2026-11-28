// The block grid of a floating isle: generation from a seed (one mossy plate tapering to a slate
// point, chalk pockets, buried skyglass, and two small satellite crags), reading and writing cells,
// digging and placing, chalk that falls when nothing holds it, and the rim that gives way.
import {
  AIR,
  BLOCKS,
  BURIED_SHARDS,
  CHALK,
  FALL_EVERY,
  LOAM,
  MOSS,
  SHARD_COUNT,
  SKYGLASS,
  SLATE,
  WORLD,
} from './config.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, shards: [], fallClock: 0, crest: new Int16Array(w).fill(h) };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  /** The top solid row of column x, or the world's height when the column is empty air. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h;
  }

  function columnHasSolid(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return true;
    return false;
  }

  /** Fill one column of the plate from `top` down by `depth` rows: moss, a loam crust, then slate. */
  function stack(x, top, depth) {
    for (let d = 0; d < depth; d += 1) {
      const y = top + d;
      if (y >= h) break;
      set(x, y, d === 0 ? MOSS : d <= 2 ? LOAM : SLATE);
    }
  }

  /** A small satellite crag: a mossy cap over a slate wedge, stable and always reachable by bridge. */
  function crag(cx, half, top) {
    for (let x = cx - half; x <= cx + half; x += 1) {
      const dx = Math.abs(x - cx) / (half + 0.5);
      const lift = Math.round(Math.sin((x - cx) * 0.9) * 0.8);
      const t = top + lift;
      const depth = Math.max(3, Math.round(3 + 7 * (1 - dx * dx)));
      stack(x, t, depth);
    }
    const capY = topAt(cx);
    set(cx, capY, SKYGLASS);
    state.shards.push([cx, capY]);
  }

  /** Build the isle from the seed: the plate, its underside, pockets, shards and the two crags. */
  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.fallClock = 0;
    const c = WORLD.center;
    for (let x = 0; x < w; x += 1) state.crest[x] = h;

    // The main plate: an irregular crest and a underside that tapers to a point.
    for (let x = c - WORLD.halfWidth; x <= c + WORLD.halfWidth; x += 1) {
      const dx = (x - c) / WORLD.halfWidth;
      const crest = WORLD.surface + Math.round(Math.sin(x * 0.55) * 1.1 + (random() - 0.5) * 1.3);
      const depth = Math.max(4, Math.round(4 + 14 * (1 - dx * dx) + (random() - 0.5) * 2));
      state.crest[x] = crest;
      stack(x, crest, depth);
    }

    // Chalk pockets and veins: pale, loose, and quick to dump a shaft onto the digger's head.
    for (let pocket = 0; pocket < 6; pocket += 1) {
      const px = c - 15 + Math.floor(random() * 31);
      const crest = state.crest[px];
      const py = crest + 4 + Math.floor(random() * 8);
      for (let dy = 0; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dy === 1 && dx !== 0) continue;
          if (get(px + dx, py + dy) === SLATE || get(px + dx, py + dy) === LOAM) set(px + dx, py + dy, CHALK);
        }
      }
    }
    for (let vein = 0; vein < 4; vein += 1) {
      const vx = c - 12 + Math.floor(random() * 25);
      const vy = state.crest[vx] + 6 + Math.floor(random() * 7);
      for (let i = 0; i < 3; i += 1) if (get(vx + i, vy) === SLATE) set(vx + i, vy, CHALK);
    }

    // Buried skyglass in the deep slate, each with a faint chalk halo so a digger can find it.
    for (let shard = 0; shard < BURIED_SHARDS; shard += 1) {
      const sx = c - 12 + shard * 8 + Math.floor(random() * 4);
      const crest = state.crest[sx];
      const sy = crest + 6 + Math.floor(random() * 6);
      if (get(sx, sy) === AIR) continue;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) if (get(sx + dx, sy + dy) === SLATE) set(sx + dx, sy + dy, CHALK);
      }
      set(sx, sy, SKYGLASS);
      state.shards.push([sx, sy]);
    }

    // Two satellite crags across the void, each wearing a shard on its cap.
    crag(20, 4, 16);
    crag(80, 4, 20);

    // A few drifting chalk shelves under the plate, for the eye and for a risky shortcut.
    for (let shelf = 0; shelf < 4; shelf += 1) {
      const sx = c - 14 + Math.floor(random() * 29);
      const sy = state.crest[sx] + 19 + Math.floor(random() * 7);
      const len = 2 + Math.floor(random() * 2);
      for (let i = 0; i < len; i += 1) if (get(sx + i, sy) === AIR) set(sx + i, sy, CHALK);
    }
  }

  /** Dig the cell; returns what was there (moss digs out as loam), or AIR when nothing could be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id === MOSS ? LOAM : id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken or outside the sky. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** Chalk with air under it drops one tile every FALL_EVERY seconds; what leaves the sky is lost. */
  function settle(dt) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    for (let y = h - 2; y >= 0; y -= 1) {
      for (let x = 0; x < w; x += 1) {
        if (!BLOCKS[get(x, y)].loose) continue;
        if (get(x, y + 1) !== AIR) continue;
        set(x, y + 1, CHALK);
        set(x, y, AIR);
        fell += 1;
      }
    }
    for (let x = 0; x < w; x += 1) if (get(x, h - 1) === CHALK) set(x, h - 1, AIR);
    return fell;
  }

  /** The crumble-able rim: the outermost solid column of the main plate on one side, or -1. */
  function rimColumn(side) {
    if (side < 0) {
      for (let x = WORLD.margin; x <= WORLD.center; x += 1) if (columnHasSolid(x)) return x;
    } else {
      for (let x = WORLD.maxEdge; x >= WORLD.center; x -= 1) if (columnHasSolid(x)) return x;
    }
    return -1;
  }

  /** The bottom solid row of column x, or -1 when the column is empty air. */
  function bottomAt(x) {
    for (let y = h - 1; y >= 0; y -= 1) if (solid(x, y)) return y;
    return -1;
  }

  /**
   * The plate gives way from underneath: take the lowest block off the rim column on `side`. The
   * crest keeps its height while the underside thins, until a whole rim column is gone and the
   * surface steps inward. Returns where it gave way, or null.
   */
  function crumbleEdge(side) {
    const x = rimColumn(side);
    if (x < 0) return null;
    const y = bottomAt(x);
    if (y < 0) return null;
    const id = get(x, y);
    if (!BLOCKS[id].solid) return null;
    set(x, y, AIR);
    return { x, y, id, side };
  }

  generate();
  return {
    state,
    get,
    set,
    solid,
    dig,
    place,
    settle,
    topAt,
    bottomAt,
    columnHasSolid,
    rimColumn,
    crumbleEdge,
    generate,
    width: w,
    height: h,
  };
}
