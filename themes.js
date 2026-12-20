for (const demo of document.querySelectorAll('.demo')) {
  const controls = demo.querySelector('.controls')
  if (!controls) continue
  const pictures = demo.querySelectorAll('.stage > img')
  const choices = controls.querySelectorAll('[aria-pressed]')
  const motion = controls.querySelector('.motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let ink
  try { ink = illuminate(demo.closest('.hero'), reduced) }
  catch (error) { console.warn('Ink unavailable', error) }
  const stage = demo.querySelector('.stage')
  const compare = document.createElement('button')
  compare.className = 'compare'
  compare.setAttribute('aria-label', 'Compare all three themes side by side')
  compare.setAttribute('aria-pressed', 'false')
  compare.title = 'Compare all three themes'
  compare.textContent = '✧'
  controls.prepend(compare)
  let angle = 0
  function spread(on) {
    stage.classList.toggle('comparing', on)
    compare.setAttribute('aria-pressed', String(on))
    compare.textContent = on ? '✦' : '✧'
    compare.title = on ? 'Return to the selected theme' : 'Compare all three themes'
    ink?.surprise(on)
  }
  compare.addEventListener('click', () => {
    play(false)
    spread(!stage.classList.contains('comparing'))
  })
  demo.addEventListener('keydown', event => {
    if (event.key === 'Escape' && stage.classList.contains('comparing')) spread(false)
  })
  let current = 0
  let timer
  let visible = true
  let autoplay = !reduced.matches

  function select(index) {
    if (stage.classList.contains('comparing')) spread(false)
    if (index !== current) angle += (index-current+3)%3 === 1 ? 120 : -120
    stage.style.setProperty('--angle', angle+'deg')
    current = index
    ink?.select(index)
    pictures.forEach((picture, i) => {
      picture.dataset.slot = (i - index + pictures.length) % pictures.length
      choices[i].setAttribute('aria-pressed', String(i === index))
    })
  }

  function sync() {
    clearInterval(timer)
    const playing = autoplay && visible && !document.hidden
    if (playing) timer = setInterval(() => select((current + 1) % choices.length), 5600)
    motion.dataset.playing = String(playing)
    motion.textContent = autoplay ? 'Ⅱ' : '▶'
    motion.setAttribute('aria-label', autoplay ? 'Pause animation and theme changes' : 'Play animation and theme changes')
  }

  function play(enabled) {
    if (enabled && stage.classList.contains('comparing')) spread(false)
    autoplay = enabled
    ink?.play(enabled)
    sync()
  }

  choices.forEach((button, index) => button.addEventListener('click', () => {
    play(false)
    select(index)
  }))
  pictures.forEach((image, index) => image.addEventListener('click', () => {
    if (performance.now() < ignoreUntil) return
    if (current !== index || stage.classList.contains('comparing')) choices[index].click()
  }))
  let drag, ignoreUntil = 0
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    drag = event
    event.target.setPointerCapture(event.pointerId)
  })
  stage.addEventListener('pointercancel', () => { drag = null })
  stage.addEventListener('pointerup', event => {
    if (drag?.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.clientX
    const dy = event.clientY - drag.clientY
    drag = null
    if (Math.abs(dx) < Math.max(36, Math.abs(dy))) return
    ignoreUntil = performance.now() + 320
    choices[(current + (dx < 0 ? 1 : 2)) % 3].click()
  })
  motion.addEventListener('click', () => play(!autoplay))
  reduced.addEventListener('change', () => play(false))
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(demo)
  document.addEventListener('visibilitychange', sync)
  play(autoplay)
  controls.hidden = false
}
