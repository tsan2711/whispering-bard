(()=>{
const appear=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('seen',e.isIntersecting)))
document.querySelectorAll('.score').forEach(s=>appear.observe(s))
document.querySelectorAll('main section:not(.hero,.trailer,#games)').forEach((s,n)=>{
 if(s.querySelector('.score'))return
 const score=document.createElement('div')
 score.className='score'
 score.setAttribute('aria-hidden','true')
 for(let j=0;j<17;j++){
 const mark=document.createElement('i')
 mark.style.height=(4+Math.abs(Math.sin(j*1.8+n))*22*Math.sin(j*Math.PI/17))+'px'
 mark.style.transitionDelay=j*23+'ms'
 score.append(mark)
 }
 s.prepend(score)
 appear.observe(score)
})
const enter=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(e.isIntersecting){e.target.classList.remove('wait');enter.unobserve(e.target)}
}))
document.querySelectorAll('.score').forEach(s=>{s.parentNode.classList.add('wait');enter.observe(s.parentNode)})
const canvas=document.createElement('canvas')
canvas.id='wind'
canvas.setAttribute('aria-hidden','true')
document.querySelector('main').prepend(canvas)
const motion=document.querySelector('.motion')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:false})
const field=new Float32Array(32000)
let cursor=0
function vertex(x,y,color,u=0,v=0){
 field[cursor++]=x;field[cursor++]=y;field[cursor++]=color;field[cursor++]=u;field[cursor++]=v
}
function renderer(){
 if(!gl)return null
 const program=gl.createProgram()
 function attach(type,source){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 attach(gl.VERTEX_SHADER,`
 layout(location=0) in vec2 pos;
 layout(location=1) in vec3 attr;
 uniform vec2 size;
 uniform float time;
 out vec3 data;
 void main(){
 vec2 p=pos;
 float u=attr.y;
 float wave=sin(21.*u-3.2*time+attr.x*.3);
 p.y+=attr.z*u*(wave*3.+1.5*sin(35.*u-2.*time));
 data=vec3(attr.xy,wave);
 gl_Position=vec4(p/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 }`)
 attach(gl.FRAGMENT_SHADER,`
 in vec3 data;
 uniform vec3 dye;
 uniform float time;
 out vec4 frag;
 void main(){
 float i=data.x;
 vec3 c=i<.5?vec3(.095,.12,.16):i<1.5?dye:i<2.5?vec3(1.,.68,.10):i<3.5?vec3(.01,.64,.63):i<4.5?vec3(.98,.94,.85):i<5.5?dye*.63:vec3(.92,.24,.18);
 float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9,78.23)))*43758.54);
 float fold=.90+.1*data.z;
 float shine=smoothstep(.94,1.,cos(10.*data.y-2.2*time));
 frag=vec4(c*fold+grain*.052+shine*.12,1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1)
 gl.vertexAttribPointer(0,2,gl.FLOAT,false,20,0)
 gl.vertexAttribPointer(1,3,gl.FLOAT,false,20,8)
 const uniform=name=>gl.getUniformLocation(program,name)
 const size=uniform('size'),time=uniform('time'),dye=uniform('dye')
 return (w,h,t,c)=>{
 gl.viewport(0,0,canvas.width,canvas.height)
 gl.clear(gl.COLOR_BUFFER_BIT)
 gl.uniform2f(size,w,h);gl.uniform1f(time,t);gl.uniform3fv(dye,c)
 gl.bufferData(gl.ARRAY_BUFFER,field,gl.DYNAMIC_DRAW,0,cursor)
 gl.drawArrays(gl.TRIANGLES,0,cursor/5)
 }
}
let draw
try{draw=renderer()}catch(e){console.warn(e.message)}
// Draw only while the opening spread is in view.
const opening=document.querySelector('#assets,.hero,.trailer')
const storefront=document.querySelector('#assets')
if(!draw)canvas.classList.add('still')
if(storefront){
 const first=storefront.querySelector('.product')
 function placeStaff(){
  if(storefront.hidden)return
  const items=[...storefront.querySelectorAll('.product:not([hidden])')]
  canvas.hidden=!items.length
  if(!items.length)return
  const edge=storefront.offsetTop+items[0].offsetTop+items[0].offsetHeight
  document.body.style.setProperty('--line-top',edge+'px')
  document.body.style.setProperty('--spread-height',(edge+(innerWidth<=740?110:Math.max(160,innerHeight*.2)))+'px')
 }
 if(first)new ResizeObserver(placeStaff).observe(first)
 addEventListener('resize',placeStaff)
 placeStaff()
}
const video=document.querySelector('#trailer')
const palette=[[.93,.27,.19],[.96,.61,.04],[.0,.63,.66]]
const {sin,cos,PI}=Math
let w,h,visible=false,raf=0,last=0,t=0,beat=-5,chord=-5,tilt=0,scroll=0
let tint=palette[0].slice()
function paused(){
 return reduced.matches||motion?.dataset.paused==='true'||video?.paused===false
}
function request(){
 if(draw && visible && !document.hidden && !raf)raf=requestAnimationFrame(frame)
}
function resize(){
 if(w===canvas.clientWidth && h===canvas.clientHeight)return
 w=canvas.clientWidth; h=canvas.clientHeight
 if(!w||!h)return
 const scale=Math.min(devicePixelRatio,1.4,1850/w)
 canvas.width=w*scale; canvas.height=h*scale
 request()
}
function frame(now){
 raf=0
 if(!visible||document.hidden)return
 const still=paused()
 if(!still && now-last<32){request();return}
 const dt=Math.min(.06,(now-last)/1000)
 last=now
 if(!still)t+=dt
 const target=palette[Number(document.body.dataset.note)||0]
 tint=tint.map((v,i)=>still?target[i]:v+(target[i]-v)*dt*6)
 const mobile=w<=860
 const energy=still?0:Math.max(0,1-(t-beat)/1.65)
 const flare=still?0:Math.max(0,1-(t-chord)/3)
 const sweep=still?0:scroll
 const center=u=>{
  const arc=Math.pow(Math.max(0,u-.68)/.32,2)
  const flow=sin(u*12-t*.85)*.023+sin(u*21-t*.54)*.011
  const pluck=sin(19*u-5*t)*energy*.043
  if(storefront)return h*(.47+flow*3+pluck*1.8+tilt*.04-sweep*.08)
  return h*((mobile?.888:.835)+flow+pluck-(mobile?.026:.48)*arc+tilt*.02-sweep*.085)
 }
 cursor=0
 // Five threads twist around a common musical phrase.
 for(let j=0;j<5;j++){
  let prev,top,bottom
  const pigment=[0,1,0,2,3][j]
  for(let i=0;i<=140;i++){
   const u=i/140,x=u*w
   const twist=sin(13*u-1.3*t+j*.56)
   const y=center(u)+(j-2)*(storefront?3:mobile?4:8)*(twist+flare)
   const radius=.42+Math.pow(Math.abs(twist),4)*[1,4.8,2,.9,1.4][j]*(mobile?.6:1)
   if(i){
    vertex(prev,top,pigment,u-1/140,1);vertex(prev,bottom,pigment,u-1/140,1);vertex(x,y-radius,pigment,u,1)
    vertex(x,y-radius,pigment,u,1);vertex(prev,bottom,pigment,u-1/140,1);vertex(x,y+radius,pigment,u,1)
   }
   prev=x;top=y-radius;bottom=y+radius
  }
 }
 for(let i=0;i<(mobile?26:58);i++){
  const u=(i*.618+t*.024)%1,x=u*w
  const y=center(u)+(storefront?14:mobile?16:34)*sin(i*17+t+u*8)*(1+energy+flare*3)
  const r=(1+i%5)*(1+flare),c=[1,0,2,3,6][i%5],a=t+i
  vertex(x-r,y,c);vertex(x+r*cos(a),y-r*1.8,c);vertex(x+r,y+r*.6,c)
 }
 draw(w,h,t,tint)
 if(!still)request()
}
function sync(){
 document.body.classList.toggle('paused',paused())
 request()
}
document.addEventListener('themechange',e=>{
 document.body.dataset.note=e.detail
 beat=t
 request()
})
document.addEventListener('encore',()=>{chord=t;request()})
if(motion)new MutationObserver(sync).observe(motion,{attributes:true,attributeFilter:['data-paused']})
for(const ev of ['play','pause'])video?.addEventListener(ev,sync)
reduced.addEventListener('change',sync)
document.addEventListener('visibilitychange',request)
canvas.addEventListener('webglcontextlost',()=>{draw=null;canvas.classList.add('still')})
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(storefront?canvas:opening)
new ResizeObserver(resize).observe(canvas)
addEventListener('scroll',()=>{scroll=Math.min(1,scrollY/h);if(!paused())request()},{passive:true})
addEventListener('pointermove',e=>{if(!paused())tilt=e.clientY/h-.5})
resize();sync()
})()
