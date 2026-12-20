// A low-resolution field of coloured ink beneath a sharp, hand-plotted pen stroke.
function illuminate(hero, reduced) {
  const demo = hero.querySelector('.stage')
  const pen = document.createElement('canvas')
  const wash = document.createElement('canvas')
  for (const layer of [wash, pen]) {
    layer.className = 'ink'
    layer.setAttribute('aria-hidden', 'true')
    hero.append(layer)
  }
  const ctx = pen.getContext('2d')
  const gl = wash.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  let paint
  if (gl) {
    const program = gl.createProgram()
    function shader(type, source) {
      const part = gl.createShader(type)
      gl.shaderSource(part, '#version 300 es\n' + source)
      gl.compileShader(part)
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
      gl.attachShader(program, part)
      gl.deleteShader(part)
    }
    shader(gl.VERTEX_SHADER, `
      void main(){
        vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(v*2.-1.,0.,1.);
      }`)
    shader(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec2 size, origin, touch;
      uniform float time, pulse, reach, radius;
      uniform vec3 tint;
      out vec4 color;

      // Turn a strip of pigment back through its own folds.
      float folds(vec2 q) {
        for(int i=1;i<=4;i++){
          float k=float(i);
          q+=.51/k*sin(q.yx*k+vec2(time*.39,-time*.34)+k);
        }
        return sin(q.x+sin(q.y*1.6)+time*.34);
      }
      void main(){
        vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
        vec2 d=(p-origin)*size/radius;
        vec2 m=(p-touch)*size/radius;
        float hit=exp(-dot(m,m)*2.8)*reach;
        float r=length(d);
        float wave=exp(-abs(r-pulse*1.65)*6.)*max(0.,1.-pulse*.47);
        d+=m*hit*.85+d*(.07*wave+.034*sin(time+r*5.));
        float s=folds(d*2.3+vec2(d.y,-d.x)*(.75*r+.15*sin(time*.5)));
        float edge=abs(r-1.02+s*.23);
        float f=folds(d*5.+s+time*.12);
        float strand=pow(abs(f),14.);
        float ring=exp(-edge*3.8);
        float light=ring*(.22+.68*strand)+.6*wave+.23*hit;
        vec3 cold=mix(vec3(.015,.24,.34),tint,.68);
        vec3 c=light*cold+vec3(.92,.62,.21)*pow(ring,6.)*strand;
        c+=vec3(.33,.76,.9)*wave*strand;
        c+=.06*tint*(s+1.)*exp(-abs(r-1.1));
        float mask = origin.x < .6 ? smoothstep(-1.22,-.75,d.y) : smoothstep(-1.7,-1.,d.x);
        color=vec4(c*mask*.84,1.);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const u = {}
    for (const key of ['size','origin','touch','time','pulse','reach','radius','tint']) {
      u[key] = gl.getUniformLocation(program, key)
    }
    paint = () => {
      gl.viewport(0, 0, wash.width, wash.height)
      gl.uniform2f(u.size, wash.width, wash.height)
      gl.uniform2f(u.origin, cx/w, cy/h)
      gl.uniform2f(u.touch, mx/w, my/h)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.pulse, age)
      gl.uniform1f(u.reach, reach)
      gl.uniform1f(u.radius, scale*wash.width/w)
      gl.uniform3fv(u.tint, pigment)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
  let w,h,cx,cy,scale,small,stroke,length
  let mx=0,my=0,x=0,y=0,reach=0,hover=0
  const trail=[]
  let clock=0,age=0,frame=0,last=0,active=false,visible=true,theme=0
  const palette=[[.18,.88,.76],[1,.35,.075],[.08,.54,1]]
  const pigment=[...palette[0]]
  const gold='#ffce79'
  const colors=['#8affea','#ff945b','#72e7ff']
  function resize() {
    const box=pen.getBoundingClientRect()
    const stage=demo.getBoundingClientRect()
    const title=hero.querySelector('h1').getBoundingClientRect()
    w=box.width
    h=box.height
    if (!w || !h) return
    cx=stage.left-box.left+stage.width/2
    cy=stage.top-box.top+stage.height/2
    scale=stage.width*.5
    small=innerWidth<=800
    const ratio=Math.min(devicePixelRatio,1.6,Math.sqrt(2800000/(w*h)))
    pen.width=w*ratio
    pen.height=h*ratio
    ctx.scale(ratio,ratio)
    const density=Math.min(1,980/w,930/h)
    wash.width=w*density
    wash.height=h*density
    // The long descending stroke loops back below the cards.
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    const base=title.bottom-box.top
    const left=title.left-box.left
    const y0=(base-cy+5)/scale
    const x0=(left-cx)/scale
    const start=small ? 'M -1.4 -.62' :
      `M ${x0} ${y0}
       C ${x0+.34} ${y0+.068} -1.56 ${y0-.02} -1.32 ${y0+.025}
       C -1.21 ${y0+.045} -1.2 .18 -1.1 .35`
    path.setAttribute('d',start+` C -.68 1.49 1.38 .65 1.07 -.61
      C .94 -1.17 .24 -1.06 .05 -.9`)
    length=path.getTotalLength()
    stroke=Array.from({length:241},(_,i)=>{
      const p=path.getPointAtLength(length*i/240)
      return [p.x,p.y]
    })
    draw()
  }

  function spark(a,b,r,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.moveTo(a-r,b)
    ctx.quadraticCurveTo(a,b,a,b-r*1.65)
    ctx.quadraticCurveTo(a,b,a+r,b)
    ctx.quadraticCurveTo(a,b,a,b+r*1.65)
    ctx.quadraticCurveTo(a,b,a-r,b)
    ctx.fill()
  }
  // Trace the W and the two turns of the B from the publisher monogram.
  const signature = [
    'M0 34 Q24 -7 17 28 L13 62 L42 18 L34 60 Q55 32 67 6 L50 69',
    'M42 23 C80 -14 126 4 63 36 C119 35 78 79 35 71 C-5 68 54 47 81 52'
  ].map(d => {
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d',d)
    return {shape:new Path2D(d),length:path.getTotalLength()}
  })
  function sign() {
    const [a,b]=stroke[240]
    const width=small ? 32 : 50
    ctx.save()
    ctx.translate(a,b)
    ctx.scale(width/(100*scale),width/(100*scale))
    ctx.translate(-81,-52)
    ctx.lineCap='round'
    ctx.strokeStyle='#ffda94'
    ctx.lineWidth=3
    ctx.shadowColor=colors[theme]
    ctx.shadowBlur=7
    ctx.globalAlpha=.9
    for (const [i,part] of signature.entries()) {
      const progress=Math.min(1,Math.max(0,(age-1.38-i*.37)/.37))
      ctx.setLineDash([part.length,part.length])
      ctx.lineDashOffset=part.length*(1-progress)
      ctx.stroke(part.shape)
    }
    ctx.restore()
  }
  function draw() {
    if (!stroke) return
    paint?.()
    ctx.clearRect(0,0,w,h)
    ctx.save()
    ctx.translate(cx,cy)
    ctx.scale(scale,scale)
    const sweep=Math.min(1,age/1.55)
    const head=Math.floor(240*(1-(1-sweep)**2))
    ctx.globalCompositeOperation='lighter'
    for(let strand=0;strand<5;strand++){
      ctx.beginPath()
      for(let i=0;i<=240;i++){
        const [a,b]=stroke[i]
        const spread=Math.sin(i*.039+clock*.68)*Math.sin(Math.PI*i/240)*(small || a>-1.25 ? 1 : .21)
        ctx.lineTo(a+strand*.009*spread,b+strand*.016*spread)
      }
      ctx.lineWidth=(strand===0?1.45:.65)/scale
      ctx.globalAlpha=strand===0 ? .85 : .56
      ctx.strokeStyle=strand%2?colors[theme]:gold
      ctx.stroke()
    }
    // Fragments follow the stroke at different speeds, with a short accent on selection.
    for(let i=0;i<136;i++){
      const t=(i*.618034+clock*(.046+.013*(i%5)))%1
      const [a,b]=stroke[Math.floor(t*240)]
      const scatter=a < -1.15 ? .012 : .013+.12*Math.sin(t*Math.PI)
      const r=(1.6+1.3*Math.sin(clock*2+i))*(i%13===0?2:.6)
      ctx.globalAlpha=Math.sin(t*Math.PI)
      spark(a+Math.sin(i*71+clock)*scatter,b+Math.cos(i*8+clock)*scatter,r/scale,i%3?gold:colors[theme])
    }
    sign()
    if (sweep<1) {
      const [a,b]=stroke[head]
      ctx.globalAlpha=1-sweep**4
      ctx.shadowColor=gold
      ctx.shadowBlur=16
      spark(a,b,18/scale,'#fffade')
      for(let i=0;i<68;i++){
        const angle=i*2.4
        const r=.56+.73*sweep*(.6+(i%9)/20)
        spark(Math.cos(angle)*r,Math.sin(angle)*r,3*(1-sweep)/scale,i%2?colors[theme]:gold)
      }
    }
    ctx.restore()
    // A tapered double nib follows an actual gesture, then dries away.
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    while (trail.length && clock-trail[0].t>.66) trail.shift()
    for (let i=1;i<trail.length;i++) {
      const a=trail[i-1], b=trail[i]
      const pressure=(1-(clock-b.t)/.66)**2
      const dx=b.x-a.x, dy=b.y-a.y
      const speed=Math.hypot(dx,dy)
      if (speed>120 || b.t-a.t>.14) continue
      ctx.globalAlpha=pressure*.83
      ctx.lineCap='round'
      ctx.lineWidth=.45+pressure*Math.min(3,Math.abs(dx+dy)*.11)
      ctx.strokeStyle=gold
      ctx.beginPath()
      ctx.moveTo(a.x,a.y)
      ctx.lineTo(b.x,b.y)
      ctx.stroke()
      ctx.lineWidth=.8
      ctx.strokeStyle=colors[theme]
      ctx.beginPath()
      ctx.moveTo(a.x-4,a.y+3)
      ctx.lineTo(b.x-4,b.y+3)
      ctx.stroke()
      if (i%4===0) spark(b.x+Math.sin(i)*10,b.y-28*(1-pressure),pressure*3,gold)
    }
    ctx.restore()
  }

  function tick(now) {
    frame=0
    const dt=Math.min(.05,(now-last)/1000)
    if (dt>=.029) {
      last=now
      clock+=dt
      age+=dt
      mx+=(x-mx)*.19
      my+=(y-my)*.19
      reach+=(hover-reach)*.14
      pigment.forEach((v,i)=>pigment[i]+=(palette[theme][i]-v)*.12)
      draw()
    }
    schedule()
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !reduced.matches && (active || age<2.25))
      frame=requestAnimationFrame(tick)
  }
  function point(e) {
    if (!active || reduced.matches) return
    const rect=pen.getBoundingClientRect()
    x=e.clientX-rect.left
    y=e.clientY-rect.top
    hover=1
    trail.push({x,y,t:clock})
    if (trail.length>64) trail.shift()
  }
  hero.addEventListener('pointermove',point)
  hero.addEventListener('pointerdown',point)
  hero.addEventListener('pointerup',e=>{ if (e.pointerType==='touch') hover=0 })
  hero.addEventListener('pointerleave',()=>hover=0)
  document.addEventListener('visibilitychange',schedule)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    schedule()
  }).observe(hero)
  new ResizeObserver(resize).observe(hero)
  return {
    play(on) {
      active=on
      if (!on) {
        age=3
        reach=hover=trail.length=0
        if(frame) cancelAnimationFrame(frame)
        frame=0
        draw()
      }
      schedule()
    },
    select(index) {
      theme=index
      age=reduced.matches?3:0
      if (reduced.matches) {
        pigment.splice(0,3,...palette[theme])
        draw()
      }
      schedule()
    }
  }
}
