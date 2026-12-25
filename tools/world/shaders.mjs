export const noise = `
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15; }`

// Shared by everything that sits in the air: far things melt into the horizon.
export const air = `
uniform vec3 uHaze; uniform float uFar;
vec3 air(vec3 c,vec3 ws){ float d=distance(ws,cameraPosition); return mix(c,uHaze,(1.-exp(-max(0.,d-uFar)*.013))*.86); }`

// Colour tells how the skinless mesh moves: red head, green loose hair and cloth, blue waving forearm.
const pose = `
uniform float uTime,uWave,uSway; uniform vec2 uLook; uniform vec3 uHead,uArm; uniform vec3 uPush;
mat3 yaw(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s,0,1,0,s,0,c); }
mat3 pitch(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0,0,c,s,0,-s,c); }
mat3 roll(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0,-s,c,0,0,0,1); }
void pose(inout vec3 p,inout vec3 n,vec4 c){
 float breath=sin(uTime*1.7),up=smoothstep(.55,1.05,p.y);
 float a=uWave*c.b; mat3 w=roll(a); p=uArm+w*(p-uArm); n=w*n;
 float h=c.r*smoothstep(0.,.5,c.r);
 mat3 t=yaw(uLook.x*h)*pitch(-uLook.y*h)*roll(h*.035*sin(uTime*.9)); p=uHead+t*(p-uHead); n=t*n;
 float lag=uTime*2.1-p.y*3.2+p.x*4.; p+=vec3(sin(lag)*.030,cos(lag*.8)*.010,sin(lag*.7+1.)*.026)*c.g*uSway; p-=uPush*c.g*.12;
 p.y+=breath*.0045*up; p.z+=breath*.003*up*(1.-c.r);
}`

export const heroVertex = `
#include <morphtarget_pars_vertex>
uniform float uPull,uLine,uAspect; varying vec3 vN,vW,vP; varying vec2 vUv; varying vec4 vC;
${pose}
void main(){
 #include <begin_vertex>
 #include <morphtarget_vertex>
 vec3 p=transformed,n=normal; pose(p,n,color); vP=p; vC=color; vUv=uv;
 #ifdef IRIS
 p.xy+=vec2(uLook.x*.006,uLook.y*.005);
 #endif
 vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*w;
 #ifdef LINE
 vec2 d=(projectionMatrix*viewMatrix*vec4(vN,0.)).xy; d/=max(length(d),1e-4);
 gl_Position.xy+=d*vec2(1./uAspect,1.)*uLine*clamp(3.2/gl_Position.w,.3,1.5)*gl_Position.w/540.; gl_Position.z+=.00005*gl_Position.w;
 #endif
 if(uPull>0.){ vec4 q=projectionMatrix*viewMatrix*vec4(vW+normalize(cameraPosition-vW)*uPull,1.); gl_Position.z=q.z/q.w*gl_Position.w; }
}`

export const heroFragment = `
uniform sampler2D map,uFaceMap; uniform vec3 uColor,uShade,uDeep,uInk,uSunDir,uNightTint; uniform float uNight,uEdge,uSoft,uShut,uGlow,uTime; uniform vec2 uLook; uniform mat4 uTurn;
varying vec3 vN,vW,vP; varying vec2 vUv; varying vec4 vC;
${noise}
void main(){
 #ifdef LINE
 gl_FragColor=vec4(mix(uInk,uInk*vec3(.55,.55,.95),uNight),1.);
 #else
 vec4 tex=vec4(1.);
 #ifdef MAP
 tex=texture2D(map,vUv);
 #endif
 vec3 view=normalize(cameraPosition-vW),n=normalize(vN)*(gl_FrontFacing?1.:-1.),col;
 #ifdef EYE
 col=tex.rgb; float a=tex.a;
  #ifdef SOLID
  if(a<.3) discard;
  #else
  if(a<.01) discard;
  #endif
  #ifdef IRIS
  float s=smoothstep(.35,.9,min(col.r,col.g)); col+=vec3(1.,.72,.3)*s*uGlow; a*=1.-smoothstep(.7,.95,uShut);
  #endif
 col=mix(col,col*mix(uNightTint,vec3(1.),.35),uNight); gl_FragColor=vec4(col,a);
 #else
 vec3 base=tex.rgb*uColor; float lit=dot(n,uSunDir)*.5+.5,tone,deep;
  #ifdef FACE
  vec3 f=normalize((uTurn*vec4(sin(uLook.x),0.,cos(uLook.x),0.)).xyz),r=normalize((uTurn*vec4(cos(uLook.x),0.,-sin(uLook.x),0.)).xyz);
  float x=dot(uSunDir,r),z=dot(uSunDir,f),turn=acos(clamp(z/max(1e-3,sqrt(x*x+z*z)),-1.,1.))/3.14159;
  tone=smoothstep(-.012,.012,texture2D(uFaceMap,vec2(x>0.?vUv.x:1.-vUv.x,vUv.y)).r-turn); deep=1.;
  #else
  tone=smoothstep(uEdge-uSoft,uEdge+uSoft,lit); deep=smoothstep(uEdge-.26-uSoft*2.,uEdge-.26+uSoft*2.,lit);
  #endif
 col=base*mix(mix(uDeep,uShade,deep),vec3(1.),tone);
  #ifdef HAIR
  float strand=sin(vUv.x*41.+vC.g*9.)*.5+sin(vUv.x*97.)*.3; col*=1.-.10*smoothstep(.35,.9,strand);
  vec3 ball=normalize(vP-vec3(0.,1.14,0.)); float ring=ball.y-view.y*.3+strand*.022;
  col+=vec3(.16,.15,.13)*smoothstep(.50,.53,ring)*(1.-smoothstep(.60,.63,ring))*mix(.35,1.,tone);
  #endif
  #ifdef LIQUID
  float m=dot(normalize(mat3(viewMatrix)*n),vec3(-.42,.66,.62))*.5+.5;
  col=base*mix(mix(vec3(.62,.32,.25),vec3(.86,.62,.50),smoothstep(.1,.36,m)),vec3(1.),smoothstep(.36,.5,m))*mix(uShade,vec3(1.),mix(.45,1.,tone));
  col=mix(col,vec3(1.,.925,.70),smoothstep(.850,.868,m)*mix(1.,.12,smoothstep(.915,.945,m))*(1.-smoothstep(.945,.985,m)*.9)*mix(.55,1.,tone));
  #endif
  #ifdef GOLD
  float g=pow(max(0.,dot(n,normalize(uSunDir+view))),22.); col=base*mix(uDeep,vec3(1.05),smoothstep(.35,.75,(n.y*.5+.5)*.5+lit*.5))+smoothstep(.35,.5,g)*vec3(.55,.5,.38);
  #endif
  #ifdef GALAXY
  vec2 q=vP.xy*5.; float cl=fbm(vec3(q*1.3,uTime*.08)); col=mix(vec3(.03,.018,.16),vec3(.26,.09,.62),smoothstep(.3,.75,cl))+vec3(.05,.4,.7)*smoothstep(.55,.85,cl);
  vec2 k=vP.xy*42.; float hh=hash(vec3(floor(k),1.)); col+=step(.86,hh)*exp(-dot(fract(k)-.5,fract(k)-.5)*38.);
  #endif
 float edge=1.-max(0.,dot(n,view));
  #ifndef FACE
  col+=vec3(1.,.80,.50)*smoothstep(.66,.8,edge)*smoothstep(-.2,.6,dot(n,uSunDir))*.22;
  #endif
 vec3 dark=col*uNightTint+vec3(.30,.30,.80)*smoothstep(.62,.88,edge)*.35;
 col=mix(col,dark,uNight); gl_FragColor=vec4(min(col,base*1.12+.10),1.);
 #endif
 #endif
 #include <colorspace_fragment>
}`

export const propVertex = `
varying vec3 vN,vW,vI; varying vec4 vC; uniform float uTime,uWind; uniform vec4 uHand;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vI=vec3(1.);
 #ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
 #endif
 #ifdef USE_INSTANCING_COLOR
 vI=instanceColor;
 #endif
 vec4 w=modelMatrix*p;
 #ifdef GRASS
 w.xz+=vec2(sin(uTime*2.1+w.x*1.7+w.z)+.5*sin(uTime*4.7+w.x*5.),cos(uTime*1.6+w.z*2.))*uWind*position.y;
 vec2 away=w.xz-uHand.xz; float hand=uHand.w*exp(-dot(away,away)*2.6); w.xz+=normalize(away+1e-4)*hand*position.y*2.2; w.y-=hand*position.y*.55;
 #endif
 vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); vC=vec4(1.);
 #ifdef USE_COLOR_ALPHA
 vC=color;
 #elif defined(USE_COLOR)
 vC=vec4(color,1.);
 #endif
 gl_Position=projectionMatrix*viewMatrix*w; }`

export const propFragment = `
uniform vec3 uSunDir,uPropShade,uPropLight,uTint,uRimLight; uniform float uTime,uLift,uGlow; varying vec3 vN,vW,vI; varying vec4 vC;
${noise}${air}
void main(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),view=normalize(cameraPosition-vW);
 float b=fbm(vW*vec3(3.,1.2,3.))-.5,lit=dot(n,uSunDir)*.5+.5+b*.22,tone=max(uLift,smoothstep(.36,.60,lit));
 vec3 col=vC.rgb*uTint*vI*(1.+b*.3)*mix(uPropShade,uPropLight,tone);
 col+=uRimLight*smoothstep(.55,.95,1.-abs(dot(n,view)))*smoothstep(-.3,.6,dot(n,uSunDir))*.45*(.35+.65*tone);
 col+=vC.rgb*uTint*uGlow; gl_FragColor=vec4(air(col,vW),1.);
 #include <colorspace_fragment>
}`

export const cloudVertex = `
varying vec3 vN,vW; varying float vCrest; uniform float uTime; attribute float crest;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vCrest=clamp(position.y*.35+.45,0.,1.);
 #else
 vCrest=crest; p.y+=sin(uTime*.35+p.x*.13+p.z*.09)*.22;
 #endif
 vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`

export const cloudFragment = `
uniform vec3 uTop,uMid,uLow,uGoldRim,uSunAt; uniform float uTime; varying vec3 vN,vW; varying float vCrest;
${noise}${air}
void main(){ vec3 to=vW-cameraPosition; float far=length(to); vec3 view=-to/far,q=vW+vec3(uTime*.12,0.,0.);
 float b=fbm(q*1.1/(1.+far*.03)+3.)-.5; vec3 n=normalize(normalize(vN)+b*vec3(1.,.6,1.)*.8);
 float lit=(dot(n,normalize(vec3(.55,.62,.25)))*.5+.5)*mix(.62,1.08,vCrest)+b*.12;
 vec3 col=mix(uLow,uMid,smoothstep(.36,.58,lit)); col=mix(col,uTop,smoothstep(.62,.86,lit));
 float glow=pow(max(0.,dot(-view,uSunAt)),14.); col+=uGoldRim*pow(1.-max(0.,dot(n,view)),3.)*(.18+glow)*.6+uGoldRim*glow*.22*vCrest;
 gl_FragColor=vec4(air(col,vW),1.);
 #include <colorspace_fragment>
}`

export const skyVertex = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`
export const skyFragment = `
uniform vec3 uZenith,uMidSky,uHaze,uSunAt,uSunGlow,uGalaxyAt; uniform float uStars,uDisc,uGalaxy,uTime; varying vec3 vD;
${noise}
float dots(vec3 d,float s,float rare){ vec3 p=d*s,i=floor(p); float h=hash(i); if(h>rare) return 0.; vec3 o=vec3(hash(i+3.1),hash(i+7.7),hash(i+1.9))*.6+.2,f=p-i-o; float r=dot(f,f); return exp(-r*90.)*(.55+.45*sin(uTime*(1.+h*30.)+h*900.)); }
void main(){ vec3 d=normalize(vD); float y=d.y;
 vec3 c=mix(uHaze,uMidSky,smoothstep(-.02,.26,y)); c=mix(c,uZenith,smoothstep(.18,.85,y));
 float s=max(0.,dot(d,uSunAt)); c+=uSunGlow*(pow(s,7.)*.40+pow(s,60.)*.55)*uDisc; c=mix(c,vec3(1.,.97,.80),smoothstep(.99885,.99915,s)*uDisc);
 float band=fbm(d*3.+vec3(0.,uTime*.004,0.)); c+=vec3(.55,.30,.75)*smoothstep(.5,.85,band)*.22*uStars;
 if(uStars>.01){ float k=uStars*smoothstep(-.02,.25,y); c+=(dots(d,46.,.16)+dots(d,90.,.10)*.6+dots(d,21.,.05)*1.5)*k; }
 if(uGalaxy>.01){ vec3 r=normalize(cross(vec3(0.,1.,0.),uGalaxyAt)),u=cross(uGalaxyAt,r); vec2 q=vec2(dot(d,r),dot(d,u)*1.5)/.36; float z=step(0.,dot(d,uGalaxyAt)),l=length(q)+1e-3,a=atan(q.y,q.x)+log(l+.06)*2.5-uTime*.05;
  float arm=pow(.5+.5*cos(a*2.),2.4)*smoothstep(1.25,.12,l),cl=fbm(vec3(cos(a),sin(a),l*2.)*3.); c+=z*uGalaxy*(vec3(.75,.30,1.)*arm*(.25+cl)*1.1+vec3(.15,.45,1.)*pow(.5+.5*cos(a*2.+1.3),4.)*smoothstep(1.3,.3,l)*cl+vec3(1.,.80,.92)*exp(-l*l*22.)*1.1); }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`

export const flatVertex = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
// The zodiac wheel behind Star Spirit.
export const wheelFragment = `
uniform float uTime,uShow; varying vec2 vUv; ${noise}
void main(){ vec2 p=vUv*2.-1.; float r=length(p),a=atan(p.y,p.x)+uTime*.03,k=a/6.28318*12.,seg=floor(k),f=fract(k)-.5,w=fwidth(r)*1.2;
 float ring=smoothstep(.70,.70+w,r)*(1.-smoothstep(.95-w,.95,r)); vec3 pastel=vec3(.50,.40,.92)+vec3(.24,.22,.08)*cos(vec3(0.,2.1,4.2)+seg*1.7);
 vec3 c=pastel; float al=ring*.55;
 float line=max(smoothstep(.013,.006,abs(r-.70)),smoothstep(.016,.008,abs(r-.95))); line=max(line,smoothstep(.014,.006,(.5-abs(f))*.52*r)*ring); line=max(line,smoothstep(.008,.003,abs(r-.665))*step(.5,fract(k*6.))); 
 vec2 prev=vec2(0.); float star=0.,thread=0.; vec2 q=vec2(f*.5,(r-.825)*1.9);
 for(int i=0;i<4;i++){ float fi=float(i); vec2 s=vec2(hash(vec3(seg,fi,1.))-.5,hash(vec3(seg,fi,5.))-.5)*vec2(.34,.32); star+=exp(-dot(q-s,q-s)*4200.)+.35*exp(-dot(q-s,q-s)*700.); if(i>0){ vec2 ab=s-prev,t=q-prev; float h=clamp(dot(t,ab)/dot(ab,ab),0.,1.); thread=max(thread,smoothstep(.006,.002,length(t-ab*h))); } prev=s; }
 c=mix(c,vec3(1.,.93,.72),line); c+=(star+thread*.45)*ring; al=max(al,max(line,min(1.,star)*ring)); float halo=exp(-abs(r-.82)*9.)*.20; c=mix(vec3(.9,.8,1.),c,clamp(al*2.,0.,1.));
 gl_FragColor=vec4(c,max(al,halo*(1.-smoothstep(.9,1.,r)))*uShow);
 #include <colorspace_fragment>
}`
export const wingFragment = `
uniform float uTime,uShow,uTouch; varying vec2 vUv; varying vec3 vW; ${noise}
void main(){ vec2 p=vUv; float x=abs(p.x),edge=smoothstep(.80,.93,x)+smoothstep(.05,.02,x)*step(p.y,.93); float cl=fbm(vec3(p*vec2(1.2,3.),uTime*.1)+floor(vW.y*0.));
 vec3 c=mix(vec3(.16,.20,.75),vec3(.62,.32,.92),smoothstep(.25,.7,cl)); c=mix(c,vec3(.40,.85,1.),smoothstep(.58,.85,cl)); c=mix(c,vec3(1.,.70,.90),smoothstep(.55,1.,p.y)*.6);
 vec2 k=p*vec2(9.,34.); float h=hash(vec3(floor(k),2.)); vec2 o=fract(k)-.5; c+=step(.80,h)*exp(-dot(o,o)*30.)*(.6+.4*sin(uTime*3.+h*70.));
 float vein=smoothstep(.10,.02,abs(fract(p.y*7.-x*1.8)-.5)*.5)*.25; c=mix(c,vec3(1.,.92,.68),clamp(edge+vein,0.,1.));
 c+=uTouch*(vec3(.40,.34,.24)+vec3(.5,.45,.3)*exp(-pow((p.y-1.25+uTouch*1.25)*6.,2.)));
 gl_FragColor=vec4(c,mix(.72,1.,clamp(edge,0.,1.))*uShow);
 #include <colorspace_fragment>
}`
export const moonFragment = `
uniform float uTime,uShow; varying vec2 vUv; ${noise}
void main(){ vec2 p=(vUv*2.-1.)*2.4; float r=length(p); float sea=fbm(vec3(p*2.1,1.)+.5*fbm(vec3(p*4.,3.))); vec3 c=mix(vec3(1.,.95,.74),vec3(1.,.985,.90),smoothstep(.35,.65,sea)); c=mix(c,vec3(.98,.86,.62),smoothstep(.35,.85,fbm(vec3(p*1.7+4.,2.)+.6*fbm(vec3(p*3.,8.))))*.45);
 float disc=1.-smoothstep(.992,1.,r),halo=exp(-max(0.,r-1.)*3.4)*.62+smoothstep(.012,.0,abs(r-1.62))*.10; float fade=1.-smoothstep(1.9,2.4,r);
 gl_FragColor=vec4(mix(vec3(1.,.90,.80),c,disc),max(disc,halo*fade)*uShow);
 #include <colorspace_fragment>
}`

// Drifting lights: petals over the dawn, dust round the stars, wisps by the moon, sparks after a tap.
export const moteVertex = `
attribute vec4 seed; uniform float uTime,uScale,uSize,uShow; uniform vec3 uCenter,uSpread,uFlow; varying vec4 vS; varying float vA;
void main(){ vec3 p=(seed.xyz-.5)*uSpread; p+=uFlow*uTime*(.6+seed.w*.8); p=mod(p+uSpread*.5,uSpread)-uSpread*.5; vec3 e=abs(p)/(uSpread*.5);
 p+=vec3(sin(uTime*.7+seed.w*40.),sin(uTime*1.1+seed.x*50.),cos(uTime*.6+seed.y*40.))*.25; vS=seed; vA=(1.-smoothstep(.8,1.,max(e.x,max(e.y,e.z))))*uShow;
 vec4 v=viewMatrix*vec4(p+uCenter,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(90.,uSize*(.5+seed.w)*uScale/-v.z); }`
export const moteFragment = `
uniform float uTime; varying vec4 vS; varying float vA;
void main(){ vec2 p=gl_PointCoord*2.-1.; p.y=-p.y; float a=0.; vec3 c=vec3(1.);
 #if KIND == 0
 float t=uTime*(1.+vS.w*2.)+vS.x*20.; p=mat2(cos(t),-sin(t),sin(t),cos(t))*p; p.x/=.35+.5*abs(sin(t*.8)); a=1.-smoothstep(.8,.95,length(p*vec2(1.5,1.))+.35*p.y); c=mix(vec3(1.,.55,.62),vec3(1.,.86,.62),vS.y);
 #elif KIND == 1
 float s=max(exp(-abs(p.x)*24.)*exp(-abs(p.y)*4.5),exp(-abs(p.y)*24.)*exp(-abs(p.x)*4.5)); a=(s+exp(-dot(p,p)*9.)*.5)*(.5+.5*sin(uTime*2.5+vS.x*60.)); c=mix(vec3(1.,.90,.62),vec3(.75,.80,1.),vS.y);
 #else
 vec2 q=p*1.7; float body=length(vec2(q.x,q.y+.12))-.62; float tip=max(abs(q.x)*1.9+q.y-1.05,-q.y); float d=min(body,tip); float inside=1.-smoothstep(-.03,.03,d); float eyes=1.-smoothstep(.06,.09,length(vec2((abs(q.x)-.22)*1.3,(q.y+.08)*.8)));
 vec3 tint=vS.x<.33?vec3(1.,.93,.55):vS.x<.66?vec3(.72,1.,.95):vec3(1.,.80,.93); c=mix(mix(tint,vec3(1.),.45),vec3(.30,.20,.50),eyes*inside); a=max(inside,exp(-max(0.,d)*4.5)*.42);
 #endif
 gl_FragColor=vec4(c,a*vA);
 #include <colorspace_fragment>
}`
