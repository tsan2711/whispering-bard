for (const demo of document.querySelectorAll('.demo')) {
  const controls = demo.querySelector('.controls')
  if (!controls) continue

  const pictures = demo.querySelectorAll('.stage img')
  const choices = controls.querySelectorAll('[aria-pressed]')
  const motion = controls.querySelector('.motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let ink
  try { ink = illuminate(demo.closest(".hero"), reduced) }
  catch (error) { console.warn("Ink unavailable", error) }
  let current = 0
  let timer

  function select(index) {
    current = index
    ink?.select(index)
    pictures.forEach((picture, i) => {
      picture.dataset.slot = (i - index + pictures.length) % pictures.length
      choices[i].setAttribute('aria-pressed', String(i === index))
    })
  }

  function play(enabled) {
    clearInterval(timer)
    ink?.play(enabled)
    timer = enabled ? setInterval(() => select((current + 1) % choices.length), 4800) : null
    motion.dataset.playing = String(enabled)
    motion.textContent = enabled ? 'Ⅱ' : '▶'
    motion.setAttribute('aria-label', enabled ? 'Pause animation and theme changes' : 'Play animation and theme changes')
  }

  choices.forEach((button, index) => button.addEventListener('click', () => {
    play(false)
    select(index)
  }))
  pictures.forEach((image, index) => image.addEventListener('click', () => {
    if (current !== index) choices[index].click()
  }))
  motion.addEventListener('click', () => play(!timer))
  reduced.addEventListener('change', () => play(false))
  play(!reduced.matches)
  controls.hidden = false
}
