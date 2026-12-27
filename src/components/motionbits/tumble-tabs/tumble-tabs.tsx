"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { EASE_OUT, buildRoll, prefersReducedMotion } from "../quarter-turn";
import "./tumble-tabs.css";

export type TumbleTab = {
  id: string;
  label: ReactNode;
  /** Content shown under the tabs while this tab is selected. */
  panel?: ReactNode;
};

export type TumbleTabsHandle = {
  /** Select a tab from code. `seekMs` starts the roll that far into its motion. */
  select: (id: string, options?: { seekMs?: number }) => void;
  /** Jump to a tab with no motion. */
  reset: (id: string) => void;
};

export type TumbleTabsProps = {
  tabs: TumbleTab[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** Side of each square tab, in px. It shrinks to fit narrow containers. */
  size?: number;
  /** Duration of one 90° step, in ms. */
  stepMs?: number;
  /** Height of the hop on jumps of two or more steps, in px. */
  arc?: number;
  /** How far the panel tips in, in degrees. */
  panelTilt?: number;
  "aria-label"?: string;
  className?: string;
};

const POP_MS = 300;
const RING_MS = 560;
const PANEL_MS = 420;
/** The incoming panel is opaque by this share of PANEL_MS; the outgoing one is gone by then. */
const PANEL_SOLID = 0.4;
const FADE_MS = 150;

/**
 * A tab control whose indicator is a square that tumbles corner over corner to
 * the chosen tab, inverting each label as it rolls over it. Plain WAAPI and CSS.
 */
export const TumbleTabs = forwardRef<TumbleTabsHandle, TumbleTabsProps>(function TumbleTabs(
  {
    tabs,
    value,
    defaultValue,
    onValueChange,
    size = 72,
    stepMs = 110,
    arc = 6,
    panelTilt = 3,
    "aria-label": ariaLabel,
    className,
  },
  ref,
) {
  const uid = useId();
  const count = tabs.length;
  const indexOf = useCallback((id: string | undefined) => Math.max(0, tabs.findIndex((t) => t.id === id)), [tabs]);

  const [inner, setInner] = useState(() => indexOf(defaultValue));
  const active = value !== undefined ? indexOf(value) : inner;
  // Where the square physically rests, where the dot sits, and which panel shows.
  const [rest, setRest] = useState(active);
  const [dot, setDot] = useState(active);
  const [shown, setShown] = useState(active);

  const squareRef = useRef<HTMLSpanElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const restRef = useRef(active);
  const runningRef = useRef(false);
  const queuedRef = useRef<number | null>(null);
  const seekRef = useRef(0);
  const animsRef = useRef<Animation[]>([]);

  const cancelAll = useCallback(() => {
    animsRef.current.forEach((a) => {
      a.onfinish = null;
      a.cancel();
    });
    animsRef.current = [];
    runningRef.current = false;
    queuedRef.current = null;
  }, []);

  const run = useCallback(
    (to: number) => {
      const square = squareRef.current;
      const counter = counterRef.current;
      const dotEl = dotRef.current;
      if (!square || !counter || !dotEl) return;
      const from = restRef.current;
      const reduce = prefersReducedMotion();
      const seek = seekRef.current;
      seekRef.current = 0;
      const outgoing = panelRefs.current[from];
      const incoming = panelRefs.current[to];
      const dir = to > from ? 1 : -1;
      const anims: Animation[] = [];
      animsRef.current = anims;
      runningRef.current = true;
      setDot(to);

      // Ends the move: commits the resting state, clears every animation, then
      // plays the most recent request that arrived while this one was running.
      const finish = () => {
        restRef.current = to;
        flushSync(() => {
          setRest(to);
          setShown(to);
        });
        anims.forEach((a) => {
          a.onfinish = null;
          a.cancel();
        });
        animsRef.current = [];
        runningRef.current = false;
        const next = queuedRef.current;
        queuedRef.current = null;
        if (next !== null && next !== to) run(next);
      };

      // The new panel tips in from the landing corner on top of the old one, which
      // stays solid underneath until the new one is opaque, so an opaque card never
      // passes through a half-transparent grey.
      const showPanel = (fadeOnly: boolean) => {
        flushSync(() => setShown(to));
        if (!incoming) return;
        if (fadeOnly) {
          anims.push(incoming.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" }));
          return;
        }
        incoming.style.transformOrigin = dir > 0 ? "100% 100%" : "0% 100%";
        anims.push(
          incoming.animate(
            [
              { transform: `rotate(${dir * panelTilt}deg) translateY(4px)`, opacity: 0 },
              { opacity: 1, offset: PANEL_SOLID },
              { transform: "rotate(0deg) translateY(0)", opacity: 1 },
            ],
            { duration: PANEL_MS, easing: EASE_OUT },
          ),
        );
        if (outgoing && outgoing !== incoming) {
          anims.push(
            outgoing.animate(
              [
                { visibility: "visible", opacity: 1 },
                { visibility: "visible", opacity: 0, offset: 1 },
              ],
              { duration: PANEL_MS * PANEL_SOLID, easing: "cubic-bezier(0.6, 0, 1, 1)" },
            ),
          );
        }
      };

      const fadeOut = (ms: number, easing: string) => {
        if (outgoing && outgoing !== incoming) {
          anims.push(outgoing.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards", easing }));
        }
      };

      if (reduce) {
        // Instant move with a short fade; panels crossfade.
        restRef.current = to;
        setRest(to);
        const fade = [{ opacity: 0 }, { opacity: 1 }];
        const timing: KeyframeAnimationOptions = { duration: FADE_MS, easing: "ease-out" };
        const main = square.animate(fade, timing);
        anims.push(main, dotEl.animate(fade, timing));
        fadeOut(FADE_MS / 2, "ease-in");
        const swap = counter.animate([], { duration: FADE_MS / 2 });
        anims.push(swap);
        swap.onfinish = () => {
          outgoing?.getAnimations().forEach((a) => a.cancel());
          showPanel(true);
        };
        main.onfinish = finish;
        return;
      }

      const cell = square.getBoundingClientRect().width;
      const roll = buildRoll({ from, to, size: cell, stepMs, arc });
      const timing: KeyframeAnimationOptions = { duration: roll.duration, fill: "forwards", easing: "linear" };
      const sq = square.animate(roll.square, timing);
      const ct = counter.animate(roll.counter, timing);
      const land = roll.landMs / roll.duration;
      const pop = dotEl.animate(
        [
          { opacity: 0, transform: "scale(0.6)", offset: 0 },
          { opacity: 0, transform: "scale(0.6)", offset: land },
          { opacity: 1, transform: "scale(1)", offset: Math.min(1, land + POP_MS / roll.duration), easing: EASE_OUT },
        ],
        { duration: roll.duration, easing: "linear" },
      );
      anims.push(sq, ct, pop);
      // A ring of accent leaves the dot as the square lands: the payoff of the roll.
      // It runs past the settle, so it is not one of the move's animations.
      const ring = ringRef.current;
      let ringAnim: Animation | null = null;
      if (ring) {
        const total = roll.landMs + RING_MS;
        const at = roll.landMs / total;
        ringAnim = ring.animate(
          [
            { opacity: 0, transform: "scale(0.4)", offset: 0 },
            { opacity: 0, transform: "scale(0.4)", offset: at },
            { opacity: 0.75, transform: "scale(0.8)", offset: at + 50 / total, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
            { opacity: 0, transform: "scale(2.8)", offset: 1 },
          ],
          { duration: total, easing: "linear" },
        );
      }

      // The old panel holds while the square rolls; the new one tips in over it as it lands.
      const swap = counter.animate([], { duration: Math.max(1, roll.landMs - 60) });
      anims.push(swap);
      swap.onfinish = () => {
        outgoing?.getAnimations().forEach((a) => a.cancel());
        showPanel(false);
      };

      if (seek > 0) {
        anims.forEach((a) => (a.currentTime = Math.min(seek, roll.duration - 1)));
        if (ringAnim) ringAnim.currentTime = Math.min(seek, roll.duration - 1);
      }
      sq.onfinish = finish;
    },
    [arc, panelTilt, stepMs],
  );

  // Roll whenever the selected tab differs from where the square rests.
  useLayoutEffect(() => {
    if (runningRef.current) {
      queuedRef.current = active;
      return;
    }
    if (active !== restRef.current) run(active);
  }, [active, run]);

  useEffect(() => cancelAll, [cancelAll]);

  const choose = useCallback(
    (index: number, options?: { seekMs?: number }) => {
      seekRef.current = options?.seekMs ?? 0;
      if (value === undefined) setInner(index);
      onValueChange?.(tabs[index].id);
    },
    [onValueChange, tabs, value],
  );

  useImperativeHandle(
    ref,
    () => ({
      select: (id, options) => choose(indexOf(id), options),
      reset: (id) => {
        const i = indexOf(id);
        cancelAll();
        panelRefs.current.forEach((p) => p?.getAnimations().forEach((a) => a.cancel()));
        restRef.current = i;
        if (value === undefined) setInner(i);
        setRest(i);
        setDot(i);
        setShown(i);
      },
    }),
    [cancelAll, choose, indexOf, value],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next =
      e.key === "ArrowRight"
        ? Math.min(count - 1, i + 1)
        : e.key === "ArrowLeft"
          ? Math.max(0, i - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? count - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    if (next !== i) choose(next);
    tabRefs.current[next]?.focus();
  };

  const hasPanels = tabs.some((t) => t.panel !== undefined);
  const style = {
    "--tt-n": count,
    "--tt-size": `${size}px`,
    "--tt-i": rest,
    "--tt-di": dot,
    "--tt-tilt": `${panelTilt}deg`,
  } as CSSProperties;

  return (
    <div className={className ? `tumble ${className}` : "tumble"} style={style}>
      <div role="tablist" aria-label={ariaLabel} className="tt-strip">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${uid}-tab-${tab.id}`}
            aria-selected={i === active}
            aria-controls={hasPanels ? `${uid}-panel-${tab.id}` : undefined}
            tabIndex={i === active ? 0 : -1}
            className="tt-tab"
            onClick={() => i !== active && choose(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {tab.label}
          </button>
        ))}
        <span ref={squareRef} aria-hidden className="tt-square">
          <span ref={counterRef} className="tt-counter">
            {tabs.map((tab) => (
              <span key={tab.id} className="tt-label">
                {tab.label}
              </span>
            ))}
          </span>
        </span>
        <span aria-hidden className="tt-dot-pos">
          <span ref={ringRef} className="tt-ring" />
          <span ref={dotRef} className="tt-dot" />
        </span>
      </div>

      {hasPanels ? (
        <div className="tt-panels">
          {tabs.map((tab, i) => (
            <div
              key={tab.id}
              ref={(el) => {
                panelRefs.current[i] = el;
              }}
              role="tabpanel"
              id={`${uid}-panel-${tab.id}`}
              aria-labelledby={`${uid}-tab-${tab.id}`}
              data-active={i === shown}
              className="tt-panel"
            >
              {tab.panel}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
});
