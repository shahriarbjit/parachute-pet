// A soft meow, made on the spot: a buzzing voice that goes up and down, through a mouth that opens (m-ee-a-ow). No sound file needed.
export const CALLS = { // the word in the bubble, seconds, and how high the voice is (Hz) at the start, the top and the end
  meow: { word: 'Meow!', secs: 0.62, voice: [430, 690, 400] },
  meww: { word: 'Meww!', secs: 0.72, voice: [460, 640, 430] },
  mew: { word: 'Mew?', secs: 0.36, voice: [520, 640, 760] },
  meoow: { word: 'Meoow!', secs: 0.88, voice: [400, 660, 330] },
};
const LOUD = 0.2; // 0 is silent, 1 is as loud as it goes
export function sing(ac, { secs, voice }, at = ac.currentTime + 0.02, tune = 1) {
  const end = at + secs, p = (f) => at + secs * f, out = ac.createGain(), buzz = ac.createOscillator(), wobble = ac.createOscillator(), depth = ac.createGain();
  buzz.type = 'sawtooth'; wobble.frequency.value = 7; depth.gain.value = 9; wobble.connect(depth).connect(buzz.frequency);
  buzz.frequency.setValueAtTime(voice[0] * tune, at); buzz.frequency.exponentialRampToValueAtTime(voice[1] * tune, p(0.38)); buzz.frequency.exponentialRampToValueAtTime(voice[2] * tune, end);
  const part = (type, q, loud, ...path) => { // one resonance of the mouth, moving through m, ee, a and ow
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = type; f.Q.value = q; g.gain.value = loud;
    f.frequency.setValueAtTime(path[0], at); path.slice(1).forEach((hz, i) => f.frequency.linearRampToValueAtTime(hz, p([0.16, 0.45, 1][i]))); buzz.connect(f).connect(g).connect(out);
  };
  part('lowpass', 0.7, 0.35, 350, 700, 900, 420); part('bandpass', 4, 1, 400, 900, 1250, 560); part('bandpass', 7, 0.8, 1100, 2500, 1900, 950); part('bandpass', 8, 0.25, 2600, 3500, 3200, 2500);
  out.gain.setValueAtTime(0.0001, at); out.gain.exponentialRampToValueAtTime(LOUD * 0.4, p(0.1)); out.gain.exponentialRampToValueAtTime(LOUD, p(0.32)); out.gain.setValueAtTime(LOUD, p(0.55)); out.gain.linearRampToValueAtTime(LOUD * 0.4, p(0.84)); out.gain.linearRampToValueAtTime(0, end);
  out.connect(ac.destination); for (const o of [buzz, wobble]) { o.start(at); o.stop(end + 0.03); }
  return buzz;
}
export function play(call) { const ac = new AudioContext(); sing(ac, call, undefined, 0.95 + Math.random() * 0.12).onended = () => ac.close(); } // the speaker is let go right after
