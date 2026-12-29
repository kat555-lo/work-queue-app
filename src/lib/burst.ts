const NOTES = ['♪', '♫', '♬', '🍌']

/** A short shower of notes and bananas, for moments worth celebrating. */
export function burst() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < 22; i++) {
    const note = document.createElement('span')
    note.className = 'burst'
    note.setAttribute('aria-hidden', 'true')
    note.textContent = NOTES[i % NOTES.length]
    note.style.left = '50%'
    note.style.top = '40%'
    note.style.color = i % 2 ? '#d92d47' : '#14b8b3'
    document.body.append(note)
    const x = (Math.random() - 0.5) * window.innerWidth * 0.9
    const y = (Math.random() - 0.7) * 420
    note.animate(
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(1.2)`, opacity: 1 },
        {
          transform: `translate(${x * 1.15}px, ${y + 160}px) rotate(${x}deg)`,
          opacity: 0,
        },
      ],
      { duration: 900 + Math.random() * 500, easing: 'ease-out' },
    ).onfinish = () => note.remove()
  }
}

/** Rings out from the spot that was pressed, with a tiny buzz where supported. */
export function tapEffect(event: PointerEvent) {
  const target = event.target as Element
  if (!target.closest('button:not(:disabled), a, .choices label')) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (event.pointerType === 'touch') navigator.vibrate?.(8)
  const ring = document.createElement('span')
  ring.className = 'ripple'
  ring.setAttribute('aria-hidden', 'true')
  ring.style.left = `${event.clientX}px`
  ring.style.top = `${event.clientY}px`
  document.body.append(ring)
  ring.animate(
    [
      { transform: 'scale(0.2)', opacity: 0.55 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    { duration: 450, easing: 'ease-out' },
  ).onfinish = () => ring.remove()
}
