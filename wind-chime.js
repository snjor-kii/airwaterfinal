// Five hanging tubes. Each row describes contacts in a gust as [seconds, tube, force].
function createWindChime(context) {
  const tubes = [783.3, 881.2, 986.4, 1175.8, 1317.1];
  const gusts = [
    [[0, 0, 1], [.076, 3, .48], [.294, 1, .62], [.517, 3, .24]],
    [[0, 1, 1], [.124, 4, .58], [.172, 2, .39], [.44, 1, .26]],
    [[0, 3, .94], [.054, 0, .69], [.23, 4, .56], [.49, 1, .39], [.78, 3, .24]]
  ];
  // Frequency ratio, peak, time to decay by 60 dB. Close modes beat gently
  // in the tail. The higher bending modes ring only briefly after contact.
  const modes = [
    [1,      .052, 3.45],
    [1.0023, .014, 2.75],
    [2.745,  .027, 1.42],
    [2.753,  .009,  .81],
    [5.365,  .016,  .52],
    [8.85,   .007,  .16]
  ];
  const tap = context.createBuffer(1, Math.ceil(context.sampleRate * .009), context.sampleRate);
  const samples = tap.getChannelData(0);
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    const noise = Math.random() - .5;
    samples[i] = (noise - last) * .036 * (1 - i / samples.length) ** 3;
    last = noise;
  }

  const sources = new Set();
  function startSource(source, time) {
    source.onended = () => sources.delete(source);
    sources.add(source);
    source.start(time);
  }
  let output;
  function hush() {
    if (!output) return;
    const now = context.currentTime;
    output.gain.setValueAtTime(1, now);
    output.gain.linearRampToValueAtTime(0, now + .018);
    for (const source of sources) source.stop(now + .02);
    sources.clear();
    output = null;
  }
  function play(index) {
    if (context.state !== 'running') return;
    hush();
    output = context.createGain();
    output.connect(context.destination);
    const start = context.currentTime + .008;
    for (const [offset, tube, force] of gusts[index] || gusts[0]) {
      const t = start + offset;
      const voice = context.createGain();
      voice.gain.value = force;
      voice.connect(output);
      const click = context.createBufferSource();
      click.buffer = tap;
      click.connect(voice);
      startSource(click, t);
      for (const [ratio, peak, decay] of modes) {
        const hz = tubes[tube] * ratio;
        if (hz > Math.min(10000, context.sampleRate * .45)) continue;
        const osc = context.createOscillator();
        const env = context.createGain();
        const end = t + decay * Math.sqrt(tubes[0] / tubes[tube]);
        osc.frequency.value = hz;
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(peak, t + (ratio < 2 ? .003 : .001));
        env.gain.exponentialRampToValueAtTime(peak * .001, end);
        env.gain.linearRampToValueAtTime(0, end + .012);
        osc.connect(env);
        env.connect(voice);
        startSource(osc, t);
        osc.stop(end + .012);
      }
    }
  }
  return { play, hush };
}
