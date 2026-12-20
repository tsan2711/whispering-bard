// A score for the publisher's name. Each letter has its own pitch and phase.
function illuminate(hero, reduced) {
  const score = Array.from(document.querySelector('.brand').textContent.toLowerCase().replace(/ /g,''), c => (c.charCodeAt(0)-96)/26)
  const canvas = document.createElement('canvas')
  canvas.className = 'wind'
  canvas.setAttribute('aria-hidden','true')
  document.body.prepend(canvas)
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false})
  let frame=0, last=0, seconds=0, beat=3, playing=false, theme=0
  let cursor=0, x=.75, y=.5, mx=x, my=y
  const palettes=[[.14,.8,.76],[1,.57,.18],[.17,.58,1]]
  let secret=false
  const tint=[...palettes[0]]
  // Measure once per layout, then update only compositor transforms while scrolling.
  const blocks = [...document.querySelectorAll('section:not(.hero) > h2, .row, video, dl, ol, details, #contact p')]
  const orbit=hero.querySelector('.stage')
  const scores=Array.from(document.querySelectorAll('section:not(.hero)'), section => {
    const strip=document.createElement('div')
    strip.className='score'
    strip.setAttribute('aria-hidden','true')
    for (const pitch of score) {
      const bar=document.createElement('i')
      bar.style.height=(4+pitch*26)+'px'
      strip.append(bar)
    }
    section.prepend(strip)
    return strip
  })
  let activeUntil=0, marks=[]
  let stops = [], page = 0, height = innerHeight, top = 0, end = 1
  function measure() {
    height = innerHeight
    end = Math.max(1,document.documentElement.scrollHeight-height)
    marks=scores.map(el=>({el,y:el.getBoundingClientRect().top+scrollY}))
    stops = blocks.map(el => ({el, y:el.getBoundingClientRect().top+scrollY - (el.offset || 0)}))
    scroll()
  }
  function scroll() {
    top = scrollY
    page = Math.min(1, Math.max(0, top/end))
    const rise=reduced.matches ? 0 : Math.min(1,Math.max(0,top/height))
    if(top<height*1.2) orbit.style.setProperty('--roll',Math.round(rise*70)+'deg')
    for(const mark of marks) {
      const played=reduced.matches ? 1 : Math.min(1,Math.max(0,(height+top-mark.y)/(.5*height)))
      if(played===mark.played) continue
      mark.played=played
      mark.el.style.transform='scaleX('+played+')'
    }
    activeUntil=performance.now()+700
    for (const item of stops) {
      const {el,y} = item
      const t = reduced.matches ? 1 : Math.min(1,Math.max(0,(height+top-y)/(height*.32)))
      const offset = Math.round(38*(1-t)**3)
      if (el.offset===offset) continue
      el.offset=offset
      el.style.transform=offset ? 'translateY('+offset+'px)' : ''
      el.style.opacity=t===1 ? '' : String(.24+.76*(1-(1-t)**2))
    }
    schedule()
  }
  addEventListener('scroll',scroll,{passive:true})
  new ResizeObserver(() => requestAnimationFrame(measure)).observe(document.body)
  reduced.addEventListener('change',measure)
  if (!gl) return
  const program=gl.createProgram()
  function shader(type, source) {
    const part=gl.createShader(type)
    gl.shaderSource(part,'#version 300 es\n'+source)
    gl.compileShader(part)
    if (!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part))
    gl.attachShader(program,part)
    gl.deleteShader(part)
  }
  shader(gl.VERTEX_SHADER,`
    precision highp float;
    uniform float secret;
    uniform float time, journey, turn, pulse, letters[14];
    uniform vec3 pointer;
    uniform vec2 screen;
    out float across, along, voice, depth, fade;
    // Each pair of vertices describes one edge of a long, twisting strip.
    void main(){
      float id=float(gl_InstanceID);
      int line=gl_InstanceID%14;
      float pitch=letters[line];
      float layer=floor(id/14.);
      float t=float(gl_VertexID/2)/144.;
      float side=float(gl_VertexID%2);
      float u=t*1.36-.18;
      float pace=time*.34+journey*3.4;
      float phase=pitch*6.28+time*.21;
      float h=sin(5.*u+pace);
      float a=.93+.08*h-.69*smoothstep(.47,1.1,u);
      float slope=sin(6.*u-pace*.7+pitch*.26);
      float spread=(float(line)/13.-.5);
      a+=.16*slope+.065*sin(11.*u+phase*.31+pace);
      a+=.42*spread*cos(u*5.-pace+.65);
      a+=.09*sin(8.*u+phase)*pulse;
      // Return the line to the margins as the reader enters the guide.
      float bank=.5+.47*cos(3.8*u+journey*4.+.45*layer);
      a=mix(a,bank+.19*spread+.075*sin(7.*u+phase+pace),turn);
      a+=secret*.16*sin(11.*u+phase+time);
      float width=.006+.072*(.5+.5*sin(8.*u+phase+pace));
      float filigree=1.1/screen.y;
      if(layer==1.) {a+=.018; width=filigree;}
      if(layer==2.) {a-=.018; width=filigree*.7;}
      if(layer==3.) {a+=.02*sin(t*12.+time); width=.23;}
      vec2 p=vec2(u,a);
      vec2 delta=(p-pointer.xy)*vec2(screen.x/screen.y,1.);
      p.y+=pointer.z*.085*exp(-dot(delta,delta)*12.)*sin(time*2.+phase);
      p.y+=(side-.5)*width;
      gl_Position=vec4(p*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      fade=smoothstep(.04,.22,p.y); across=side; along=t; voice=pitch; depth=layer;
    }`)
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform vec3 tint;
    uniform float time,turn,pulse;
    in float across,along,voice,depth,fade;
    out vec4 color;
    void main(){
      float falloff=4.*across*(1.-across);
      float phase=along*14.-time*.9+voice*11.;
      float luster=.5+.5*sin(phase);
      float accent=pow(luster,14.);
      vec3 copper=vec3(1.,.64,.22);
      vec3 hue=mix(tint,copper,step(.65,voice));
      float light=.14*falloff*(.15+luster);
      if(depth>.5) light=.23*(.18+luster)+.56*accent;
      if(depth>1.5) light*=.56;
      if(depth>2.5) light=.06*falloff*falloff;
      vec3 c=mix(hue,vec3(1.,.83,.48),accent*.73);
      float ink=light*fade*(1.+pulse*.55)*(1.-.68*turn);
      float margin=smoothstep(.16,.62,along);
      ink*=mix(.18,.84,margin);
      color=vec4(c*ink,ink);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const u={}
  for(const k of ['secret','time','journey','turn','screen','pulse','pointer','tint','letters'])
    u[k]=gl.getUniformLocation(program,k)
  gl.uniform1fv(u.letters,score)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  gl.clearColor(0,0,0,0)
  function resize() {
    const density=Math.min(devicePixelRatio,1.25,Math.sqrt(780000/(innerWidth*innerHeight)))
    canvas.width=innerWidth*density
    canvas.height=innerHeight*density
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(u.screen,canvas.width,canvas.height)
    schedule()
  }
  function tick(now) {
    frame=0
    const dt=Math.min(.05,(now-last)/1000)
    last=now
    if (playing) seconds+=dt
    beat+=dt
    mx+=(x-mx)*.14
    my+=(y-my)*.14
    cursor*=.96
    tint.forEach((v,i)=>tint[i]+=((secret?[.14,1,.44]:palettes[theme])[i]-v)*.12)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(u.secret,secret?1:0)
    gl.uniform1f(u.time,seconds)
    gl.uniform1f(u.journey,reduced.matches?0:page)
    gl.uniform1f(u.turn,reduced.matches?0:Math.min(1,Math.max(0,top/height)))
    gl.uniform1f(u.pulse,Math.max(0,1-beat*.72))
    gl.uniform3f(u.pointer,mx,my,cursor)
    gl.uniform3fv(u.tint,tint)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,290,score.length*4)
    if(!reduced.matches && ((playing && (top < height*.72 || now<activeUntil)) || beat<1.5)) schedule()
  }
  function schedule() {
    if(gl && !frame && !document.hidden) frame=requestAnimationFrame(tick)
  }
  function point(event) {
    if (!playing || reduced.matches) return
    x=event.clientX/innerWidth
    y=event.clientY/innerHeight
    cursor=1
    activeUntil=performance.now()+900
    schedule()
  }
  addEventListener('pointermove',point,{passive:true})
  addEventListener('pointerdown',point,{passive:true})
  addEventListener('resize',resize)
  document.addEventListener('visibilitychange',schedule)
  resize()
  return {
    surprise(on) {
      secret=on
      beat=reduced.matches?3:0
      if(reduced.matches) tint.splice(0,3,...(secret?[.14,1,.44]:palettes[theme]))
      schedule()
    },
    play(on) {
      playing=on && !reduced.matches
      beat=3
      if (!playing) cursor=0
      schedule()
    },
    select(index) {
      theme=index
      beat=reduced.matches?3:0
      if(reduced.matches && !secret) tint.splice(0,3,...palettes[theme])
      schedule()
    }
  }
}
