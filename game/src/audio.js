// Sound, synthesized live with WebAudio — no audio files, no network.
// A thunk for the axe, a pop for a pickup, a low growl for the wolves,
// crackle when a fire is near. Mute with M; the game plays fine silent.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensureContext() {
    if (!ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        ctx = new Ctor();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // One oscillator blip: a tone that slides down and fades out.
  function tone(c, dest, t, freq, dur, type, vol, slideTo) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A short burst of filtered noise, fading out.
  function noiseBurst(c, dest, t, dur, vol, cutoff) {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 1200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(dest);
    src.start(t);
  }

  // A named sound. x/y place it left or right in the stereo field.
  function play(name, x) {
    if (muted) return;
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime;
    const pan = x === undefined ? 0 : Math.max(-0.8, Math.min(0.8, (x - 640) / 900));
    let dest = c.destination;
    if (c.createStereoPanner) {
      const panner = c.createStereoPanner();
      panner.pan.value = pan;
      panner.connect(c.destination);
      dest = panner;
    }
    switch (name) {
      case 'chop': tone(c, dest, t, 140, 0.09, 'triangle', 0.25, 70); noiseBurst(c, dest, t, 0.06, 0.12, 900); break;
      case 'mine': tone(c, dest, t, 320, 0.07, 'square', 0.1, 180); noiseBurst(c, dest, t, 0.05, 0.1, 2400); break;
      case 'thud': tone(c, dest, t, 90, 0.1, 'sine', 0.18, 50); break;
      case 'fell': noiseBurst(c, dest, t, 0.35, 0.2, 500); tone(c, dest, t, 70, 0.3, 'sine', 0.2, 40); break;
      case 'break': noiseBurst(c, dest, t, 0.25, 0.18, 1800); break;
      case 'pickup': tone(c, dest, t, 660, 0.08, 'sine', 0.16, 990); break;
      case 'hit': tone(c, dest, t, 200, 0.08, 'sawtooth', 0.14, 90); noiseBurst(c, dest, t, 0.05, 0.1, 1400); break;
      case 'hurt': tone(c, dest, t, 160, 0.25, 'sawtooth', 0.22, 60); break;
      case 'growl': tone(c, dest, t, 65, 0.7, 'sawtooth', 0.1, 48); tone(c, dest, t, 98, 0.6, 'square', 0.05, 70); break;
      case 'wolfDown': tone(c, dest, t, 220, 0.3, 'triangle', 0.16, 55); break;
      case 'hunt': tone(c, dest, t, 520, 0.1, 'sine', 0.14, 780); break;
      case 'eat': tone(c, dest, t, 440, 0.07, 'sine', 0.12, 520); tone(c, dest, t, 520, 0.07, 'sine', 0.1, 620); break;
      case 'craft': tone(c, dest, t, 523, 0.09, 'sine', 0.14); tone(c, dest, t, 784, 0.12, 'sine', 0.12); break;
      case 'build': noiseBurst(c, dest, t, 0.3, 0.16, 700); tone(c, dest, t, 180, 0.2, 'triangle', 0.14, 120); break;
      case 'fire': noiseBurst(c, dest, t, 0.5, 0.14, 800); tone(c, dest, t, 90, 0.4, 'sine', 0.12, 60); break;
      case 'beacon': tone(c, dest, t, 392, 0.2, 'sine', 0.16); tone(c, dest, t, 523, 0.2, 'sine', 0.16); tone(c, dest, t, 659, 0.35, 'sine', 0.16); break;
      case 'deny': tone(c, dest, t, 140, 0.12, 'square', 0.1, 110); break;
      case 'swing': noiseBurst(c, dest, t, 0.08, 0.05, 2000); break;
      case 'roll': noiseBurst(c, dest, t, 0.12, 0.07, 600); break;
      case 'death': tone(c, dest, t, 220, 0.8, 'sawtooth', 0.18, 40); tone(c, dest, t, 110, 1, 'sine', 0.16, 30); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(c, dest, c.currentTime, f, 0.25, 'sine', 0.15), i * 140)); break;
      default: break;
    }
  }

  function stopCrackle() {
    if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; }
  }

  const audio = {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted) stopCrackle();
      return muted;
    },
    ensure: ensureContext,
    play,
    // A soft fire crackle loop while a lit campfire is near.
    setNearFire(near) {
      if (muted || !near) {
        stopCrackle();
        return;
      }
      if (crackleTimer) return;
      crackleTimer = setInterval(() => {
        if (Math.random() < 0.6) play('fire');
      }, 900);
    },
  };
  return audio;
}
