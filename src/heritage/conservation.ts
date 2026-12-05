// Educational conservation model — NOT a scientific tool.
//
// The aim is to let players feel the trade-offs conservators talk about
// (stable humidity, limited light, crowd pressure) and see a painting respond.
// The curves and thresholds below are illustrative simplifications chosen for
// clarity; they are not validated conservation thresholds.

export interface Environment {
  /** Illuminance on the work, in lux. */
  lux: number;
  /** Relative humidity, %. */
  rh: number;
  /** Crowd density in the room, 0–100. */
  crowd: number;
}

export const DEFAULT_ENV: Environment = { lux: 150, rh: 50, crowd: 40 };
export const TARGET_RH = 50;

export interface Assessment {
  /** Humidity actually felt near the work once the crowd is counted. */
  effectiveRh: number;
  /** 0–1 stress contributions. */
  humidity: number;
  light: number;
  crowd: number;
  /** Combined 0–1 risk. */
  risk: number;
  level: 'stable' | 'watch' | 'at risk';
  /** Simulated condition change per year at these settings (negative = decline). */
  yearlyChange: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function assess(env: Environment, support: 'panel' | 'canvas'): Assessment {
  // A packed room adds moisture and warmth from breath and bodies (illustrative).
  const effectiveRh = env.rh + env.crowd * 0.08;
  const deviation = Math.abs(effectiveRh - TARGET_RH);
  // Wood panels are treated as more sensitive to humidity swings than canvas.
  const humiditySens = support === 'panel' ? 1.25 : 1;
  const humidity = clamp(Math.pow(deviation / 22, 1.6) * humiditySens);
  const light = clamp((env.lux - 50) / 300);
  const crowd = clamp((env.crowd - 50) / 50);
  const risk = clamp(humidity * 0.6 + light * 0.25 + crowd * 0.15);
  const level = risk < 0.2 ? 'stable' : risk < 0.5 ? 'watch' : 'at risk';
  const yearlyChange = -Math.round(risk * risk * 12 * 10) / 10;
  return { effectiveRh, humidity, light, crowd, risk, level, yearlyChange };
}

/** Projected simulated condition after `years` at a fixed environment. */
export function project(condition: number, env: Environment, support: 'panel' | 'canvas', years: number) {
  const { yearlyChange } = assess(env, support);
  return clamp(condition + yearlyChange * years, 0, 100);
}

/** CSS filter that makes a reproduction look tired as its simulated condition drops. */
export function conditionFilter(condition: number) {
  const wear = clamp((100 - condition) / 60);
  return `sepia(${(wear * 0.55).toFixed(2)}) saturate(${(1 - wear * 0.35).toFixed(2)}) brightness(${(1 - wear * 0.18).toFixed(2)}) contrast(${(1 - wear * 0.12).toFixed(2)})`;
}
