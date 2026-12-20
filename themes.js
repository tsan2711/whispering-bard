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
  const stage = demo.querySelector('.stage')
  const compare = document.createElement('button')
  compare.className = 'compare'
  compare.setAttribute('aria-label', 'Compare all three themes side by side')
  compare.setAttribute('aria-pressed', 'false')
  compare.title = 'Compare all three themes'
  compare.textContent = 'Compare'
  controls.insertBefore(compare, motion)
  function spread(on) {
    stage.classList.toggle('comparing', on)
    compare.setAttribute('aria-pressed', String(on))
    compare.textContent = on ? 'Close' : 'Compare'
    compare.setAttribute('aria-label',on?'Close comparison':'Compare all three themes side by side')
    compare.title = on ? 'Return to the selected theme' : 'Compare all three themes'
    if (on) {
      pluck(3)
    }
  }
  compare.addEventListener('click', () => {
    spread(!stage.classList.contains('comparing'))
    sync()
  })
  demo.addEventListener('keydown', event => {
    if (event.key === 'Escape' && stage.classList.contains('comparing')) { spread(false); sync() }
  })
  // Play a closing chord when all three swatches have been tried.
  const heard = new Set()
  let current = 0
  let timer
  let visible = false
  const trailer = document.querySelector('video')
  let autoplay = !reduced.matches
  let chosen = false

  function select(index, manual = false) {
    if (stage.classList.contains('comparing')) spread(false)
    if (manual) pluck(index)
    demo.dispatchEvent(new CustomEvent('themechange',{bubbles:true,detail:index}))
    current = index
    pictures.forEach((picture, i) => {
      picture.dataset.slot = (i - index + pictures.length) % pictures.length
      choices[i].setAttribute('aria-pressed', String(i === index))
    })
  }

  function sync() {
    clearInterval(timer)
    const playing = !chosen && !stage.classList.contains("comparing") && autoplay && visible && !document.hidden && (!trailer || trailer.paused)
    if (playing) timer = setInterval(() => select((current + 1) % choices.length), 8200)
    motion.dataset.playing = String(playing)
    motion.dataset.paused = String(!autoplay)
    motion.textContent = autoplay ? 'Ⅱ' : '▶'
    motion.setAttribute('aria-label', autoplay ? 'Pause animation and theme changes' : 'Play animation and theme changes')
  }

  function play(enabled) {
    if (enabled && stage.classList.contains('comparing')) spread(false)
    if (enabled) chosen = false
    autoplay = enabled
    sync()
  }

  choices.forEach((button, index) => button.addEventListener('click', () => {
    heard.add(index)
    if (heard.size===choices.length) {
      heard.clear()
      pluck(4)
      demo.dispatchEvent(new CustomEvent('encore',{bubbles:true}))
    }
    chosen = true
    select(index, true)
    sync()
  }))
  pictures.forEach((image, index) => image.addEventListener('click', () => {
    if (performance.now() < ignoreUntil) return
    if (current !== index || stage.classList.contains('comparing')) choices[index].click()
    else document.querySelector('.product .copy a')?.click()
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

// Load the selected Unity capture on demand, keeping the previous one while it loads.
for (const gallery of document.querySelectorAll('.gallery')) {
  const image = gallery.querySelector('img')
  const caption = gallery.querySelector('.caption')
  const buttons = [...gallery.querySelectorAll('button')]
  let revision = 0
  async function select(button) {
    const id = ++revision
    const frame = new Image()
    frame.src = button.dataset.src
    try { await frame.decode() }
    catch {
      if (id === revision) caption.textContent = 'Could not load this sky. Try again.'
      return
    }
    if (id !== revision) return
    image.src = frame.src
    image.alt = gallery.dataset.scene + ' in ' + button.textContent
    caption.textContent = gallery.dataset.scene + ' · ' + button.textContent
    for (const key of buttons) key.setAttribute('aria-pressed', String(key === button))
  }
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => select(button))
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return
      event.preventDefault()
      const next = buttons[(i + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length]
      next.focus()
      select(next)
    })
  })
  gallery.querySelector('.presets').hidden = false
}

const solo = document.querySelector('.solo')
if (solo) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function toggle(paused) {
    solo.hidden = reduced.matches
    solo.dataset.paused = String(paused)
    solo.textContent = paused ? '▶' : 'Ⅱ'
    solo.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation')
  }
  solo.onclick = () => toggle(solo.dataset.paused !== 'true')
  reduced.addEventListener('change', () => toggle(reduced.matches))
  toggle(reduced.matches)
}

// Keep real fragment links for no-script browsing and links from product pages.
const productsPanel = document.querySelector('#assets')
const gamesPanel = document.querySelector('#games')
if (productsPanel && gamesPanel) {
  const tabs = [...document.querySelectorAll('.tabs a')]
  const panels = [productsPanel, gamesPanel]
  document.querySelector('.tabs').setAttribute('role','tablist')
  function display(index) {
    panels.forEach((panel,i)=>{
      panel.hidden = i !== index
      tabs[i].setAttribute('aria-selected',String(i===index))
      tabs[i].tabIndex = i===index ? 0 : -1
    })
    document.body.classList.toggle('game-view',index===1)
  }
  function restore() {
    if (location.hash==='#contact') return
    display(location.hash==='#games'?1:0)
    if(['#games','#assets'].includes(location.hash))scrollTo(0,0)
  }
  tabs.forEach((tab,index)=>{
    tab.setAttribute('role','tab')
    tab.setAttribute('aria-controls',panels[index].id)
    panels[index].setAttribute('role','tabpanel')
    panels[index].setAttribute('aria-labelledby',tab.id)
    tab.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
      event.preventDefault()
      if (location.hash!==tab.hash) history.pushState(null,'',tab.hash)
      display(index)
      scrollTo(0,0)
    })
    tab.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End',' '].includes(event.key))return
      event.preventDefault()
      const i=event.key==='Home'?0:event.key==='End'?1:event.key===' '?index:1-index
      tabs[i].click()
      tabs[i].focus()
    })
  })
  display(location.hash==='#games'?1:0)
  window.addEventListener('hashchange',restore)
  window.addEventListener('pageshow',restore)
}
