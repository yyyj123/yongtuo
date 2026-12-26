import {nextTick, onBeforeUnmount, onMounted, ref} from 'vue'

const groups = [
  ['.company-main-photo,.company-detail-photo', 'image'],
  ['.company-introduction,.company-machining,.company-capability-copy,.company-section-heading,.company-news-heading', 'copy'],
  ['.company-service-links>a,.company-product-grid>a,.company-news-list>article', 'item'],
] as const

export function useHomeMotion() {
  const root = ref<HTMLElement>()
  let observer: IntersectionObserver | undefined
  let preference: MediaQueryList | undefined
  let frame = 0, readyFrame = 0, disposed = false
  let lastDrift: number | undefined
  const targets: HTMLElement[] = []

  function updateHero() {
    frame = 0
    if (!root.value || preference?.matches || window.innerWidth <= 700) return
    const drift = Math.min(Math.max(0, -root.value.getBoundingClientRect().top) * .12, 72)
    if (drift === lastDrift) return
    lastDrift = drift
    root.value.style.setProperty('--hero-drift', drift + 'px')
  }

  function scroll() {
    if (!frame && !preference?.matches && window.innerWidth > 700) frame = requestAnimationFrame(updateHero)
  }

  function revealFocused(event: FocusEvent) {
    const target = (event.target as HTMLElement)?.closest<HTMLElement>('[data-reveal]')
    if (target) target.dataset.revealed = 'true'
  }

  function preferenceChanged() {
    observer?.disconnect()
    if (preference?.matches) {
      for (const element of targets) element.dataset.revealed = 'true'
      root.value?.style.removeProperty('--hero-drift')
      lastDrift = undefined
    } else {
      for (const element of targets) observer?.observe(element)
      scroll()
    }
  }

  onMounted(async () => {
    await nextTick()
    if (disposed || !root.value || !('IntersectionObserver' in window)) return
    preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    // Start just before entry. Stopping the scroll must never leave text half transparent.
    observer = new IntersectionObserver(entries => {
      if (disposed || preference?.matches) return
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        const visible = entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight
          || element.contains(document.activeElement)
        element.dataset.revealed = String(visible)
      }
    }, {rootMargin:'0px 0px 160px 0px'})

    // Read all positions before changing styles. Subsequent reveals need no scroll-time layout loop.
    const items = groups.flatMap(([selector, kind]) =>
      Array.from(root.value!.querySelectorAll<HTMLElement>(selector), (element, index) => ({
        element, kind, index, visible: preference!.matches || element.getBoundingClientRect().top < window.innerHeight,
      })),
    )
    for (const {element, kind, index, visible} of items) {
      targets.push(element)
      element.dataset.reveal = kind
      element.dataset.revealed = String(visible)
      element.style.setProperty('--reveal-delay', kind === 'item' ? (index % 3) * 110 + 'ms' : kind === 'copy' ? '100ms' : '0ms')
    }
    readyFrame = requestAnimationFrame(() => {
      readyFrame = requestAnimationFrame(() => {
        if (disposed || !root.value) return
        root.value.dataset.motionReady = 'true'
        preferenceChanged()
      })
    })
    root.value.addEventListener('focusin', revealFocused)
    preference.addEventListener('change', preferenceChanged)
    window.addEventListener('scroll', scroll, {passive:true})
    window.addEventListener('resize', scroll, {passive:true})
    updateHero()
  })

  onBeforeUnmount(() => {
    disposed = true
    observer?.disconnect()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(readyFrame)
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('resize', scroll)
    preference?.removeEventListener('change', preferenceChanged)
    root.value?.removeEventListener('focusin', revealFocused)
  })
  return root
}
