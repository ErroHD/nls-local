/* ===========================================================================
   Video background
   ---------------------------------------------------------------------------
   A full-bleed looping video behind content. Four things this handles that a
   bare <video> does not:

   1. `poster` is required by the type, not optional. Without it there is a
      flash of empty background until the first frame decodes — on a slow
      connection that is seconds, and it is the first thing the user sees.
   2. Reduced motion gets the poster image instead of the loop. An ambient
      video that cannot be paused is a WCAG 2.2.2 failure once it runs past
      five seconds, and it is the exact thing motion-sensitive users opt out of.
   3. A pause control, because reduced motion is not enough. WCAG 2.2.2 is a
      Level A criterion and it asks for a mechanism *in the content* — the OS
      preference is not one, and it is off by default for nearly everyone. A
      muted controls-less <video> gets no browser pause UI either, so the page
      has to supply it. `aria-hidden` does not exempt the video: it removes it
      from the accessibility tree, not from the screen.
   4. Several sources, so a codec the browser cannot decode degrades instead of
      failing silently. A single HEVC `src` shows the poster forever on Firefox
      with no signal at all. `onError` makes that state observable.

   The video element has no z-index — it is first in the DOM and the content
   that follows sits above it naturally. Adding z-0 to it and z-10 to everything
   else is the usual reflex and it creates a stacking context you then fight.
   =========================================================================== */

import { Pause, Play } from "lucide-react"
import { useEffect, useRef, useState } from "react"

type Source = {
  src: string
  /** Full MIME type including codecs where it matters, e.g.
   *  'video/mp4; codecs="avc1.42E01E"'. The browser picks the first it can play,
   *  so order from most efficient to most compatible. */
  type: string
}

type VideoBgProps = {
  /** Ordered candidates. Put H.264 last as the universal fallback. */
  sources: Source[]
  /** Required. First frame or a representative still. Shown until the video
   *  paints, shown instead of the video under reduced motion, and shown if
   *  every source fails to decode. */
  poster: string
  /** Accessible names for the two states of the control, in the page's own
   *  language. Say what the video is, not just "play": a screen-reader user
   *  hearing "play" on a page with three media elements learns nothing.
   *  e.g. { play: "Play background video", pause: "Pause background video" } */
  labels: { play: string; pause: string }
  className?: string
  /** Set false only if the video is provably under five seconds and does not
   *  loop, which is the one case WCAG 2.2.2 exempts. */
  showPauseControl?: boolean
}

/** Reads the reduced-motion preference and keeps it current if the user
 *  changes it while the page is open. */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window === "undefined"
      ? false
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  )

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  return reduced
}

export function VideoBg({
  sources,
  poster,
  labels,
  className = "",
  showPauseControl = true,
}: VideoBgProps) {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [failed, setFailed] = useState(false)

  /* The element is the source of truth, not a mirrored React flag. Setting the
     flag by hand next to each call looks equivalent and is not: autoplay can be
     refused, the media can stall, and browsers pause offscreen or backgrounded
     video on their own. Every one of those moves the element without telling
     the flag, and the control then announces the opposite of what is happening.
     Subscribing to play/pause keeps the label and aria-pressed honest whatever
     moved the video. */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const sync = () => setPaused(el.paused)
    el.addEventListener("play", sync)
    el.addEventListener("pause", sync)
    sync()
    return () => {
      el.removeEventListener("play", sync)
      el.removeEventListener("pause", sync)
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduced) el.pause()
    /* Autoplay may be refused (low-power mode, engagement heuristics). The
       poster stays on screen and the control reads "play" — the honest state,
       not a silent failure. */
    else void el.play().catch(() => {})
  }, [reduced])

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (el.paused) void el.play().catch(() => {})
    else el.pause()
  }

  const base = "absolute inset-0 h-full w-full object-cover"

  /* Under reduced motion, or after every source failed, render the still
     directly. Mounting a <video> and pausing it still downloads and decodes
     frames for no benefit. */
  if (reduced || failed) {
    return <img src={poster} alt="" aria-hidden className={`${base} ${className}`} />
  }

  return (
    <>
      <video
        ref={ref}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden
        tabIndex={-1}
        onError={() => setFailed(true)}
        className={`${base} ${className}`}
      >
        {sources.map((s) => (
          <source key={s.src} src={s.src} type={s.type} />
        ))}
      </video>

      {showPauseControl && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={paused}
          aria-label={paused ? labels.play : labels.pause}
          /* A real control: focusable, 44x44, and NOT aria-hidden like the
             decorative overlays around it. */
          className="glass-subtle absolute bottom-5 right-5 z-20 flex h-11 w-11 cursor-pointer items-center justify-center transition-transform duration-(--duration-feedback) hover:scale-105 active:scale-95"
        >
          {paused ? (
            <Play className="h-[18px] w-[18px] shrink-0" aria-hidden />
          ) : (
            <Pause className="h-[18px] w-[18px] shrink-0" aria-hidden />
          )}
        </button>
      )}
    </>
  )
}
