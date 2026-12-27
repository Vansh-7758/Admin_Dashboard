/* The quarter-turn engine: a square rolls over its leading bottom corner in 90°
   steps. Shared by the components built on the Pivot idea. It only produces
   keyframes; the caller owns the elements and plays them with WAAPI. */

export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type RollOptions = {
  /** Resting cell the square starts on. */
  from: number;
  /** Cell it lands on. */
  to: number;
  /** Side of the square, which is also the distance of one step, in px. */
  size: number;
  /** Duration of one 90° step. */
  stepMs: number;
  /** Height of the hop on jumps of two or more steps, in px. */
  arc?: number;
  /** Time the square takes to settle back after landing. */
  settleMs?: number;
  /** Degrees the landing overshoots before settling back. */
  overshoot?: number;
};

export type Roll = {
  /** Total duration, including the settle. */
  duration: number;
  /** When the last step lands (the dot pops here). */
  landMs: number;
  direction: 1 | -1;
  /** Keyframes for the square. */
  square: Keyframe[];
  /** Counter-keyframes for a child layer that must stay still while the square turns. */
  counter: Keyframe[];
};

const move = (x: number, y: number, px: number, py: number, deg: number) =>
  `translate(${x}px, ${y}px) translate(${px}px, ${py}px) rotate(${deg}deg) translate(${-px}px, ${-py}px)`;
const unmove = (x: number, y: number, px: number, py: number, deg: number) =>
  `translate(${px}px, ${py}px) rotate(${-deg}deg) translate(${-px}px, ${-py}px) translate(${-x}px, ${-y}px)`;

/**
 * The first step eases in from rest and ends at RAMP times its own average
 * speed. Its curve starts flat and its end tangent has slope RAMP, so handing
 * over to the constant-speed steps that follow has no velocity spike or drop.
 * The later steps share the remaining time evenly to run at exactly that speed.
 */
const RAMP = 1.6;
const FIRST_STEP = `cubic-bezier(0.3, 0, 0.6, ${(1 - RAMP * 0.4).toFixed(2)})`;
const SETTLE = "cubic-bezier(0.2, 0.9, 0.3, 1)";

/**
 * Keyframes for a square rolling from one cell to another. Every step is a 90°
 * turn about the leading bottom corner; the square looks the same before and
 * after a step, so each step restarts at the next cell with no rotation (two
 * keyframes share an offset to make that jump invisible).
 */
export function buildRoll({ from, to, size, stepMs, arc = 6, settleMs = 400, overshoot = 2 }: RollOptions): Roll {
  const n = Math.abs(to - from);
  const dir: 1 | -1 = to > from ? 1 : -1;
  const px = dir > 0 ? size : 0;
  const py = size;
  const duration = n * stepMs + settleMs;
  const hop = n > 1 ? arc : 0;
  const square: Keyframe[] = [];
  const counter: Keyframe[] = [];
  const add = (offset: number, x: number, y: number, deg: number, easing: string) => {
    square.push({ offset, transform: move(x, y, px, py, deg), easing });
    counter.push({ offset, transform: unmove(x, y, px, py, deg), easing });
  };

  // Step lengths in degrees (the last one runs on into the overshoot), then
  // their durations: the first takes RAMP times the time of an equal step at
  // the cruising speed, the rest move at that speed, and together they land at n * stepMs.
  const degs = Array.from({ length: n }, (_, k) => (k === n - 1 ? 90 + overshoot : 90));
  const weights = degs.map((d, k) => (k === 0 ? RAMP : 1) * d);
  const total = weights.reduce((s, w) => s + w, 0);
  const landMs = n * stepMs;

  let x = from * size;
  let t = 0;
  for (let k = 0; k < n; k++) {
    x = (from + dir * k) * size;
    const last = k === n - 1;
    const easing = k === 0 ? FIRST_STEP : "linear";
    const end = last ? landMs : t + (landMs * weights[k]) / total;
    add(t / duration, x, -hop * Math.sin((Math.PI * k) / n), 0, easing);
    add(end / duration, x, -hop * Math.sin((Math.PI * (k + 1)) / n), dir * degs[k], last ? SETTLE : "linear");
    t = end;
  }
  add(1, x, 0, dir * 90, "linear");

  return { duration, landMs, direction: dir, square, counter };
}
