// WebAudio synth sounds, all made from oscillators and a little noise: a dull thunk for digging, a
// soft wooden tap for placing, a low crumbling rumble at the rim, a rising chime for skyglass, and
// the sting for losing or holding the isle. No files, no network.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate * 0.4);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function tone({ freq, to = freq, dur = 0.12, type = 'sine', gain = 0.3, delay = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + dur);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(amp).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  function noise({ dur = 0.2, cutoff = 900, gain = 0.25, delay = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.3), at + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(amp).connect(master);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  /** Play the sound named by a game event. */
  function play(name) {
    switch (name) {
      case 'dig':
        noise({ dur: 0.13, cutoff: 700, gain: 0.3 });
        tone({ freq: 190, to: 90, dur: 0.09, type: 'triangle', gain: 0.16 });
        break;
      case 'place':
        tone({ freq: 320, to: 210, dur: 0.1, type: 'triangle', gain: 0.26 });
        noise({ dur: 0.06, cutoff: 1600, gain: 0.1 });
        break;
      case 'crumble':
        noise({ dur: 0.34, cutoff: 420, gain: 0.3 });
        tone({ freq: 84, to: 48, dur: 0.3, type: 'sine', gain: 0.22 });
        break;
      case 'shard':
        [660, 990, 1320].forEach((freq, i) => tone({ freq, dur: 0.5, type: 'sine', gain: 0.2, delay: i * 0.07 }));
        break;
      case 'start':
        [330, 440, 550].forEach((freq, i) => tone({ freq, dur: 0.22, type: 'triangle', gain: 0.16, delay: i * 0.06 }));
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((freq, i) => tone({ freq, dur: 0.7, type: 'triangle', gain: 0.17, delay: i * 0.09 }));
        break;
      case 'lose':
        tone({ freq: 240, to: 70, dur: 0.9, type: 'sawtooth', gain: 0.18 });
        noise({ dur: 1, cutoff: 300, gain: 0.22, delay: 0.1 });
        break;
      case 'warn':
        tone({ freq: 520, to: 430, dur: 0.16, type: 'square', gain: 0.09 });
        break;
      default:
        break;
    }
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  return { play, resume };
}
