"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "../quarter-turn";
import "./theme-tip.css";

export type ThemeTipTheme = "light" | "dark";

export type ThemeTipHandle = {
  /** Switches to the other theme with the tip. Resolves when the move is over. */
  tip: () => Promise<void>;
  /** Sets a theme. Pass `{ animate: false }` to swap without the move. */
  setTheme: (theme: ThemeTipTheme, options?: { animate?: boolean }) => Promise<void>;
};

type ThemeTipContextValue = {
  theme: ThemeTipTheme;
  toggle: () => Promise<void>;
  setTheme: ThemeTipHandle["setTheme"];
  /** Register the element the block tips out of. Its bottom-right corner is the pivot. */
  pivotRef: (el: HTMLElement | null) => void;
  /** Register the accent dot that rides the pivot. Optional. */
  dotRef: (el: HTMLElement | null) => void;
};

const ThemeTipContext = createContext<ThemeTipContextValue | null>(null);

export function useThemeTip(): ThemeTipContextValue {
  const ctx = useContext(ThemeTipContext);
  if (!ctx) throw new Error("useThemeTip must be used inside <ThemeTip>.");
  return ctx;
}

export type ThemeTipProps = {
  theme?: ThemeTipTheme;
  defaultTheme?: ThemeTipTheme;
  /** Runs inside the view transition callback, so changes made here are part of the new snapshot. */
  onThemeChange?: (theme: ThemeTipTheme) => void;
  /** Length of the tip in ms. */
  duration?: number;
  /**
   * "document" tips through a View Transition, which pauses input on the whole
   * page while it runs. "local" plays the same tip on the scope alone, over a
   * frozen copy of the old theme, so the rest of the page stays interactive.
   */
  transition?: "document" | "local";
  /**
   * When true (with transition="document"), animates the viewport snapshot on
   * documentElement so sticky navbars and scrolled pages align pixel-for-pixel.
   */
  viewport?: boolean;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

const SCOPE_VT = "mb-tip";
const DOT_VT = "mb-tip-dot";
const SAMPLES = 32;
/** Share of the move spent morphing the rolled square into the whole scope. */
const MORPH_FROM = 0.78;

type StartVT = (update: () => void) => { ready: Promise<void>; finished: Promise<void> };

/** cubic-bezier(0.22, 1, 0.36, 1), the kit's ease-out, as a function of time. */
function easeOut(t: number) {
  const x1 = 0.22;
  const y1 = 1;
  const x2 = 0.36;
  const y2 = 1;
  const bez = (a: number, b: number, c: number, s: number) =>
    3 * a * (1 - s) * (1 - s) * s + 3 * b * (1 - s) * s * s + c * s * s * s;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bez(x1, x2, 1, mid) < t) lo = mid;
    else hi = mid;
  }
  return bez(y1, y2, 1, (lo + hi) / 2);
}

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/**
 * Clip-path keyframes for a square that starts on the pivot's toggle, tips 90°
 * counter-clockwise about the pivot corner while it grows, and in the last
 * stretch widens into the full scope so nothing is left uncovered.
 */
function buildClip(pivot: { x: number; y: number }, side: number, scope: { w: number; h: number }): Keyframe[] {
  const reach = Math.hypot(Math.max(pivot.x, scope.w - pivot.x), Math.max(pivot.y, scope.h - pivot.y));
  const growth = Math.max(1, reach / side);
  const base: Array<[number, number]> = [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, -1],
  ];
  // The quarter-turn lands on these scope corners, in the same winding order.
  const rect: Array<[number, number]> = [
    [scope.w, 0],
    [scope.w, scope.h],
    [0, scope.h],
    [0, 0],
  ];
  const frames: Keyframe[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const e = easeOut(t);
    const angle = (-Math.PI / 2) * e;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const size = side * Math.pow(growth, e);
    const m = smooth((t - MORPH_FROM) / (1 - MORPH_FROM));
    const pts = base.map(([bx, by], k) => {
      const x = pivot.x + size * (bx * cos - by * sin);
      const y = pivot.y + size * (bx * sin + by * cos);
      return `${(x + (rect[k][0] - x) * m).toFixed(1)}px ${(y + (rect[k][1] - y) * m).toFixed(1)}px`;
    });
    frames.push({ offset: t, clipPath: `polygon(${pts.join(",")})` });
  }
  return frames;
}

/** The tip without a View Transition: the old theme is a frozen clone under the scope while the new one clips in. */
async function tipLocally(
  scope: HTMLElement,
  pivotNode: HTMLElement | null,
  dot: HTMLElement | null,
  apply: () => void,
  duration: number,
) {
  const reduced = prefersReducedMotion();
  const sr = scope.getBoundingClientRect();
  const pr = (pivotNode ?? scope).getBoundingClientRect();
  const pivot = pivotNode ? { x: pr.right - sr.left, y: pr.bottom - sr.top } : { x: sr.width, y: 0 };
  const side = pivotNode ? Math.max(pr.width, pr.height) : 40;

  const ghost = scope.cloneNode(true) as HTMLElement;
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("inert", "");
  Object.assign(ghost.style, {
    position: "absolute",
    left: `${scope.offsetLeft}px`,
    top: `${scope.offsetTop}px`,
    width: `${scope.offsetWidth}px`,
    height: `${scope.offsetHeight}px`,
    margin: "0",
    pointerEvents: "none",
  });
  scope.before(ghost);
  apply();
  const anims: Animation[] = [];
  if (reduced) {
    anims.push(scope.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" }));
  } else {
    anims.push(scope.animate(buildClip(pivot, side, { w: sr.width, h: sr.height }), { duration, easing: "linear" }));
    if (dot) {
      anims.push(
        dot.animate([{ transform: "scale(1)" }, { transform: "scale(1.45)", offset: 0.4 }, { transform: "scale(1)" }], {
          duration: 320,
          delay: duration * 0.72,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }),
      );
    }
  }
  await Promise.all(anims.map((a) => a.finished.catch(() => undefined)));
  ghost.remove();
}

export const ThemeTip = forwardRef<ThemeTipHandle, ThemeTipProps>(function ThemeTip(
  {
    theme: themeProp,
    defaultTheme = "light",
    onThemeChange,
    duration = 700,
    transition = "document",
    viewport = false,
    as,
    className,
    style,
    children,
  },
  ref,
) {
  const Tag = (as ?? "div") as ElementType;
  const [inner, setInner] = useState<ThemeTipTheme>(defaultTheme);
  const theme = themeProp ?? inner;
  const themeRef = useRef(theme);
  const scopeRef = useRef<HTMLElement | null>(null);
  const pivotEl = useRef<HTMLElement | null>(null);
  const dotEl = useRef<HTMLElement | null>(null);
  const busy = useRef<Promise<void> | null>(null);
  const changeRef = useRef(onThemeChange);

  useEffect(() => {
    themeRef.current = theme;
    changeRef.current = onThemeChange;
  });

  const setTheme = useCallback<ThemeTipHandle["setTheme"]>(
    async (next, options) => {
      if (next === themeRef.current) return;
      const apply = () =>
        flushSync(() => {
          themeRef.current = next;
          setInner(next);
          changeRef.current?.(next);
        });

      const scope = scopeRef.current;
      if (transition === "local") {
        if (options?.animate === false || !scope || busy.current || typeof scope.animate !== "function") {
          apply();
          return;
        }
        const run = tipLocally(scope, pivotEl.current, dotEl.current, apply, duration);
        busy.current = run;
        await run;
        busy.current = null;
        return;
      }
      const startVT = (document as unknown as { startViewTransition?: StartVT }).startViewTransition;
      if (options?.animate === false || !scope || !startVT || busy.current) {
        apply();
        return;
      }

      const root = document.documentElement;
      const vtTarget = viewport ? root : scope;
      const reduced = prefersReducedMotion();
      const sr = viewport
        ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
        : scope.getBoundingClientRect();
      const pr = (pivotEl.current ?? scope).getBoundingClientRect();
      const pivot = pivotEl.current ? { x: pr.right - sr.left, y: pr.bottom - sr.top } : { x: sr.width, y: 0 };
      const side = pivotEl.current ? Math.max(pr.width, pr.height) : 40;

      vtTarget.style.setProperty("view-transition-name", SCOPE_VT);
      dotEl.current?.style.setProperty("view-transition-name", DOT_VT);
      root.dataset.tip = reduced ? "fade" : "tip";

      const run = (async () => {
        const vt = startVT.call(document, apply);
        const anims: Animation[] = [];
        try {
          await vt.ready;
          if (reduced) {
            const fade = root.animate([{ opacity: 0 }, { opacity: 1 }], {
              duration: 200,
              easing: "ease-out",
              fill: "forwards",
              pseudoElement: `::view-transition-new(${SCOPE_VT})`,
            });
            anims.push(fade);
          } else {
            const clip = root.animate(buildClip(pivot, side, { w: sr.width, h: sr.height }), {
              duration,
              easing: "linear",
              fill: "forwards",
              pseudoElement: `::view-transition-new(${SCOPE_VT})`,
            });
            const pop = root.animate(
              [{ transform: "scale(1)" }, { transform: "scale(1.45)", offset: 0.4 }, { transform: "scale(1)" }],
              {
                duration: 320,
                delay: duration * 0.72,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                fill: "backwards",
                pseudoElement: `::view-transition-new(${DOT_VT})`,
              },
            );
            anims.push(clip, pop);
          }
        } catch {
          // The transition was skipped; the theme has already been applied.
        }
        await vt.finished.catch(() => undefined);
        // A finished fill: forwards animation stays on the root, and the next wipe would stack on it.
        anims.forEach((a) => a.cancel());
      })();

      busy.current = run;
      await run;
      busy.current = null;
      delete root.dataset.tip;
      vtTarget.style.removeProperty("view-transition-name");
      dotEl.current?.style.removeProperty("view-transition-name");
    },
    [duration, transition, viewport],
  );

  const toggle = useCallback(() => setTheme(themeRef.current === "dark" ? "light" : "dark"), [setTheme]);

  useImperativeHandle(ref, () => ({ tip: toggle, setTheme }), [toggle, setTheme]);

  const pivotRef = useCallback((el: HTMLElement | null) => {
    pivotEl.current = el;
  }, []);
  const dotRef = useCallback((el: HTMLElement | null) => {
    dotEl.current = el;
  }, []);

  const ctx = useMemo<ThemeTipContextValue>(
    () => ({ theme, toggle, setTheme, pivotRef, dotRef }),
    [theme, toggle, setTheme, pivotRef, dotRef],
  );

  return (
    <ThemeTipContext.Provider value={ctx}>
      <Tag
        ref={(el: HTMLElement | null) => {
          scopeRef.current = el;
        }}
        className={["tip-scope", className].filter(Boolean).join(" ")}
        style={style}
        data-theme={theme}
      >
        {children}
      </Tag>
    </ThemeTipContext.Provider>
  );
});

/** A square toggle whose bottom-right corner, marked by the accent dot, is the pivot the block tips about. */
export function ThemeTipToggle({ label = "Dark theme", className }: { label?: string; className?: string }) {
  const { theme, toggle, pivotRef, dotRef } = useThemeTip();
  return (
    <button
      ref={pivotRef}
      type="button"
      role="switch"
      aria-checked={theme === "dark"}
      aria-label={label}
      className={["tip-toggle", className].filter(Boolean).join(" ")}
      onClick={() => void toggle()}
    >
      <svg
        className="tip-icon tip-sun"
        viewBox="0 0 24 24"
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
      </svg>
      <svg
        className="tip-icon tip-moon"
        viewBox="0 0 24 24"
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 14.2A8 8 0 1 1 9.8 4 6.5 6.5 0 0 0 20 14.2Z" />
      </svg>
      <span ref={dotRef} className="tip-dot" aria-hidden />
    </button>
  );
}
