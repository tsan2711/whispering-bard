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
  demo.addEventListener("surprise", event => ink?.surprise(event.detail))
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

// Three optional encounters, local to this visit. No storage or tracking.
for (const demo of document.querySelectorAll('.demo:has(.stage)')) {
  const places=[demo.querySelector('.stage'),document.querySelector('#assets, #features'),document.querySelector('#contact')]
  const note=document.createElement('div')
  note.className='whisper'
  note.setAttribute('role','status')
  document.body.append(note)
  const awake=new IntersectionObserver(entries=>{
    for(const entry of entries) entry.target.classList.toggle('awake',entry.isIntersecting)
  })
  let timeout
  const found=new Set()
  const sprites=places.map((place,i)=>{
    const sprite=document.createElement('button')
    sprite.className='comma'
    sprite.setAttribute('aria-label','Catch the runaway comma')
    const picture=new Image()
    picture.src=new URL('media/comma.svg',document.querySelector('link[rel=stylesheet]').href)
    picture.alt=''
    sprite.append(picture)
    place.append(sprite)
    awake.observe(sprite)
    sprite.addEventListener('click',()=>{
      clearTimeout(timeout)
      if(found.size===3){
        found.clear()
        for(const button of sprites) {
          button.classList.remove('caught')
          button.setAttribute('aria-label','Catch the runaway comma')
        }
        document.body.classList.remove('secret')
        demo.dispatchEvent(new CustomEvent('surprise',{detail:false}))
        note.textContent='Back to blue. For now.'
      } else {
        found.add(i)
        sprite.classList.add('caught')
        sprite.setAttribute('aria-label','Found this comma')
        if(found.size===3){
          document.body.classList.add('secret')
          demo.dispatchEvent(new CustomEvent('surprise',{detail:true}))
          note.textContent='Three commas, one spell. Tap me to turn the sky back.'
          for(const button of sprites) button.setAttribute('aria-label','Restore the night sky')
        } else {
          const hint=!found.has(0)?'by the themes':!found.has(1)?'in the next heading':'near support'
          note.textContent=found.size+' / 3   ·   Psst. Look '+hint+'…'
        }
      }
      timeout=setTimeout(()=>note.textContent='',4200)
    })
    return sprite
  })
}
