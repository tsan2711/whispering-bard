// Home page: the climb from dawn to moonlight. Without WebGL, on slow machines or with reduced motion the films stay.
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const host = document.getElementById('world')
const stops = [...document.querySelectorAll('.stop')], climb = stops.filter(s => !s.classList.contains('wish')), wish = stops.at(-1)
const links = [...document.querySelectorAll('.climb a')], nav = document.querySelector('.climb'), button = document.querySelector('.motion')
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
let world = null, playing = !reduced.matches, on = -1

function read() {
  const h = innerHeight, tops = climb.map(s => s.getBoundingClientRect().top)
  let k = 0; tops.forEach((t, i) => { if (t <= 1) k = i })
  const span = k + 1 < climb.length ? tops[k + 1] - tops[k] : climb[k].offsetHeight, x = clamp(-tops[k] / span)
  const last = climb.at(-1).getBoundingClientRect().bottom, night = wish.getBoundingClientRect().top
  return {k, place: k === climb.length - 1 ? k : k + clamp((x - .34) / .66), low: last, night, seen: last > 0 || night < h, h}
}
function sync() {
  const {place, low, night, seen, h} = read()
  const near = night < h * 1.5 && low < 0 ? 4 : Math.round(place)
  if (near !== on) {
    on = near
    links.forEach(a => a.dataset.to === String(near) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))
    document.body.dataset.sky = stops[near].dataset.mood
  }
  nav.classList.toggle('away', low < h * .75); button.classList.toggle('away', low < h * .75 && night > h * .5)
  if (!world) return
  // Words leave before the camera does and arrive with it.
  for (const s of stops) { const b = s.getBoundingClientRect(), x = -b.top / b.height, w = s.querySelector('.words'); w.style.opacity = s === wish ? '' : (ease(b.top, h * .55, h * .1) || +(b.top <= 0)) * (s === climb.at(-1) ? 1 : 1 - ease(x, .16, .34)); w.inert = w.style.opacity !== '' && +w.style.opacity < .2 }
  low < 0 ? world.jump(4) : world.go(place)
  world.run(seen && !document.hidden)
}

// Films for the plain version of the page.
const films = new IntersectionObserver(entries => { for (const {isIntersecting, target} of entries) { target.near = isIntersecting; film(target) } }, {threshold: .35})
function film(section) { const v = section.querySelector('video'); if (!v) return; if (section.near && playing && !world && !document.hidden) v.play().catch(() => {}); else v.pause() }
for (const s of stops) { films.observe(s); s.querySelector('video')?.addEventListener('playing', e => e.target.classList.add('on')) }

function plain() { if (world) { world.close(); world = null } root.classList.remove('sky3d', 'ready3d'); for (const s of stops) { const w = s.querySelector('.words'); w.style.opacity = ''; w.inert = false; film(s) } sync() }
async function start() {
  if (reduced.matches || navigator.connection?.saveData || (navigator.hardwareConcurrency || 4) < 4 || !document.createElement('canvas').getContext('webgl2')) return
  const at = stops[Math.max(0, on)], from = at.getBoundingClientRect().top
  root.classList.add('sky3d')
  if (scrollY > 9) scrollBy({top: at.getBoundingClientRect().top - from, behavior: 'instant'})
  try {
    const {open} = await import('./media/world/world.js?v=2')
    world = await open(host, {phone: innerWidth < 760, onSlow: plain})
    const {place, low} = read(); world.jump(low < 0 ? 4 : place); world.freeze(!playing)
    for (const s of stops) film(s)
    root.classList.add('ready3d'); sync()
  } catch (error) { console.warn(error); plain() }
}

addEventListener('scroll', sync, {passive: true}); addEventListener('resize', sync)
document.addEventListener('visibilitychange', () => { sync(); stops.forEach(film) })
// Hands on the models: a tap pokes, a sideways drag pulls or turns, the mouse brushes past.
const open3d = e => world && e.isPrimary !== false && e.target.closest?.('.stop') && !e.target.closest('a,button')
let hold = null
document.addEventListener('pointerdown', e => { if (!open3d(e) || e.button) return; hold = {id: e.pointerId, x: e.clientX, y: e.clientY, far: false, on: world.grab(e.clientX, e.clientY)}; root.classList.toggle('holding', hold.on) })
document.addEventListener('mousedown', e => { if (hold?.on) e.preventDefault() })
addEventListener('pointermove', e => {
  if (!world) return
  if (hold && e.pointerId === hold.id) { hold.far ||= Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 7; world.drag(e.clientX, e.clientY) }
  else if (e.pointerType === 'mouse') world.point(e.clientX, e.clientY)
}, {passive: true})
const letGo = tapped => e => { if (!hold || e.pointerId !== hold.id) return; world?.drop(); if (tapped && !hold.far && world && !getSelection().toString()) world.tap(e.clientX, e.clientY); hold = null; root.classList.remove('holding') }
addEventListener('pointerup', letGo(true)); addEventListener('pointercancel', letGo(false))
host.addEventListener('hold', e => root.classList.toggle('over3d', e.detail === 'over'))
button.addEventListener('click', () => { playing = !playing; button.textContent = playing ? 'Pause motion' : 'Play motion'; world?.freeze(!playing); stops.forEach(film) })
button.textContent = playing ? 'Pause motion' : 'Play motion'; button.hidden = false
reduced.addEventListener('change', () => { if (reduced.matches) { playing = false; button.textContent = 'Play motion'; plain() } else location.reload() })
sync(); start()
