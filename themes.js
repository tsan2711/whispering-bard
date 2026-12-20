for (const demo of document.querySelectorAll('.demo')) {
  const controls = demo.querySelector('.controls')
  if (!controls) continue
  const pictures = demo.querySelectorAll('.stage > img')
  const choices = controls.querySelectorAll('[aria-pressed]')
  const motion = controls.querySelector('.motion')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // A short, user-enabled phrase for each theme. No background playback.
  const music = document.querySelector('.music')
  const phrases = [[62,69,76], [62,65,69,74], [69,76,81], [62,69,74,76,81]]
  phrases.push([74,81,86,85,81,76,78,81,74])
  let audio
  function pluck(index) {
    if (music.getAttribute('aria-pressed') !== 'true' || !audio) return
    phrases[index].forEach((note, i) => {
      const t = audio.currentTime + i * .12
      const hz = 440 * Math.pow(2,(note-69)/12)
      for (const harmonic of [1,2,3]) {
        const tone = audio.createOscillator()
        const envelope = audio.createGain()
        tone.frequency.value = hz * harmonic
        envelope.gain.setValueAtTime(0, t)
        envelope.gain.linearRampToValueAtTime(.055/(harmonic**2), t+.009)
        envelope.gain.exponentialRampToValueAtTime(.0001, t+1.65/harmonic)
        tone.connect(envelope).connect(audio.destination)
        tone.start(t)
        tone.stop(t+1.7)
      }
    })
  }
  music.hidden = !window.AudioContext
  music.addEventListener('click', async () => {
    const on = music.getAttribute('aria-pressed') !== 'true'
    try {
      if (on) {
        audio ??= new AudioContext()
        await audio.resume()
      } else {
        await audio.close()
        audio = null
      }
      music.setAttribute('aria-pressed', String(on))
      music.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'
      if (on) pluck(current)
    } catch {
      music.hidden = true
    }
  })
  // Sweep a phrase across the sky from the crescent. Works without WebGL.
  const moon = document.querySelector('.moon')
  moon.hidden = false
  let lastWish = -Infinity
  function starlight(count, target) {
    const box = target.getBoundingClientRect()
    for (let i=0; i<count; i++) {
      const star = document.createElement('i')
      star.className = 'glint'
      star.setAttribute('aria-hidden','true')
      const theta = i*2.39996
      const radius = .45 + (i%7)*.025
      const dx = radius * box.width * Math.cos(theta)
      const dy = radius * box.height * Math.sin(theta)
      const fromMoon = target === moon
      const x = box.left + box.width/2 + (fromMoon ? 0 : dx)
      const y = box.top + box.height/2 + (fromMoon ? 0 : dy)
      star.style.left = x+'px'
      star.style.top = y+'px'
      document.body.append(star)
      const endX = fromMoon ? Math.cos(theta)*innerWidth*.46 : dx*.33
      const endY = fromMoon ? (.3+.5*(i%8)/8)*innerHeight : dy*.38
      const frames = reduced.matches ? [{opacity:1},{opacity:0}] : [
        {opacity:0,transform:'scale(.1)'},
        {opacity:1,transform:'translate('+endX*.36+'px,'+endY*.15+'px) scale('+(i%4===0?1:.5)+') rotate(30deg)',offset:.32},
        {opacity:0,transform:'translate('+endX+'px,'+endY+'px) scale(.1) rotate(120deg)'}
      ]
      const flight = star.animate(frames, { duration: reduced.matches?280:fromMoon?1850:950,delay:reduced.matches?0:i*22,easing:'ease-out' })
      flight.onfinish = () => star.remove()
    }
  }
  moon.addEventListener('click', () => {
    if (performance.now()-lastWish<2200) return
    lastWish=performance.now()
    pluck(4)
    if(reduced.matches) {
      moon.animate([{opacity:1},{opacity:0}],{duration:550})
    } else starlight(36,moon)
  })
  let ink
  try { ink = illuminate(demo.closest('section'), reduced) }
  catch (error) { console.warn('Ink unavailable', error) }
  const stage = demo.querySelector('.stage')
  const compare = document.createElement('button')
  compare.className = 'compare'
  compare.setAttribute('aria-label', 'Compare all three themes side by side')
  compare.setAttribute('aria-pressed', 'false')
  compare.title = 'Compare all three themes'
  compare.textContent = 'Compare'
  controls.insertBefore(compare, motion)
  let angle = 0
  function spread(on) {
    stage.classList.toggle('comparing', on)
    compare.setAttribute('aria-pressed', String(on))
    compare.textContent = on ? 'Close' : 'Compare'
    compare.title = on ? 'Return to the selected theme' : 'Compare all three themes'
    ink?.surprise(on)
    if (on) {
      pluck(3)
      if (!reduced.matches) starlight(15, stage)
    }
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
  let visible = false
  const trailer = document.querySelector('video')
  let autoplay = !reduced.matches

  function select(index, manual = false) {
    if (stage.classList.contains('comparing')) spread(false)
    if (index !== current) angle += (index-current+3)%3 === 1 ? 120 : -120
    stage.style.setProperty('--angle', angle+'deg')
    if (manual) pluck(index)
    if (!reduced.matches) starlight(10, stage)
    current = index
    ink?.select(index)
    pictures.forEach((picture, i) => {
      picture.dataset.slot = (i - index + pictures.length) % pictures.length
      choices[i].setAttribute('aria-pressed', String(i === index))
    })
  }

  function sync() {
    clearInterval(timer)
    const playing = autoplay && visible && !document.hidden && (!trailer || trailer.paused)
    if (motion.dataset.playing !== String(playing)) ink?.play(playing)
    if (playing) timer = setInterval(() => select((current + 1) % choices.length), 8200)
    motion.dataset.playing = String(playing)
    motion.textContent = autoplay ? 'Ⅱ' : '▶'
    motion.setAttribute('aria-label', autoplay ? 'Pause animation and theme changes' : 'Play animation and theme changes')
  }

  function play(enabled) {
    if (enabled && stage.classList.contains('comparing')) spread(false)
    autoplay = enabled
    sync()
  }

  choices.forEach((button, index) => button.addEventListener('click', () => {
    play(false)
    select(index, true)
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
  trailer?.addEventListener('play', sync)
  trailer?.addEventListener('pause', sync)
  play(autoplay)
  controls.hidden = false
}
