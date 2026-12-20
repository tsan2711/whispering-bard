for (const demo of document.querySelectorAll('.demo')) {
  const controls = demo.querySelector('.controls')
  if (!controls) continue
  const pictures = demo.querySelectorAll('.stage img')
  const choices = controls.querySelectorAll('[aria-pressed]')
  const motion = controls.querySelector('.motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let ink
  try { ink = illuminate(demo.closest('.hero'), reduced) }
  catch (error) { console.warn('Ink unavailable', error) }
  let current = 0
  let timer
  let visible = true
  let autoplay = !reduced.matches

  function select(index) {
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
    autoplay = enabled
    ink?.play(enabled)
    sync()
  }

  choices.forEach((button, index) => button.addEventListener('click', () => {
    play(false)
    select(index)
  }))
  pictures.forEach((image, index) => image.addEventListener('click', () => {
    if (current !== index) choices[index].click()
  }))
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
