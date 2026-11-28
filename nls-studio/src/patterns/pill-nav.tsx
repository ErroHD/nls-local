/* ===========================================================================
   Pill nav
   ---------------------------------------------------------------------------
   Wordmark left, links optically centred, actions right. The one nav geometry
   every reference cluster shares.

   The layout is a three-column grid, `1fr auto 1fr`. Two wrong answers to avoid:

   1. `justify-between` with three flex children centres the links *between* the
      wordmark and the actions, not on the page — the group visibly drifts as
      soon as the two sides differ in width.
   2. Absolutely centring the group fixes the drift and introduces a worse bug:
      out of flow, it has no idea how wide its neighbours are, so it silently
      overlaps them. Measured on a real render: at a 800px viewport the centre
      group ended 33px *inside* the right-hand actions.

   Equal `1fr` side columns put the middle column on the page centre, and grid
   columns cannot overlap — when space runs out the side columns shrink instead.
   The centre group appears at `lg`, not `md`: between 768px and roughly 1100px
   all three groups fit only by crowding.

   The links are <a> when they navigate and <button> when they do not. Rendering
   a navigation target as a button loses middle-click, cmd-click, and the status
   bar preview; rendering an action as a link with href="#" breaks the back
   button. The `href` prop decides which element is emitted.
   =========================================================================== */

import type { ReactNode } from "react"

type NavItem = { label: string; href?: string; onClick?: () => void }

type PillNavProps = {
  wordmark: ReactNode
  links: NavItem[]
  actions?: ReactNode
  className?: string
}

const linkClass =
  "cursor-pointer border-none bg-transparent font-sans text-[15px] font-medium uppercase " +
  "tracking-label text-ink-700 transition-opacity duration-(--duration-feedback) " +
  "hover:opacity-55 focus-visible:opacity-100"

function NavLink({ label, href, onClick }: NavItem) {
  if (href) {
    return (
      <a href={href} className={linkClass}>
        {label}
      </a>
    )
  }
  return (
    <button type="button" onClick={onClick} className={linkClass}>
      {label}
    </button>
  )
}

export function PillNav({ wordmark, links, actions, className = "" }: PillNavProps) {
  return (
    <nav
      className={`grid grid-cols-[1fr_auto_1fr] items-center px-6 pt-5 md:px-20 md:pb-4 md:pt-6 ${className}`}
    >
      <div className="justify-self-start">{wordmark}</div>

      {/* Centred on the page, and unable to overlap its neighbours. */}
      <div className="hidden gap-8 lg:flex">
        {links.map((l) => (
          <NavLink key={l.label} {...l} />
        ))}
      </div>

      {/* col-start-3 so the actions stay in the right column even when the
          centre group is display:none below lg. */}
      <div className="col-start-3 flex items-center gap-8 justify-self-end">{actions}</div>
    </nav>
  )
}

/* ---------------------------------------------------------------------------
   The filled action button that sits at the right end of the nav.

   `active:scale-95` is the whole trick: 150ms out, instant in. Press feedback
   has to land inside the same frame as the pointerdown or it reads as lag, and
   the release can be slower because by then the user has already committed.
   --------------------------------------------------------------------------- */
export function PillButton({
  children,
  onClick,
  className = "",
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "cursor-pointer rounded-pill border-none bg-ink-900 px-5 py-3.5 font-sans " +
        "text-[15px] font-medium uppercase tracking-label text-white " +
        "transition-[background-color,transform] duration-(--duration-feedback) " +
        "hover:bg-ink-700 active:scale-95 " +
        className
      }
    >
      {children}
    </button>
  )
}
