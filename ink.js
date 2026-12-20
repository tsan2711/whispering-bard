(()=>{
const choices=[...document.querySelectorAll('.controls button')].slice(0,3)
function accent(){
 const index=choices.findIndex(b=>b.getAttribute('aria-pressed')==='true')
 if(index<0||document.body.dataset.note===String(index))return
 document.body.dataset.note=index
}
const observer=new MutationObserver(accent)
choices.forEach(b=>observer.observe(b,{attributes:true,attributeFilter:['aria-pressed']}))
accent()
const appear=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('seen',e.isIntersecting)))
document.querySelectorAll('.score').forEach(s=>appear.observe(s))
document.querySelectorAll('main section:not(.hero,.trailer)').forEach((s,n)=>{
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
document.body.prepend(canvas)
const kite=document.querySelector('.kite'),motion=document.querySelector('.motion')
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
 p.y+=attr.z*u*(wave*9.+4.*sin(35.*u-2.*time));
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
function fallback(){
 canvas.hidden=true
 kite.innerHTML='<svg viewBox="0 0 100 80" width="100" aria-hidden="true"><path fill="#18212a" d="M7 38L40 4 82 42 50 62Z"/><path fill="var(--tone)" d="M7 38L56 30 50 62Z"/><path fill="none" stroke="var(--tone)" stroke-width="3" d="M50 62Q75 50 100 70"/></svg>'
}
kite.hidden=false
if(!draw)fallback()
canvas.addEventListener('webglcontextlost',()=>{draw=null;fallback()})
const sin=Math.sin,cos=Math.cos,clamp=x=>Math.max(0,Math.min(x,1)),mix=(a,b,u)=>a+(b-a)*u
let w,h,skyH,t=0,last=0,raf=0,px=0,py=0,burst=-10,pulse=-10,paused=false
let color=[.95,.29,.23]
const palette=[color.slice(),[1,.62,.04],[0,.69,.69]]
function frame(now){
 raf=0
 if(document.hidden)return
 const still=paused||reduced.matches||!draw
 if(!still&&now-last<(w<800?24:13)){request();return}
 const dt=Math.min(.055,(now-last)/1000)
 last=now
 if(!still)t+=dt
 const compact=w<901
 const scroll=scrollY,progress=clamp(scroll/(skyH*.54)),s=progress*progress*(3-2*progress)
 const scrolled=clamp(scroll/(skyH*3))
 const lift=still?0:Math.max(0,1-(t-burst)/2.3)
 const gust=still?0:Math.max(0,1-(t-pulse)/1.3)
 const scale=(compact?.65:Math.min(1.25,w/1300))*(1-s*(compact?.79:.61))
 const x=mix(w*(compact?.24:.374),w-(compact?10:40),s)+scale*(sin(t*.82)*35+px*22+lift*sin(t*6)*74)
 const y=mix(skyH*(compact?.885:.815),h*(.45+.19*sin(scroll/310)+.12*scrolled),s)+scale*(sin(t*1.54)*15+py*12-lift*82-gust*28)
 kite.style.transform='translate('+(x-50)+'px,'+(y-42)+'px)'
 canvas.hidden=!draw || (still && scrollY>skyH*.25)
 kite.hidden=still && scrollY>skyH*.25
 kite.style.pointerEvents=s>.25?'none':'auto'
 if(!draw||canvas.hidden)return
 const target=palette[Number(document.body.dataset.note)||0]
 color=color.map((v,i)=>mix(v,target[i],still?1:dt*5))
 cursor=0
 // Each strip shares a centreline. The cross section twists as the wind passes.
 for(let j=0;j<4;j++){
 let ax,ay,bx,by
 for(let i=0;i<=80;i++){
 const u=i/80,phase=u*12-2.1*t-j*.55
 const a=x+u*(w-x+90*(1-s))+s*13*sin(phase)
 const b=y+(1-s)*(u*32+sin(phase)*u*42+sin(u*6-t)*u*32+j*8*u-u**4*h*.26)+s*u*h*.54
 const half=(.14+Math.abs(cos(phase*.66)))*[10,6,2,1][j]*Math.sin(2.92*u+.19)*scale
 const x1=a-half*s,x2=a+half*s,y1=b-half*(1-s),y2=b+half*(1-s)
 if(i){
 vertex(ax,ay,j,u-.0125,1);vertex(bx,by,j,u-.0125,1);vertex(x1,y1,j,u,1)
 vertex(x1,y1,j,u,1);vertex(bx,by,j,u-.0125,1);vertex(x2,y2,j,u,1)
 }
 ax=x1;ay=y1;bx=x2;by=y2
 }
 }
 const tilt=sin(t*1.4)*.17-.09+lift*.7+s*.84
 function point(p,c){
 let [a,b]=p
 vertex(x+scale*(a*cos(tilt)-b*sin(tilt)),y+scale*(a*sin(tilt)+b*cos(tilt)),c,(a+64)/128)
 }
 function tri(c,a,b,d){point(a,c);point(b,c);point(d,c)}
 const top=[-52,-33],tail=[20,24],spine=[-8,-6],left=[-42,43+sin(t*2.7)*13],right=[55,-42+sin(t*2.7+.6)*16]
 tri(0,top,left,spine);tri(1,spine,tail,left);tri(1,top,right,spine);tri(0,spine,right,tail)
 tri(2,top,[-7,-10],right);tri(4,left,[-12,-8],[-7,-6]);tri(5,tail,spine,[42,-26+sin(t*2.7+.6)*14])
 tri(3,left,[-34,16],[-22,15]);tri(4,spine,[-5,-15],[6,-6])
 for(let i=0;i<36;i++){
 const u=(i*.618+t*.045)%1,angle=t+i*4
 const a=x+(w-x)*u,b=y+sin(8*u+i*33+t)*scale*(52+gust*55)-scale*10
 const r=(1+i%5)*scale*(1+gust)
 const c=[1,2,3,6][i%4]
 vertex(a+r*cos(angle),b-r*1.9,c);vertex(a-r,b+r,c);vertex(a+r,b,c)
 }
 draw(w,h,t,color)
 if(!still)request()
}
function request(){if(!raf)raf=requestAnimationFrame(frame)}
function size(){
 w=innerWidth;h=innerHeight;skyH=parseFloat(getComputedStyle(document.querySelector('main'),'::before').height)||h
 const ratio=Math.min(devicePixelRatio,1.4,1800/w,1550/h)
 canvas.width=w*ratio;canvas.height=h*ratio;request()
}
function syncMotion(){
 paused=motion?.dataset.paused==="true"||document.querySelector("video")?.paused===false
 document.body.classList.toggle('paused',paused)
 request()
}
if(motion)new MutationObserver(syncMotion).observe(motion,{attributes:true,attributeFilter:["data-paused"]})
new MutationObserver(()=>{pulse=t;request()}).observe(document.body,{attributes:true,attributeFilter:['data-note']})
kite.addEventListener('click',()=>{burst=t;request()})
addEventListener('pointermove',e=>{if(!reduced.matches&&!paused){px=e.clientX/w-.5;py=e.clientY/h-.5}})
addEventListener('scroll',request,{passive:true})
addEventListener('resize',size)
document.addEventListener('visibilitychange',request)
reduced.addEventListener('change',syncMotion)
for(const ev of ['play','pause'])document.querySelector('video')?.addEventListener(ev,syncMotion)
size();syncMotion()

})()
