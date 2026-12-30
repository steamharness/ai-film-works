// A local, sample-accurate score. No recordings, downloads or external synthesis.
export function score(style, seconds) {
  const rate = 44100;
  const frames = seconds * rate;
  const wav = Buffer.alloc(44 + 2 * frames);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(2 * rate, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(frames * 2, 40);
  const notes = new Float32Array(frames);
  const tau = 2 * Math.PI;
  function tone(start, hz, duration, gain, rise, kind = 'bell') {
    const offset = Math.floor(start * rate);
    for (let i = 0; i < duration * rate && offset + i < frames; i++) {
      const t = i / rate, phase = tau * hz * t;
      const env = Math.min(1, t / rise) * Math.pow(1 - t / duration, kind === 'pad' ? 1.2 : 3);
      const sample = kind === 'kick' ? Math.sin(phase + 11 * (1 - Math.exp(-t * 40)))
        : kind === 'pad' ? Math.sin(phase) + 0.42 * Math.sin(phase * 1.003) + 0.12 * Math.sin(phase * 2)
        : Math.sin(phase) + 0.34 * Math.sin(phase * 2.001) + 0.1 * Math.sin(phase * 4.01);
      notes[offset + i] += sample * env * gain;
    }
  }
  const beatCount = Math.max(1, Math.round(seconds / 3 / ({cinema: 1.12, fluid: 0.53, pulse: 0.44}[style])));
  const step = seconds / 3 / beatCount;
  const chords = [[146.83, 220, 277.18, 329.63], [110, 164.81, 220, 293.66], [130.81, 196, 246.94, 329.63]];
  const offsets = [0, 1, 2, 3, 2, 1, 3, 1];
  chords.forEach((chord, i) => {
    const at = i * seconds / 3;
    chord.forEach((hz, index) => tone(at, hz, seconds / 3 + 1.3, index === 0 ? .16 : .07, .45, 'pad'));
    for (let j = 0; j < beatCount; j++) {
      const t = at + step * j;
      const hz = chord[offsets[(j + i) % 8]];
      tone(t + .04, hz * 2, style === 'cinema' ? 3.1 : 1.1, .19, .012);
      tone(t + step * .75, hz * 2, 1.35, .05, .04);
      if (style !== 'cinema') tone(t, 61, .35, style === 'pulse' ? .42 : .13, .007, 'kick');
      if (style === 'pulse') {
        tone(t + step / 2, chord[0] / 2, .22, .32, .008);
        tone(t + step * .75, hz * 4, .11, .05, .002);
      }
    }
  });
  for (let i = 0; i < frames; i++) {
    const fade = Math.min(1, (frames - i) / rate / .56, i / rate * 25);
    wav.writeInt16LE(Math.round(Math.tanh(notes[i] * 1.2) * fade * 28000), 44 + i * 2);
  }
  return wav;
}
