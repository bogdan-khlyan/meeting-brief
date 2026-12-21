export function lockBodyScroll() {
  const html = document.documentElement
  const body = document.body
  const gap = Math.max(0, window.innerWidth - html.clientWidth)
  const previous = {
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
  }

  if (gap > 0) {
    body.style.paddingRight = `${gap}px`
  }
  body.style.overflow = 'hidden'

  return () => {
    body.style.overflow = previous.overflow
    body.style.paddingRight = previous.paddingRight
  }
}
