/**
 * Positions a Codex `CdxPopover` like VE's desktop context popups
 * (`ve.ui.DesktopContext`, an OOUI PopupWidget with `autoFlip: false` and the
 * editing surface as its container):
 *
 * - centred under the anchor, but kept inside the editing surface, so near the
 *   start or end of a line it shifts and the arrow stays on the anchor;
 * - never flipped above the anchor: the page scrolls (without animation) so
 *   the whole popup is visible, also when its content grows.
 *
 * Codex centres the popover and keeps it inside the window, and flips it when
 * there's no room below. This nudges it sideways with a margin (moving the
 * arrow back by the same amount) and scrolls before Codex would flip it.
 * Use with `placement="bottom"`.
 */
import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'

/**
 * How far past the text column the popup may reach. In Vector 2022, VE's
 * surface is wider than the text and the popup keeps 3px inside it
 * (`overlayPadding`), which is about 20px past the text.
 */
const PAST_TEXT = 20
/** Space Codex leaves for the arrow between the anchor and the popup. */
const ARROW_SPACE = 16
/** Kept visible above the anchor when scrolling: the toolbar and the cursor's line. */
const TOP_RESERVE = 100
const BOTTOM_MARGIN = 10
const WINDOW_MARGIN = 8

export function useContextPopupPosition(options: {
  /** Whether the popover is open (desktop only; skip for bottom sheets and dialogs). */
  active: () => boolean
  /** An element inside the popover; the popover is its closest `.cdx-popover`. */
  inner: Ref<HTMLElement | null>
  anchor: () => HTMLElement | null
  /** The editing surface the popup stays inside. */
  container: () => HTMLElement | null
}) {
  let stop: (() => void) | null = null

  function placeInContainer(panel: HTMLElement) {
    const anchor = options.anchor()
    if (!anchor?.isConnected) return
    const previous = parseFloat(panel.style.marginLeft) || 0
    const rect = panel.getBoundingClientRect()
    const codexLeft = rect.left - previous
    const a = anchor.getBoundingClientRect()
    let left = a.left + a.width / 2 - rect.width / 2
    const container = options.container()
    if (container) {
      const c = container.getBoundingClientRect()
      left = Math.min(left, c.right + PAST_TEXT - rect.width)
      left = Math.max(left, c.left - PAST_TEXT)
    }
    left = Math.min(left, document.documentElement.clientWidth - WINDOW_MARGIN - rect.width)
    left = Math.max(left, WINDOW_MARGIN)
    const shift = Math.round(left - codexLeft)
    if (shift === previous) return
    panel.style.marginLeft = shift ? `${shift}px` : ''
    const arrow = panel.querySelector<HTMLElement>(':scope > .cdx-popover__arrow')
    if (arrow) arrow.style.marginLeft = shift ? `${-shift}px` : ''
  }

  function scrollIntoView(panel: HTMLElement) {
    const anchor = options.anchor()
    if (!anchor?.isConnected) return
    // Full height, not the height Codex limited it to while it lacked room.
    const maxHeight = panel.style.maxHeight
    panel.style.maxHeight = 'none'
    const height = panel.offsetHeight
    panel.style.maxHeight = maxHeight
    const a = anchor.getBoundingClientRect()
    const overflow = a.bottom + ARROW_SPACE + height + BOTTOM_MARGIN - window.innerHeight
    if (overflow <= 0) return
    const by = Math.min(overflow, a.top - TOP_RESERVE)
    if (by > 0) window.scrollBy({ top: by, behavior: 'instant' as ScrollBehavior })
  }

  function start(panel: HTMLElement) {
    const place = () => placeInContainer(panel)
    const resized = () => {
      scrollIntoView(panel)
      placeInContainer(panel)
    }
    // Codex writes its position into the style attribute: correct it after each move.
    const moves = new MutationObserver(place)
    moves.observe(panel, { attributes: true, attributeFilter: ['style'] })
    const sizes = new ResizeObserver(resized)
    sizes.observe(panel)
    window.addEventListener('resize', place)
    resized()
    stop = () => {
      moves.disconnect()
      sizes.disconnect()
      window.removeEventListener('resize', place)
    }
  }

  watch(
    () => [options.active(), options.inner.value, options.anchor()] as const,
    async ([active]) => {
      stop?.()
      stop = null
      if (!active) return
      await nextTick()
      const panel = options.inner.value?.closest<HTMLElement>('.cdx-popover')
      if (panel && options.active()) start(panel)
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => stop?.())
}
