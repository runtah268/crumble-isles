// Drawing: the dusk sky and its clouds, the isle's blocks and crumbling rim, the walker, the aimed
// cell, the crumbs falling into the void, the HUD (integrity, skyglass pips, clock, hotbar) and the
// title, pause, win and lost screens painted over the same world.
import { AIR, BLOCKS, HOTBAR, PALETTE, PLAYER, SHARD_COUNT, SKYGLASS, TILE, VIEW, WORLD } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A stable number in [0, 1) for a cell, for paint speckles that never swim. */
function hash(x, y) {
  const t = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return t - Math.floor(t);
}

function rounded(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function spaced(g, text, x, y, gap, align = 'left') {
  const chars = [...text];
  const width = chars.reduce((sum, ch) => sum + g.measureText(ch).width + gap, -gap);
  let cursor = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  for (const ch of chars) {
    g.fillText(ch, cursor, y);
    cursor += g.measureText(ch).width + gap;
  }
}

/** The integrity colour: mint while the isle holds, amber as it thins, coral at the end. */
function integrityColor(value) {
  if (value > 60) return PALETTE.mint;
  if (value > 30) return PALETTE.amber;
  return PALETTE.danger;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  function drawSky(game, time) {
    const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.4, PALETTE.skyMid);
    grad.addColorStop(0.68, PALETTE.skyLow);
    grad.addColorStop(0.84, PALETTE.horizon);
    grad.addColorStop(1, PALETTE.below);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stars, parallax with the camera, only in the upper band.
    const ox = game.camera.x * 0.06;
    const oy = game.camera.y * 0.06;
    for (let i = 0; i < 110; i += 1) {
      const sx = ((i * 137 + 53) % 1400) - ox + (i % 5) * 3;
      const sy = ((i * 89 + 31) % 430) - oy;
      const twinkle = 0.35 + 0.45 * Math.sin(time * 1.4 + i * 1.7);
      g.fillStyle = `rgba(255, 243, 218, ${twinkle * (i % 7 === 0 ? 0.85 : 0.45)})`;
      g.fillRect(((sx % 1400) + 1400) % 1400 - 60, ((sy % 470) + 470) % 470, i % 11 === 0 ? 2.5 : 1.5, i % 11 === 0 ? 2.5 : 1.5);
    }

    // Two slow bands of cloud, warm at the top and bruised below.
    const bands = [
      { y: 150, speed: 0.16, alpha: 0.9, scale: 1.25, color: PALETTE.cloud },
      { y: 330, speed: 0.28, alpha: 0.7, scale: 1.7, color: PALETTE.cloudDark },
    ];
    for (const band of bands) {
      const shift = (time * 5 + game.camera.x * band.speed) % 420;
      for (let i = -1; i < 6; i += 1) {
        const cx = i * 300 - shift + 90;
        const cy = band.y + Math.sin(i * 2.3 + time * 0.25) * 16;
        g.globalAlpha = band.alpha;
        g.fillStyle = band.color;
        g.beginPath();
        g.ellipse(cx, cy, 130 * band.scale, 17 * band.scale, 0, 0, Math.PI * 2);
        g.ellipse(cx + 70 * band.scale, cy - 9 * band.scale, 80 * band.scale, 12 * band.scale, 0, 0, Math.PI * 2);
        g.ellipse(cx - 78 * band.scale, cy + 5 * band.scale, 66 * band.scale, 10 * band.scale, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;

    // Distant islets far below, so the drop has something to fall past.
    for (let i = 0; i < 3; i += 1) {
      const ix = 260 + i * 380 - game.camera.x * 0.18;
      const iy = 520 + i * 46 - game.camera.y * 0.18;
      const w = 70 + i * 22;
      g.fillStyle = 'rgba(46, 42, 70, 0.45)';
      g.beginPath();
      g.moveTo(ix - w, iy);
      g.lineTo(ix + w, iy);
      g.lineTo(ix + w * 0.3, iy + 34 + i * 6);
      g.lineTo(ix - w * 0.4, iy + 26 + i * 6);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(111, 203, 154, 0.18)';
      g.fillRect(ix - w, iy, w * 2, 4);
    }
  }

  function drawTile(game, x, y, sx, sy, id, time) {
    const block = BLOCKS[id];
    const above = game.world.solid(x, y - 1);
    const left = game.world.solid(x - 1, y);
    const right = game.world.solid(x + 1, y);
    const below = game.world.solid(x, y + 1);
    const n = hash(x, y);

    if (id === SKYGLASS) {
      g.fillStyle = '#1b3d46';
      g.fillRect(sx, sy, TILE, TILE);
      g.strokeStyle = 'rgba(142, 242, 232, 0.22)';
      g.lineWidth = 1;
      g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      const pulse = 0.72 + 0.28 * Math.sin(time * 3 + x * 0.7);
      const cx = sx + TILE / 2;
      const cy = sy + TILE / 2;
      g.save();
      g.shadowColor = PALETTE.glass;
      g.shadowBlur = 18 * pulse;
      g.fillStyle = PALETTE.glass;
      g.beginPath();
      g.moveTo(cx, cy - 11);
      g.lineTo(cx + 8, cy);
      g.lineTo(cx, cy + 11);
      g.lineTo(cx - 8, cy);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.moveTo(cx, cy - 6);
      g.lineTo(cx + 3.5, cy - 1);
      g.lineTo(cx, cy + 4);
      g.closePath();
      g.fill();
      return;
    }

    g.fillStyle = block.color;
    g.fillRect(sx, sy, TILE, TILE);

    // Shade the lower and right sides, light the crest, so a stack reads as one mass.
    if (!below) {
      g.fillStyle = 'rgba(18, 16, 34, 0.32)';
      g.fillRect(sx, sy + TILE - 5, TILE, 5);
    }
    if (!right) {
      g.fillStyle = 'rgba(18, 16, 34, 0.2)';
      g.fillRect(sx + TILE - 4, sy, 4, TILE);
    }
    if (!left) {
      g.fillStyle = 'rgba(255, 245, 220, 0.1)';
      g.fillRect(sx, sy, 4, TILE);
    }
    if (!above) {
      g.fillStyle = block.edge;
      g.fillRect(sx, sy, TILE, 3);
    }

    // The deeper the plate, the darker it reads: the isle has a lit crest and a shadowed point.
    const depth = Math.max(0, Math.min(0.3, (y - WORLD.surface - 5) * 0.022));
    if (depth > 0) {
      g.fillStyle = `rgba(12, 12, 32, ${depth})`;
      g.fillRect(sx, sy, TILE, TILE);
    }

    // Per-block grain: a few darker flecks and one pale one, from the cell's own hash.
    g.fillStyle = 'rgba(20, 18, 36, 0.16)';
    g.fillRect(sx + 6 + n * 12, sy + 9 + hash(x + 5, y) * 14, 4 + n * 5, 3);
    g.fillStyle = 'rgba(255, 245, 220, 0.1)';
    g.fillRect(sx + 5 + hash(x, y + 9) * 20, sy + 18 + hash(x + 2, y + 3) * 8, 3, 3);
    // A mossy crest gets a couple of fronds and a ragged lip, only where the sky can reach it.
    if (block.name === 'Moss' && !above) {
      g.strokeStyle = 'rgba(191, 240, 183, 0.7)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 2; i += 1) {
        const fx = sx + 5 + i * 11 + n * 4;
        g.beginPath();
        g.moveTo(fx, sy - 1);
        g.lineTo(fx + 1.5, sy - 4 - (i % 2) * 3);
        g.stroke();
      }
    }

    // The underside of the plate dangles, so the isle looks torn rather than cut off.
    if (!below && n > 0.45) {
      g.fillStyle = 'rgba(18, 16, 34, 0.28)';
      const dx = sx + 4 + hash(x + 7, y) * (TILE - 12);
      g.fillRect(dx, sy + TILE, 3, 4 + n * 5);
      g.fillRect(dx + 7, sy + TILE, 2, 2 + n * 3);
    }

    // The rim cracks: the cells the crumble will take next are marked with one faint fissure.
    if ((!left || !right) && n > 0.62) {
      g.strokeStyle = 'rgba(24, 14, 26, 0.24)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(sx + 10, sy + 6);
      g.lineTo(sx + 13, sy + 14);
      g.lineTo(sx + 10, sy + 20);
      g.stroke();
    }
  }

  function drawWorld(game, time) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    for (let y = y0; y <= y0 + VIEW.height / TILE + 1; y += 1) {
      for (let x = x0; x <= x0 + VIEW.width / TILE + 1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        drawTile(game, x, y, Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y), id, time);
      }
    }
  }

  function drawDebris(game) {
    const { camera } = game;
    for (const p of game.crumble.debris) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      g.save();
      g.globalAlpha = alpha;
      g.translate(p.x - camera.x, p.y - camera.y);
      g.rotate(p.angle);
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      g.restore();
    }
  }

  function drawWalker(game, time) {
    const b = game.player.body;
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const moving = Math.abs(b.vx) > 0.1 && b.onGround;
    const bob = moving ? Math.sin(time * 14) * 1.6 : 0;
    const sway = moving ? Math.sin(time * 14) * 3 : Math.sin(time * 2) * 1;

    if (b.onGround) {
      g.fillStyle = 'rgba(14, 12, 30, 0.32)';
      g.beginPath();
      g.ellipse(px + w / 2, py + h + 2, w * 0.68, 4, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Boots
    g.fillStyle = '#2b2b40';
    g.fillRect(px + 2, py + h - 8 + bob, 9, 8);
    g.fillRect(px + w - 11, py + h - 8 - bob, 9, 8);

    // Scarf tail, trailing behind the walk
    g.fillStyle = PALETTE.coral;
    g.beginPath();
    g.moveTo(px + w / 2, py + 20);
    g.quadraticCurveTo(px + w / 2 - b.facing * 22, py + 22 + sway, px + w / 2 - b.facing * 26, py + 32 + sway * 1.6);
    g.lineTo(px + w / 2 - b.facing * 17, py + 33 + sway * 1.4);
    g.quadraticCurveTo(px + w / 2 - b.facing * 12, py + 24, px + w / 2, py + 25);
    g.closePath();
    g.fill();

    // Cloak body
    g.fillStyle = PALETTE.paper;
    rounded(g, px + 3, py + 17 + bob, w - 6, h - 25, 6);
    g.fill();
    g.fillStyle = 'rgba(210, 190, 160, 0.55)';
    g.fillRect(px + 3, py + h - 24 + bob, w - 6, 5);

    // Head and hood
    g.fillStyle = '#356c78';
    rounded(g, px + 3, py + 2 + bob, w - 6, 18, 6);
    g.fill();
    g.fillStyle = '#f2dcc0';
    g.fillRect(px + 6, py + 7 + bob, w - 12, 10);
    g.fillStyle = '#20222f';
    const eyeX = b.facing > 0 ? px + w - 12 : px + 8;
    g.fillRect(eyeX, py + 10 + bob, 3, 4);

    // A little skyglass pick at the hip
    g.strokeStyle = '#c9b78e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(px + (b.facing > 0 ? w - 4 : 4), py + 34 + bob);
    g.lineTo(px + (b.facing > 0 ? w + 1 : -1), py + 28 + bob);
    g.stroke();
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (game.run.mode !== MODE_PLAY) return;
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    const reachable = game.player.reaches(cell.x, cell.y);
    g.strokeStyle = reachable ? 'rgba(255, 250, 235, 0.92)' : 'rgba(255, 250, 235, 0.25)';
    g.lineWidth = 2;
    const len = 8;
    const corners = [
      [sx + 1, sy + 1, 1, 1],
      [sx + TILE - 1, sy + 1, -1, 1],
      [sx + 1, sy + TILE - 1, 1, -1],
      [sx + TILE - 1, sy + TILE - 1, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      g.beginPath();
      g.moveTo(cx + dx * len, cy);
      g.lineTo(cx, cy);
      g.lineTo(cx, cy + dy * len);
      g.stroke();
    }
  }

  function drawShardPips(game, x, y) {
    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const filled = i < game.run.shards;
      const cx = x + i * 20;
      g.beginPath();
      g.moveTo(cx, y - 6);
      g.lineTo(cx + 6, y);
      g.lineTo(cx, y + 6);
      g.lineTo(cx - 6, y);
      g.closePath();
      if (filled) {
        g.fillStyle = PALETTE.glass;
        g.fill();
      } else {
        g.strokeStyle = 'rgba(240, 236, 220, 0.35)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
  }

  function drawHud(game) {
    const { run } = game;

    // Integrity panel
    g.fillStyle = 'rgba(12, 16, 32, 0.62)';
    rounded(g, 24, 22, 304, 106, 14);
    g.fill();
    g.strokeStyle = 'rgba(247, 236, 216, 0.14)';
    g.lineWidth = 1;
    g.stroke();

    g.fillStyle = 'rgba(247, 236, 216, 0.66)';
    g.font = `600 11px ${FONT}`;
    g.textAlign = 'left';
    spaced(g, 'ISLAND INTEGRITY', 42, 47, 2.2);

    g.fillStyle = integrityColor(run.integrity);
    g.font = `700 27px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(`${Math.ceil(run.integrity)}%`, 310, 52);

    g.fillStyle = 'rgba(247, 236, 216, 0.12)';
    rounded(g, 42, 62, 268, 12, 6);
    g.fill();
    const fill = 268 * Math.max(0, Math.min(1, run.integrity / 100));
    if (fill > 1) {
      g.fillStyle = integrityColor(run.integrity);
      rounded(g, 42, 62, fill, 12, 6);
      g.fill();
    }
    g.fillStyle = 'rgba(12, 16, 32, 0.4)';
    for (let i = 1; i < 4; i += 1) g.fillRect(42 + (268 / 4) * i, 62, 1, 12);

    g.fillStyle = 'rgba(247, 236, 216, 0.55)';
    g.font = `600 10px ${FONT}`;
    g.textAlign = 'left';
    spaced(g, 'SKYGLASS', 42, 104, 1.6);
    drawShardPips(game, 133, 100);
    g.fillStyle = 'rgba(247, 236, 216, 0.8)';
    g.font = `600 12px ${MONO}`;
    g.textAlign = 'left';
    g.fillText(`${run.shards} / ${SHARD_COUNT}`, 240, 105);

    // Clock and tally
    g.fillStyle = 'rgba(12, 16, 32, 0.62)';
    rounded(g, VIEW.width - 236, 22, 212, 72, 14);
    g.fill();
    g.strokeStyle = 'rgba(247, 236, 216, 0.14)';
    g.stroke();
    g.fillStyle = PALETTE.paper;
    g.font = `600 26px ${MONO}`;
    g.textAlign = 'right';
    g.fillText(formatTime(run.time), VIEW.width - 44, 54);
    g.fillStyle = 'rgba(247, 236, 216, 0.55)';
    g.font = `500 10px ${FONT}`;
    g.fillText(`${run.dug} dug · ${run.placed} placed · ${run.crumbled} to the void`, VIEW.width - 44, 78);

    drawHotbar(game);

    // The objective line, kept above the hotbar.
    g.textAlign = 'center';
    g.fillStyle = 'rgba(247, 236, 216, 0.62)';
    g.font = `500 13px ${FONT}`;
    g.fillText('Mine the plate, build outward to hold the rim, and gather every skyglass shard.', VIEW.width / 2, VIEW.height - 124);

    if (run.message && run.messageTime > 0) {
      const alpha = Math.min(1, run.messageTime * 2);
      g.globalAlpha = alpha;
      g.fillStyle = 'rgba(12, 16, 32, 0.7)';
      g.font = `600 15px ${FONT}`;
      const width = g.measureText(run.message).width + 34;
      rounded(g, VIEW.width / 2 - width / 2, 132, width, 34, 17);
      g.fill();
      g.fillStyle = PALETTE.paper;
      g.textAlign = 'center';
      g.fillText(run.message, VIEW.width / 2, 154);
      g.globalAlpha = 1;
    }
  }

  function drawHotbar(game) {
    const { run } = game;
    const cardW = 86;
    const cardH = 92;
    const gap = 10;
    const total = HOTBAR.length * cardW + (HOTBAR.length - 1) * gap;
    const x0 = VIEW.width / 2 - total / 2;
    const y = VIEW.height - cardH - 18;

    HOTBAR.forEach((id, i) => {
      const x = x0 + i * (cardW + gap);
      const selected = i === run.slot;
      const lift = selected ? 6 : 0;
      g.fillStyle = selected ? 'rgba(24, 30, 52, 0.9)' : 'rgba(12, 16, 32, 0.66)';
      rounded(g, x, y - lift, cardW, cardH, 12);
      g.fill();
      g.strokeStyle = selected ? PALETTE.coral : 'rgba(247, 236, 216, 0.14)';
      g.lineWidth = selected ? 2 : 1;
      g.stroke();

      // A block chip in the block's own paint
      const bx = x + cardW / 2 - 17;
      const by = y - lift + 13;
      g.fillStyle = BLOCKS[id].color;
      rounded(g, bx, by, 34, 34, 4);
      g.fill();
      g.fillStyle = BLOCKS[id].edge;
      g.fillRect(bx + 2, by + 2, 30, 3);
      g.fillStyle = 'rgba(18, 16, 34, 0.22)';
      g.fillRect(bx + 3, by + 30, 28, 3);

      g.textAlign = 'center';
      g.fillStyle = PALETTE.paper;
      g.font = `600 12px ${FONT}`;
      g.fillText(BLOCKS[id].name, x + cardW / 2, by + 52);
      g.fillStyle = run.carried[id] > 0 ? 'rgba(247, 236, 216, 0.75)' : PALETTE.danger;
      g.font = `600 13px ${MONO}`;
      g.fillText(String(run.carried[id]), x + cardW / 2, by + 68);

      g.fillStyle = 'rgba(247, 236, 216, 0.35)';
      g.font = `600 9px ${MONO}`;
      g.textAlign = 'left';
      g.fillText(String(i + 1), x + 8, y - lift + 13);
    });
  }

  function panel(lines, width, centerY) {
    g.fillStyle = 'rgba(10, 13, 26, 0.72)';
    rounded(g, VIEW.width / 2 - width / 2, centerY, width, lines.height, 18);
    g.fill();
    g.strokeStyle = 'rgba(247, 236, 216, 0.16)';
    g.lineWidth = 1;
    g.stroke();
    lines.items(g, VIEW.width / 2, centerY);
  }

  function drawTitle(game, best) {
    const top = g.createLinearGradient(0, 0, 0, 500);
    top.addColorStop(0, 'rgba(9, 12, 26, 0.9)');
    top.addColorStop(0.55, 'rgba(9, 12, 26, 0.62)');
    top.addColorStop(1, 'rgba(9, 12, 26, 0)');
    g.fillStyle = top;
    g.fillRect(0, 0, VIEW.width, 500);
    const bottom = g.createLinearGradient(0, 470, 0, VIEW.height);
    bottom.addColorStop(0, 'rgba(9, 12, 26, 0)');
    bottom.addColorStop(0.45, 'rgba(9, 12, 26, 0.55)');
    bottom.addColorStop(1, 'rgba(9, 12, 26, 0.92)');
    g.fillStyle = bottom;
    g.fillRect(0, 470, VIEW.width, VIEW.height - 470);

    g.textAlign = 'center';
    g.fillStyle = PALETTE.amber;
    g.font = `600 12px ${FONT}`;
    spaced(g, 'A FLOATING-ISLAND SANDBOX WITH A SHORT TEMPER', VIEW.width / 2, 74, 3.2, 'center');

    g.fillStyle = PALETTE.paper;
    g.font = `800 76px ${FONT}`;
    spaced(g, 'CRUMBLE ISLES', VIEW.width / 2, 160, 6, 'center');

    g.fillStyle = PALETTE.coral;
    g.fillRect(VIEW.width / 2 - 60, 178, 120, 3);

    g.fillStyle = 'rgba(247, 236, 216, 0.9)';
    g.font = `500 18px ${FONT}`;
    g.fillText('The rim gives way. Build outward. Gather the skyglass.', VIEW.width / 2, 214);
    g.fillStyle = 'rgba(247, 236, 216, 0.6)';
    g.font = `500 14px ${FONT}`;
    g.fillText('Mine the plate and place blocks to anchor its edge, or watch it wear away into the void.', VIEW.width / 2, 244);
    g.fillText('Find all five shards to steady the isle for good. Fall, or lose all integrity, and it is over.', VIEW.width / 2, 266);

    const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 380);
    g.globalAlpha = pulse;
    g.fillStyle = PALETTE.paper;
    g.font = `700 21px ${FONT}`;
    spaced(g, 'PRESS SPACE TO STEP ONTO THE ISLE', VIEW.width / 2, 340, 3, 'center');
    g.globalAlpha = 1;

    g.fillStyle = 'rgba(247, 236, 216, 0.55)';
    g.font = `500 13px ${FONT}`;
    g.fillText('A / D  walk     W or Space  jump     Left click  mine     Right click  place     1–3  pick a block     P  pause     R  restart', VIEW.width / 2, 376);
    g.fillText('Every block you place lifts integrity. Skyglass lifts it more.', VIEW.width / 2, 398);

    if (best > 0) {
      g.fillStyle = PALETTE.amber;
      g.font = `600 13px ${MONO}`;
      g.fillText(`best crossing  ${formatTime(best)}`, VIEW.width / 2, 430);
    }
  }

  function drawWin(game, best) {
    g.fillStyle = 'rgba(9, 12, 26, 0.62)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(
      {
        height: 320,
        items: (ctx, cx, cy) => {
          ctx.textAlign = 'center';
          ctx.fillStyle = PALETTE.mint;
          ctx.font = `600 13px ${FONT}`;
          spaced(ctx, 'THE ISLE STILL HOLDS', cx, cy + 52, 4, 'center');
          ctx.fillStyle = PALETTE.paper;
          ctx.font = `800 62px ${FONT}`;
          ctx.fillText('All five shards', cx, cy + 126);
          ctx.fillStyle = 'rgba(247, 236, 216, 0.8)';
          ctx.font = `500 20px ${MONO}`;
          ctx.fillText(`${formatTime(game.run.time)}   ·   ${game.run.integrity}% integrity   ·   ${game.run.placed} blocks placed`, cx, cy + 174);
          ctx.fillStyle = 'rgba(247, 236, 216, 0.6)';
          ctx.font = `500 15px ${FONT}`;
          ctx.fillText(`${game.run.crumbled} blocks were lost to the rim on the way.`, cx, cy + 208);
          if (best > 0) {
            ctx.fillStyle = PALETTE.amber;
            ctx.font = `600 14px ${MONO}`;
            ctx.fillText(`best crossing ${formatTime(best)}`, cx, cy + 238);
          }
          ctx.fillStyle = PALETTE.paper;
          ctx.font = `600 17px ${FONT}`;
          ctx.fillText('Press Space to build another isle', cx, cy + 282);
        },
      },
      760,
      190,
    );
  }

  function drawLost(game) {
    g.fillStyle = 'rgba(9, 12, 26, 0.44)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(
      {
        height: 250,
        items: (ctx, cx, cy) => {
          ctx.textAlign = 'center';
          ctx.fillStyle = game.run.cause === 'void' ? PALETTE.glass : PALETTE.danger;
          ctx.font = `600 13px ${FONT}`;
          spaced(ctx, game.run.cause === 'void' ? 'THE QUIET BELOW' : 'THE RIM WON', cx, cy + 44, 4, 'center');
          ctx.fillStyle = PALETTE.paper;
          ctx.font = `800 48px ${FONT}`;
          ctx.fillText(game.run.cause === 'void' ? 'Into the void' : 'The isle let go', cx, cy + 102);
          ctx.fillStyle = 'rgba(247, 236, 216, 0.8)';
          ctx.font = `500 17px ${FONT}`;
          ctx.fillText(game.run.message, cx, cy + 136);
          ctx.fillStyle = 'rgba(247, 236, 216, 0.62)';
          ctx.font = `500 16px ${MONO}`;
          ctx.fillText(`${game.run.shards} / ${SHARD_COUNT} skyglass   ·   ${formatTime(game.run.time)}   ·   ${game.run.crumbled} blocks lost`, cx, cy + 172);
          ctx.fillStyle = PALETTE.paper;
          ctx.font = `600 17px ${FONT}`;
          ctx.fillText('Press Space to try another isle', cx, cy + 220);
        },
      },
      660,
      235,
    );
  }

  function drawPaused(game) {
    g.fillStyle = 'rgba(9, 12, 26, 0.45)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    g.fillStyle = PALETTE.paper;
    g.font = `800 48px ${FONT}`;
    g.fillText('Paused', VIEW.width / 2, 330);
    g.fillStyle = 'rgba(247, 236, 216, 0.7)';
    g.font = `500 16px ${FONT}`;
    g.fillText('The rim waits while you do. Press P to go on.', VIEW.width / 2, 368);
  }

  /** Paint the whole frame: sky, isle, crumbs, walker, aim, then the HUD or the screen's card. */
  function draw(game, mouse, best) {
    const time = performance.now() / 1000;
    const { run } = game;
    drawSky(game, time);
    drawWorld(game, time);
    drawDebris(game);
    drawWalker(game, time);
    if (run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawHud(game);
    } else if (run.mode === MODE_TITLE) {
      drawTitle(game, best);
    } else if (run.mode === MODE_PAUSED) {
      drawHud(game);
      drawPaused(game);
    } else if (run.mode === MODE_WON) {
      drawWin(game, best);
    } else if (run.mode === MODE_LOST) {
      drawLost(game);
    }

    // A vignette to sit the whole frame down.
    const vignette = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
    vignette.addColorStop(0, 'rgba(6, 8, 18, 0)');
    vignette.addColorStop(1, 'rgba(6, 8, 18, 0.42)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  return { draw };
}
