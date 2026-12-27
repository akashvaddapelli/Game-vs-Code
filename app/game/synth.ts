// Every sound in the game is generated here with the Web Audio API, so there are
// no audio files to download and nothing to license.

export type SoundName =
  | "tap" | "key" | "pop" | "wrong" | "almost" | "correct"
  | "doorOpen" | "doorClose" | "doorSlam" | "step" | "stomp" | "chair" | "page" | "chime"
  | "hmm" | "annoyed" | "happy" | "relieved" | "angry" | "scold"
  | "waiter" | "serve" | "tick" | "warning" | "fail" | "levelUp" | "fanfare" | "chew" | "star";

export function createSynth(ctx: BaseAudioContext, out: AudioNode) {
  // One second of white noise, reused for steps, doors, paper and the room.
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  // A volume envelope: quick fade in, smooth fade out (avoids clicks).
  const envelope = (t: number, dur: number, vol: number, to: AudioNode) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(to);
    return g;
  };

  const tone = (t: number, freq: number, dur: number, vol: number, type: OscillatorType = "sine", endFreq = freq) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    o.connect(envelope(t, dur, vol, out));
    o.start(t);
    o.stop(t + dur);
  };

  const noise = (t: number, dur: number, vol: number, type: BiquadFilterType, freq: number, endFreq = freq, q = 1) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    s.connect(f).connect(envelope(t, dur, vol, out));
    s.start(t);
    s.stop(t + dur);
  };

  // A cartoon voice: a buzzy tone shaped by two vowel-like filters.
  const voice = (t: number, from: number, to: number, dur: number, vol: number, vowel: [number, number] = [700, 1200]) => {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const env = envelope(t, dur, vol, out);
    for (const freq of vowel) {
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = 6;
      o.connect(f).connect(env);
    }
    o.start(t);
    o.stop(t + dur);
  };

  const notes = (t: number, freqs: number[], gap: number, dur: number, vol: number, type: OscillatorType = "triangle") =>
    freqs.forEach((f, i) => tone(t + i * gap, f, dur, vol, type));

  const sounds: Record<SoundName, (t: number) => void> = {
    tap: (t) => tone(t, 660, 0.07, 0.2, "triangle", 880),
    key: (t) => noise(t, 0.035, 0.12, "bandpass", 2500 + Math.random() * 900, 2000, 2),
    pop: (t) => tone(t, 420, 0.12, 0.3, "sine", 900),
    wrong: (t) => { tone(t, 220, 0.18, 0.18, "square", 180); tone(t + 0.18, 165, 0.28, 0.18, "square", 130); },
    almost: (t) => notes(t, [523, 494], 0.14, 0.2, 0.25),
    correct: (t) => notes(t, [659, 880, 1319], 0.08, 0.25, 0.28),
    doorOpen: (t) => {
      noise(t, 0.08, 0.3, "lowpass", 900);
      tone(t + 0.05, 180, 0.65, 0.05, "sawtooth", 420); // hinge creak
      notes(t + 0.55, [1568, 2093], 0.12, 0.5, 0.1, "sine"); // entry bell
    },
    doorClose: (t) => { tone(t, 120, 0.18, 0.4, "sine", 60); noise(t, 0.09, 0.25, "lowpass", 700); },
    doorSlam: (t) => { tone(t, 110, 0.4, 0.8, "sine", 40); noise(t, 0.3, 0.7, "lowpass", 1400, 200); },
    step: (t) => { noise(t, 0.08, 0.28, "lowpass", 600 + Math.random() * 200, 200); tone(t, 140, 0.06, 0.12, "sine", 80); },
    stomp: (t) => { noise(t, 0.12, 0.5, "lowpass", 800, 150); tone(t, 110, 0.1, 0.35, "sine", 55); },
    chair: (t) => { noise(t, 0.3, 0.22, "bandpass", 350, 700, 4); tone(t + 0.3, 130, 0.1, 0.25, "sine", 80); },
    page: (t) => { noise(t, 0.22, 0.18, "highpass", 1500, 5000); noise(t + 0.2, 0.12, 0.12, "highpass", 4000, 2000); },
    chime: (t) => notes(t, [784, 1047, 1319], 0.12, 0.5, 0.18, "sine"),
    hmm: (t) => voice(t, 260, 340, 0.55, 0.45, [350, 900]),
    annoyed: (t) => {
      voice(t, 300, 210, 0.3, 0.55, [500, 1000]);
      for (let i = 0; i < 4; i++) noise(t + 0.45 + i * 0.18, 0.04, 0.3, "bandpass", 1200, 900, 3); // finger taps
    },
    happy: (t) => { voice(t, 330, 440, 0.16, 0.45, [800, 1800]); voice(t + 0.18, 440, 620, 0.3, 0.45, [500, 2100]); },
    relieved: (t) => { noise(t, 0.5, 0.12, "bandpass", 1400, 500, 1); voice(t + 0.2, 370, 260, 0.45, 0.3, [600, 1100]); },
    angry: (t) => { voice(t, 340, 280, 0.2, 0.65); voice(t + 0.24, 320, 190, 0.45, 0.65, [650, 1100]); },
    scold: (t) => {
      // Low grumbling syllables, like a manager telling you off.
      [150, 175, 140, 165, 130, 180, 150, 110].forEach((f, i) =>
        voice(t + i * 0.19, f, f * 0.85, 0.16, 0.7, i % 2 ? [450, 900] : [700, 1150]),
      );
    },
    waiter: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.2, 0.07, 0.2, "lowpass", 700, 250); tone(t + 0.6, 2400, 0.15, 0.05); },
    serve: (t) => { tone(t, 1760, 0.8, 0.22); tone(t, 2637, 0.5, 0.07); },
    tick: (t) => tone(t, 1200, 0.05, 0.15, "square"),
    warning: (t) => notes(t, [880, 880, 880], 0.16, 0.1, 0.2, "square"),
    fail: (t) => notes(t, [392, 370, 349, 262], 0.28, 0.35, 0.25),
    levelUp: (t) => notes(t, [523, 659, 784, 1047], 0.11, 0.3, 0.25),
    chew: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.13, 0.06, 0.16, "bandpass", 900 - i * 80, 500, 2); },
    star: (t) => { tone(t, 1568, 0.25, 0.18); tone(t + 0.05, 2349, 0.3, 0.08); },
    fanfare: (t) => {
      notes(t, [523, 523, 523, 659, 784, 659, 784], 0.14, 0.22, 0.25);
      for (const f of [523, 659, 784, 1047]) tone(t + 1, f, 1.2, 0.14, "triangle");
    },
  };

  // Restaurant ambience: a plate or glass clinking now and then.
  const ambience = () => {
    const clinks = setInterval(() => {
      if (ctx.state !== "running" || Math.random() > 0.55) return;
      const f = 1800 + Math.random() * 1600;
      tone(ctx.currentTime, f, 0.25, 0.025);
      tone(ctx.currentTime + 0.07, f * 1.34, 0.2, 0.015);
    }, 2200);
    return () => clearInterval(clinks);
  };

  return { play: (name: SoundName, delay = 0) => sounds[name](ctx.currentTime + delay + 0.01), ambience };
}
