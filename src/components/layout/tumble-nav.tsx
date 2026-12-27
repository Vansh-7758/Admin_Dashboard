'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE_OUT, prefersReducedMotion } from '@/components/motionbits/quarter-turn'
import '@/components/motionbits/tumble-tabs/tumble-tabs.css'

export interface TumbleNavItem {
  id: string
  label: string
  href?: string
  icon: LucideIcon
  isDropdown?: boolean
}

export interface TumbleNavSubItem {
  label: string
  href: string
  icon: LucideIcon
}

interface TumbleNavProps {
  items: TumbleNavItem[]
  activeId: string | null
  pathname: string
  trackingItems: TumbleNavSubItem[]
  trackingOpen: boolean
  onToggleTracking: () => void
  onCloseTracking: () => void
  trackingRef: React.RefObject<HTMLDivElement | null>
}

interface Rect {
  x: number
  w: number
}

const STEP_MS = 95
const SETTLE_MS = 380
const ARC_PX = 6
const TILT_DEG = 10
const OVERSHOOT_DEG = 2.2
const POP_MS = 280
const RING_MS = 560
const FIRST_STEP = 'cubic-bezier(0.3, 0, 0.6, 0.36)'
const SETTLE = 'cubic-bezier(0.2, 0.9, 0.3, 1)'

const move = (x: number, y: number, px: number, py: number, deg: number) =>
  `translate(${x}px, ${y}px) translate(${px}px, ${py}px) rotate(${deg}deg) translate(${-px}px, ${-py}px)`

const unmove = (x: number, y: number, px: number, py: number, deg: number) =>
  `translate(${px}px, ${py}px) rotate(${-deg}deg) translate(${-px}px, ${-py}px) translate(${-x}px, ${-y}px)`

/**
 * Horizontal navbar indicator inspired by MotionBits TumbleTabs:
 * tumbles corner-over-corner between active tabs with an arc hop,
 * counter-layer label inversion, landing dot pop, and expanding accent ring.
 */
export function TumbleNav({
  items,
  activeId,
  pathname,
  trackingItems,
  trackingOpen,
  onToggleTracking,
  onCloseTracking,
  trackingRef,
}: TumbleNavProps) {
  const activeIndex = activeId ? items.findIndex((i) => i.id === activeId) : -1
  const stripRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Array<HTMLElement | null>>([])
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const counterRef = useRef<HTMLSpanElement>(null)
  const dotPosRef = useRef<HTMLSpanElement>(null)
  const dotRef = useRef<HTMLSpanElement>(null)
  const ringRef = useRef<HTMLSpanElement>(null)

  const [rects, setRects] = useState<Rect[]>([])
  const [restIndex, setRestIndex] = useState<number>(activeIndex)
  const restIndexRef = useRef<number>(activeIndex)
  const animsRef = useRef<Animation[]>([])
  const hasMountedRef = useRef(false)

  const measure = useCallback(() => {
    const strip = stripRef.current
    if (!strip) return
    const stripLeft = strip.getBoundingClientRect().left
    const next: Rect[] = items.map((_, i) => {
      const el = itemRefs.current[i]
      if (!el) return { x: 0, w: 0 }
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.left - stripLeft), w: Math.round(r.width) }
    })
    setRects((prev) => {
      if (
        prev.length === next.length &&
        prev.every((r, i) => r.x === next[i].x && r.w === next[i].w)
      ) {
        return prev
      }
      return next
    })
  }, [items])

  useLayoutEffect(() => {
    measure()
    const el = stripRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  // Re-measure once webfonts finish loading so text widths align to the pixel
  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => undefined)
    }
  }, [measure])

  const cancelAnims = useCallback(() => {
    animsRef.current.forEach((a) => {
      a.onfinish = null
      a.cancel()
    })
    animsRef.current = []
  }, [])

  useEffect(() => cancelAnims, [cancelAnims])

  const commitRest = useCallback((idx: number, measured: Rect[]) => {
    const ind = indicatorRef.current
    const ctr = counterRef.current
    const dotPos = dotPosRef.current
    const r = idx >= 0 ? measured[idx] : null
    if (!ind || !ctr || !dotPos) return
    if (!r || r.w <= 0) {
      ind.style.opacity = '0'
      dotPos.style.opacity = '0'
      return
    }
    ind.style.opacity = '1'
    ind.style.width = `${r.w}px`
    ind.style.transform = `translate(${r.x}px, 0px)`
    ctr.style.transform = `translate(${-r.x}px, 0px)`
    dotPos.style.opacity = '1'
    dotPos.style.transform = `translateX(${r.x + r.w}px)`
  }, [])

  useLayoutEffect(() => {
    if (rects.length !== items.length) return
    const ind = indicatorRef.current
    const ctr = counterRef.current
    const dotPos = dotPosRef.current
    const dotEl = dotRef.current
    const ringEl = ringRef.current
    if (!ind || !ctr || !dotPos || !dotEl || !ringEl) return

    // First paint or hidden route: snap silently with no roll
    if (!hasMountedRef.current || activeIndex < 0 || restIndexRef.current < 0) {
      hasMountedRef.current = true
      cancelAnims()
      restIndexRef.current = activeIndex
      setRestIndex(activeIndex)
      commitRest(activeIndex, rects)
      return
    }

    const from = restIndexRef.current
    const to = activeIndex
    if (from === to) {
      commitRest(to, rects)
      return
    }

    const fromRect = rects[from]
    const toRect = rects[to]
    if (!fromRect || !toRect || toRect.w <= 0) {
      restIndexRef.current = to
      setRestIndex(to)
      commitRest(to, rects)
      return
    }

    cancelAnims()
    const reduce = prefersReducedMotion()
    restIndexRef.current = to
    setRestIndex(to)

    if (reduce) {
      ind.style.opacity = '1'
      ind.style.width = `${toRect.w}px`
      ind.style.transform = `translate(${toRect.x}px, 0px)`
      ctr.style.transform = `translate(${-toRect.x}px, 0px)`
      dotPos.style.opacity = '1'
      dotPos.style.transform = `translateX(${toRect.x + toRect.w}px)`
      const fade = ind.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' })
      animsRef.current = [fade]
      return
    }

    const steps = Math.max(1, Math.min(Math.abs(to - from), 6))
    const dir: 1 | -1 = to > from ? 1 : -1
    const landMs = steps * STEP_MS
    const duration = landMs + SETTLE_MS
    const hop = steps > 1 ? ARC_PX : 2.5
    const height = 36

    const sqFrames: Keyframe[] = []
    const ctFrames: Keyframe[] = []

    const add = (offset: number, x: number, y: number, w: number, deg: number, easing: string) => {
      const px = dir > 0 ? w : 0
      const py = height
      sqFrames.push({ offset, width: `${w}px`, transform: move(x, y, px, py, deg), easing })
      ctFrames.push({ offset, transform: unmove(x, y, px, py, deg), easing })
    }

    // Build stepped corner-pivot roll keyframes matching TumbleTabs's feel
    add(0, fromRect.x, 0, fromRect.w, 0, FIRST_STEP)
    for (let k = 1; k <= steps; k++) {
      const progress = k / steps
      const isLast = k === steps
      const x = fromRect.x + (toRect.x - fromRect.x) * progress
      const w = fromRect.w + (toRect.w - fromRect.w) * progress
      const y = isLast ? 0 : -hop * Math.sin(Math.PI * progress)
      const deg = isLast ? dir * OVERSHOOT_DEG : dir * TILT_DEG * (k % 2 === 1 ? 1 : -0.65)
      const t = (landMs * progress) / duration
      add(t, x, y, w, deg, isLast ? SETTLE : 'linear')
    }
    add(1, toRect.x, 0, toRect.w, 0, 'linear')

    ind.style.opacity = '1'
    dotPos.style.opacity = '1'
    dotPos.style.transform = `translateX(${toRect.x + toRect.w}px)`

    const timing: KeyframeAnimationOptions = { duration, fill: 'forwards', easing: 'linear' }
    const sqAnim = ind.animate(sqFrames, timing)
    const ctAnim = ctr.animate(ctFrames, timing)

    const landRatio = landMs / duration
    const popAnim = dotEl.animate(
      [
        { opacity: 0, transform: 'scale(0.55)', offset: 0 },
        { opacity: 0, transform: 'scale(0.55)', offset: landRatio },
        { opacity: 1, transform: 'scale(1.18)', offset: Math.min(1, landRatio + (POP_MS * 0.55) / duration), easing: EASE_OUT },
        { opacity: 1, transform: 'scale(1)', offset: Math.min(1, landRatio + POP_MS / duration), easing: EASE_OUT },
      ],
      { duration, easing: 'linear' }
    )

    const ringTotal = landMs + RING_MS
    const ringAt = landMs / ringTotal
    const ringAnim = ringEl.animate(
      [
        { opacity: 0, transform: 'scale(0.4)', offset: 0 },
        { opacity: 0, transform: 'scale(0.4)', offset: ringAt },
        { opacity: 0.78, transform: 'scale(0.85)', offset: ringAt + 50 / ringTotal, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { opacity: 0, transform: 'scale(2.8)', offset: 1 },
      ],
      { duration: ringTotal, easing: 'linear' }
    )

    animsRef.current = [sqAnim, ctAnim, popAnim, ringAnim]

    sqAnim.onfinish = () => {
      cancelAnims()
      commitRest(to, rects)
    }
  }, [activeIndex, cancelAnims, commitRest, items.length, rects])

  return (
    <div ref={stripRef} className="tnav">
      {items.map((item, i) => {
        const Icon = item.icon
        const isActive = i === activeIndex

        if (item.isDropdown) {
          return (
            <div key={item.id} ref={trackingRef} className="relative flex items-center h-full">
              <button
                ref={(el) => {
                  itemRefs.current[i] = el
                }}
                type="button"
                data-active={isActive}
                onClick={onToggleTracking}
                className="tnav-item"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                    trackingOpen && 'rotate-180'
                  )}
                />
              </button>
              {trackingOpen && (
                <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-border bg-card p-1 shadow-xl animate-slide-down z-50">
                  {trackingItems.map((sub) => {
                    const SubIcon = sub.icon
                    const isSubActive = pathname === sub.href
                    return (
                      <Link key={sub.href} href={sub.href} onClick={onCloseTracking}>
                        <div
                          className={cn(
                            'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer',
                            isSubActive
                              ? 'bg-primary/10 text-primary font-medium'
                              : 'text-foreground hover:bg-muted/50'
                          )}
                        >
                          <SubIcon className="h-4 w-4" />
                          <span>{sub.label}</span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        }

        return (
          <Link
            key={item.id}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            href={item.href || '/dashboard'}
            data-active={isActive}
            className="tnav-item"
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        )
      })}

      {/* Rolling pill indicator with pixel-locked inverted counter-layer */}
      <span
        ref={indicatorRef}
        aria-hidden
        className="tnav-indicator"
        style={{ opacity: restIndex >= 0 && rects[restIndex]?.w ? 1 : 0 }}
      >
        <span ref={counterRef} className="tnav-counter">
          {items.map((item, i) => {
            const Icon = item.icon
            const rect = rects[i]
            return (
              <span
                key={item.id}
                className="tnav-counter-item"
                style={
                  rect
                    ? { position: 'absolute', left: `${rect.x}px`, top: 0, width: `${rect.w}px` }
                    : { visibility: 'hidden' }
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.isDropdown && (
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                      trackingOpen && 'rotate-180'
                    )}
                  />
                )}
              </span>
            )
          })}
        </span>
      </span>

      {/* Corner dot & expanding ring on landing */}
      <span
        ref={dotPosRef}
        aria-hidden
        className="tnav-dot-pos"
        style={{ opacity: restIndex >= 0 && rects[restIndex]?.w ? 1 : 0 }}
      >
        <span ref={ringRef} className="tnav-ring" />
        <span ref={dotRef} className="tnav-dot" />
      </span>
    </div>
  )
}
