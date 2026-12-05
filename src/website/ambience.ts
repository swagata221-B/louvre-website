// Original synthesized ambient soundscape; starts only after explicit visitor opt-in.
export function startAmbience(): () => void {
  const AC = window.AudioContext;
  if (!AC) return () => {};
  const context = new AC();
  const bus = context.createGain();
  bus.gain.value = 0;
  bus.connect(context.destination);
  const low = context.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 450; low.connect(bus);
  const voices = [65.406, 97.999, 130.813, 164.814].map((frequency, i) => {
    const oscillator = context.createOscillator(); oscillator.type = 'sine'; oscillator.frequency.value = frequency;
    const gain = context.createGain(); gain.gain.value = 0.035 / (i + 1);
    oscillator.connect(gain).connect(low); oscillator.start(); return oscillator;
  });
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0); let previous = 0;
  for (let i = 0; i < samples.length; i++) { previous = (previous + (Math.random() * 2 - 1) * 0.02) / 1.02; samples[i] = previous * 2; }
  const air = context.createBufferSource(); air.buffer = buffer; air.loop = true;
  const airGain = context.createGain(); airGain.gain.value = 0.07; air.connect(airGain).connect(low); air.start();
  const refresh = () => bus.gain.setTargetAtTime(document.hidden ? 0 : 0.6, context.currentTime, 0.25);
  document.addEventListener('visibilitychange', refresh);
  void context.resume().catch(() => {}); refresh();
  return () => { document.removeEventListener('visibilitychange', refresh); voices.forEach(v => v.stop()); air.stop(); void context.close().catch(() => {}); };
}
