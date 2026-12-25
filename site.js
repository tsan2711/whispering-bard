const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Character select: one film at a time, muted, and only while it is on screen.
for (const select of document.querySelectorAll('.select')) {
  const scenes = [...select.querySelectorAll('.scene')]
  const links = [...select.querySelectorAll('.dial a')]
  const button = select.querySelector('.motion')
  let current = scenes[0], playing = !reduced.matches, visible = true

  function sync() {
    for (const scene of scenes) {
      const film = scene.querySelector('.film video')
      if (scene === current && playing && visible && !document.hidden) film.play().catch(() => {})
      else film.pause()
    }
    button.textContent = playing ? 'Pause video' : 'Play video'
  }
  for (const scene of scenes) {
    const film = scene.querySelector('.film video')
    film.addEventListener('playing', () => film.classList.add('on'))
  }
  function show(id) {
    const next = scenes.find(scene => scene.id === 'scene-' + id)
    if (!next) return
    if (next !== current) {
      // The old sky stays underneath until the new one covers it.
      const previous = current
      current = next
      const settle = () => { for (const scene of scenes) { scene.hidden = scene !== current; scene.classList.remove('leaving') } }
      settle()
      document.body.dataset.sky = id.split('-')[0]
      if (!reduced.matches && !document.hidden && current.animate) {
        previous.hidden = false
        previous.classList.add('leaving')
        current.animate([{opacity: 0}, {opacity: 1}], {duration: 500, easing: 'ease-out'}).finished.then(settle, settle)
      }
    }
    for (const link of links) {
      if (link.dataset.scene === id) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
    sync()
  }
  // On the home page the first click shows the spirit; a click on the current one opens its page.
  if (scenes.length > 1) links.forEach((link, i) => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.hasAttribute('aria-current')) return
      event.preventDefault()
      show(link.dataset.scene)
    })
    link.addEventListener('keydown', event => {
      const step = {ArrowLeft: -1, ArrowRight: 1}[event.key]
      if (!step) return
      event.preventDefault()
      const next = links[(i + step + links.length) % links.length]
      next.focus()
      show(next.dataset.scene)
    })
  })
  button.addEventListener('click', () => { playing = !playing; sync() })
  reduced.addEventListener('change', () => { playing = !reduced.matches; sync() })
  document.addEventListener('visibilitychange', sync)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }).observe(select)
  button.hidden = false
  sync()
}

// Skill list: links to the films without JavaScript, a playlist with it.
const player = document.querySelector('.player')
if (player) {
  const film = player.querySelector('video')
  const links = [...player.querySelectorAll('a')]
  for (const link of links) link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    for (const other of links) other.removeAttribute('aria-current')
    link.setAttribute('aria-current', 'true')
    film.poster = link.dataset.still
    film.src = link.href
    film.play().catch(() => {})
    const box = film.getBoundingClientRect()
    if (box.top < 0 || box.bottom > innerHeight) film.scrollIntoView({block: 'center', behavior: reduced.matches ? 'auto' : 'smooth'})
  })
}

// UI Look: three screens on a carousel, by button, click or swipe.
for (const demo of document.querySelectorAll('.demo')) {
  const controls = demo.querySelector('.controls')
  if (!controls) continue
  const stage = demo.querySelector('.stage')
  const pictures = [...stage.querySelectorAll('img')]
  const choices = [...controls.querySelectorAll('button')]
  let current = 0, drag = null, ignoreUntil = 0
  function pick(index) {
    current = index
    pictures.forEach((picture, i) => {
      picture.dataset.slot = (i - index + pictures.length) % pictures.length
      choices[i].setAttribute('aria-pressed', String(i === index))
    })
  }
  choices.forEach((button, i) => button.addEventListener('click', () => pick(i)))
  pictures.forEach((picture, i) => picture.addEventListener('click', () => { if (performance.now() > ignoreUntil) pick(i) }))
  stage.addEventListener('dragstart', event => event.preventDefault())
  stage.addEventListener('pointerdown', event => { if (event.isPrimary && event.button === 0) drag = event })
  addEventListener('pointercancel', () => { drag = null })
  addEventListener('pointerup', event => {
    if (drag?.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.clientX, dy = event.clientY - drag.clientY
    drag = null
    if (Math.abs(dx) < Math.max(36, Math.abs(dy))) return
    ignoreUntil = performance.now() + 320
    pick((current + (dx < 0 ? 1 : pictures.length - 1)) % pictures.length)
  })
  controls.hidden = false
}

// Sky gallery: keep the shown frame until the next one is decoded, then blend once.
for (const gallery of document.querySelectorAll('.gallery')) {
  let image = gallery.querySelector('img')
  const caption = gallery.querySelector('.caption')
  const buttons = [...gallery.querySelectorAll('.presets button')]
  const scenes = [...gallery.querySelectorAll('.locations button')]
  const exposure = gallery.querySelector('.exposure')
  const bar = gallery.querySelector('.compare-bar')
  const divider = exposure?.querySelector('input')
  let scene = scenes[0], active = buttons[0], currentName = active.textContent
  let pinned = null, pinnedName, revision = 0, transition = null, settled = Promise.resolve()

  function label() {
    if (!bar) return
    bar.querySelector('span').textContent = pinned ? pinnedName + '  /  ' + currentName : currentName
    if (pinned) divider.setAttribute('aria-valuetext', `${pinnedName} ${divider.value}%, ${currentName} ${100 - divider.value}%`)
  }
  if (bar) {
    const toggle = bar.querySelector('button')
    const slide = () => { exposure.style.setProperty('--split', divider.value + '%'); label() }
    divider.addEventListener('input', slide)
    toggle.addEventListener('click', () => {
      transition?.finish()
      if (pinned) { pinned.remove(); pinned = null }
      else {
        pinned = image.cloneNode()
        pinned.loading = 'eager'
        pinned.alt = ''
        pinned.className = 'pinned'
        pinnedName = currentName
        exposure.append(pinned, divider)
        divider.value = 50
        slide()
        select(active === buttons[0] ? buttons[Number(bar.dataset.alternate)] : buttons[0])
      }
      divider.hidden = !pinned
      toggle.textContent = pinned ? 'Close comparison' : 'Compare'
      toggle.setAttribute('aria-pressed', String(!!pinned))
      label()
    })
    gallery.addEventListener('keydown', event => { if (event.key === 'Escape' && pinned) { toggle.click(); toggle.focus() } })
    bar.hidden = false
    label()
  }
  const still = () => reduced.matches || document.hidden
  document.addEventListener('visibilitychange', () => { if (still()) transition?.finish() })

  async function select(button) {
    const id = ++revision
    active = button
    const frame = new Image(1280, 720)
    frame.src = scene ? scene.dataset.folder + '/' + button.dataset.src.split('/').pop() : button.dataset.src
    if (transition?.playbackRate === 1) transition.updatePlaybackRate(2)
    try { await frame.decode() }
    catch { if (id === revision) caption.textContent = 'Could not load this view. Try again.'; return }
    if (id !== revision) return
    await settled
    if (id !== revision) return
    if (scene) {
      gallery.dataset.scene = scene.textContent
      for (const key of scenes) key.setAttribute('aria-pressed', String(key === scene))
    }
    currentName = button.textContent
    frame.alt = gallery.dataset.scene + ' in ' + currentName
    if (frame.src !== image.src) {
      const previous = image
      if (still() || !frame.animate) previous.replaceWith(frame)
      else {
        frame.className = 'incoming'
        previous.after(frame)
        transition = frame.animate([{opacity: 0}, {opacity: 1}], {duration: 560, easing: 'cubic-bezier(.36,0,.24,1)'})
        const commit = () => { previous.remove(); frame.classList.remove('incoming'); transition = null }
        settled = transition.finished.then(commit, commit)
      }
      image = frame
    }
    label()
    caption.textContent = gallery.dataset.scene + ' · ' + currentName
    for (const key of buttons) key.setAttribute('aria-pressed', String(key === button))
  }
  for (const key of scenes) key.addEventListener('click', () => {
    if (pinned) bar.querySelector('button').click()
    scene = key
    select(active)
  })
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => select(button))
    button.addEventListener('keydown', event => {
      const step = {ArrowLeft: -1, ArrowRight: 1}[event.key]
      if (!step) return
      event.preventDefault()
      const next = buttons[(i + step + buttons.length) % buttons.length]
      next.focus()
      select(next)
    })
  })
  gallery.querySelector('.presets').hidden = false
}

// Films with controls: poster on approach, one at a time, never off screen.
const posters = new IntersectionObserver(entries => {
  for (const {isIntersecting, target} of entries) if (isIntersecting) {
    target.poster = target.dataset.poster
    posters.unobserve(target)
  }
}, {rootMargin: '200px'})
document.querySelectorAll('video[data-poster]').forEach(film => posters.observe(film))
const films = [...document.querySelectorAll('video[controls]')]
for (const film of films) {
  film.addEventListener('play', () => { for (const other of films) if (other !== film) other.pause() })
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) film.pause() }).observe(film)
  document.addEventListener('visibilitychange', () => { if (document.hidden) film.pause() })
}
