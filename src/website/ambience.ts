// Original synthesized ambient soundscape; starts only after explicit visitor opt-in.
export async function startAmbience(): Promise<() => void> {
  const AC = window.AudioContext ?? (window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if (!AC) throw new Error('Web Audio unavailable');
  const context = new AC();
  const bus = context.createGain();
  bus.gain.value = 0;
  bus.connect(context.destination);
  const low = context.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 850; low.connect(bus);
  const voices = [130.813, 196.0, 261.626, 329.628].map((frequency, i) => {
    const oscillator = context.createOscillator(); oscillator.type = 'sine'; oscillator.frequency.value = frequency;
    const gain = context.createGain(); gain.gain.value = 0.095 / (i + 1);
    oscillator.connect(gain).connect(low); oscillator.start(); return oscillator;
  });
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0); let previous = 0;
  for (let i = 0; i < samples.length; i++) { previous = (previous + (Math.random() * 2 - 1) * 0.02) / 1.02; samples[i] = previous * 2; }
  const air = context.createBufferSource(); air.buffer = buffer; air.loop = true;
  const airGain = context.createGain(); airGain.gain.value = 0.07; air.connect(airGain).connect(low); air.start();
  const refresh = () => bus.gain.setTargetAtTime(document.hidden ? 0 : 0.6, context.currentTime, 0.25);
  document.addEventListener('visibilitychange', refresh);
  try {await context.resume();if(context.state!=='running')throw new Error('Audio suspended');}catch(e){document.removeEventListener('visibilitychange',refresh);void context.close().catch(()=>{});throw e;} refresh();
  return () => { document.removeEventListener('visibilitychange', refresh); voices.forEach(v => v.stop()); air.stop(); void context.close().catch(() => {}); };
}
