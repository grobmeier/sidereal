uniform sampler2D dayMap, nightMap, clouds, galaxy, terrain;
uniform vec2 size, center;
uniform float planetF, skyF, distanceToEarth, tilt, turn, progress, time, daylight;
uniform mat3 globeFrame, skyFrame, equator;
uniform vec3 sunlight, sun;
varying vec2 coord;
const float pi=3.14159265359;
const float tau=6.28318530718;

float rand(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec2 sphereUV(vec3 n) {
  return vec2(atan(n.y,n.x)/tau+.5,asin(clamp(n.z,-1.,1.))/pi+.5);
}
vec3 nebula(vec3 v) {
  vec2 uv=sphereUV(v);
  uv.x=1.-uv.x;
  vec3 field=texture2D(galaxy,uv).rgb;
  float m=dot(field,vec3(.33,.51,.16));
  return max(vec3(0.),(vec3(.21,.33,.64)*sqrt(m)+vec3(.68,.57,.46)*field)-.024);
}
float specks(vec2 p,float spacing,float threshold) {
  vec2 id=floor(p/spacing);
  float r=rand(id);
  vec2 d=fract(p/spacing)-.12-.76*vec2(rand(id+25.),rand(id-12.));
  float l=length(d)*spacing;
  float amp=smoothstep(threshold,1.,r);
  float star=exp(-l*l/(.22+amp*.75));
  if(spacing>40.) star+=.155*exp(-l*.35)+.25*exp(-min(abs(d.x),abs(d.y))*spacing*3.-l*.57);
  return amp*star;
}
vec3 outerSpace(vec2 p,vec3 ray) {
  vec3 base=vec3(.011,.022,.047)+vec3(.012,.019,.035)*smoothstep(.15,.83,coord.x);
  vec3 v=normalize(vec3(.7,-.46,.57)+vec3(ray.x*.94+ray.y*.37,ray.x*.25-ray.y*.8, -ray.x*.65-ray.y*.43));
  base+=.55*nebula(v);
  vec2 st=p+vec2(time*.31,0.);
  float a=specks(st,7.,.68)*.58+specks(st+145.,17.,.72)*.89;
  float b=specks(st,58.,.77);
  base+=a*vec3(.78,.87,1.)+b*vec3(1.,.96,.89);
  return base;
}
// Resolve the light density into small warm street patterns during the approach.
float district(vec2 p) {
  vec2 id=floor(p);
  vec2 cell=fract(p)-.5;
  float a=rand(id);
  float row=exp(-19.*min(abs(cell.x),abs(cell.y)));
  float lamps=smoothstep(.55,1.,a)*exp(-14.*dot(cell,cell));
  return .068+row*(.21+a*.61)+lamps*1.65;
}
vec3 orbit(vec2 p) {
  vec3 ray=normalize(vec3((p-center)/planetF,-1.));
  float cs=cos(tilt),sn=sin(tilt);
  ray.yz=mat2(cs,sn,-sn,cs)*ray.yz;
  float ct=cos(turn),st=sin(turn);
  ray.xy=mat2(ct,-st,st,ct)*ray.xy;
  float d=distanceToEarth;
  float b=d*length(ray.xy);
  vec3 sky=outerSpace(p,ray);
  vec3 limb=globeFrame*normalize(vec3(ray.xy*max(.001,-ray.z),dot(ray.xy,ray.xy)));
  float light=dot(sunlight,limb);
  float glow=clamp(.39+.76*light,.12,1.);
  vec3 blue=vec3(.12,.48,1.);
  float edge=max(0.,b-1.);
  float fade=1.-smoothstep(.42,.79,progress);
  vec3 air=(blue*(exp(-edge*65.)*.66+exp(-edge*10.)*.21)+vec3(.34,.7,1.)*exp(-edge*260.))*glow;
  if (ray.z>=0. || b>=1.) return sky+air*fade;
  float disc=sqrt(max(0.,1.-b*b));
  vec3 pos=normalize(vec3(0.,0.,d)+ray*(-ray.z*d-disc));
  vec3 n=globeFrame*pos;
  vec2 uv=sphereUV(n);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  vec3 earth=textureGrad(dayMap,uv,dx,dy).rgb;
  vec3 night=textureGrad(nightMap,uv,dx,dy).rgb;
  vec2 cuv=uv+vec2(time*.000063,0.)+ray.xy*.00045;
  float cloud=textureGrad(clouds,cuv,dx,dy).r;
  float shade=textureGrad(clouds,cuv+vec2(.0009,-.00015),dx,dy).r;
  float l=dot(n,sunlight);
  float lit=smoothstep(-.16,.19,l);
  float sea=smoothstep(.02,.13,earth.b-earth.r);
  vec3 surface=mix(earth*vec3(.89,.97,1.08),earth*vec3(.19,.62,1.09),sea);
  vec3 land=surface*(1.-.4*shade);
  land=mix(land,vec3(.97,.985,1.),cloud*.87);
  vec3 daySide=land*(.46+.76*sqrt(max(l,0.)))+vec3(.014,.059,.11);
  vec3 dark=surface*vec3(.09,.16,.28)+vec3(.006,.021,.047)+cloud*vec3(.069,.105,.17);
  float lights=max(0.,night.r-.068)*1.8;
  if(progress>.3) {
    vec2 grid=uv*vec2(1.,.5)*92000.;
    float detail=district(grid)+.6*district(mat2(.83,.56,-.56,.83)*grid*.38);
    lights*=mix(1.,detail,smoothstep(.30,.57,progress));
    float highCloud=texture2D(clouds,uv*17.+vec2(.02*time,.0)).r;
    float veil=smoothstep(.42,.68,progress)*highCloud;
    dark+=vec3(.11,.18,.27)*veil;
    lights*=1.-.75*veil;
  }
  dark+=vec3(1.,.59,.23)*lights*(1.-cloud*.42)+vec3(.18,.37,.45)*lights*lights;
  vec3 ground=mix(dark,daySide,lit);
  float rim=1.-disc;
  ground+=glow*vec3(.09,.41,1.)*(pow(rim,2.4)*.86+pow(rim,12.)*.66)*fade;
  ground+=glow*vec3(.7,.93,1.)*pow(rim,19.)*fade;
  return ground;
}
vec3 landscape(vec2 p) {
  vec3 v=skyFrame*normalize(vec3((p-size*.5)/skyF,1.));
  vec3 stars=nebula(equator*v);
  float height=max(0.,v.z);
  float haze=exp(-height*4.);
  float nearSun=pow(max(0.,dot(v,sun)),6.);
  float dusk=smoothstep(-18.,-3.,daylight);
  float dawn=smoothstep(-9.,1.,daylight);
  vec3 dark=mix(vec3(.011,.026,.072),vec3(.058,.136,.244),exp(-height*2.7));
  dark+=stars*1.14;
  dark+=vec3(.10,.033,.014)*exp(-height*7.)*(.6+.4*sin(atan(v.y,v.x)*4.));
  dark+=vec3(.21,.151,.117)*exp(-height*14.);
  vec3 light=mix(vec3(.048,.116,.26),vec3(.39,.357,.45),haze);
  light+=vec3(.53,.19,.04)*haze*(.42+.86*nearSun);
  vec3 color=mix(dark,light,dusk);
  color=mix(color,vec3(.17,.39,.66)+haze*vec3(.62,.27,.12)+nearSun*vec3(.67,.37,.1),dawn);
  float h=atan(-v.y,v.x)/tau;
  if(v.z<.015) {
    float z=texture2D(terrain,vec2(h,.5)).r;
    float m=texture2D(terrain,vec2(h,.5)).g;
    float f=texture2D(terrain,vec2(h,.5)).b;
    vec3 fog=color*.26+vec3(.016,.03,.046);
    color=mix(color,fog,smoothstep(-.001,.001,-v.z-.002-z*.068));
    color=mix(color,fog*.47,smoothstep(-.001,.001,-v.z-.035-m*.086));
    color=mix(color,vec3(.007,.013,.028),smoothstep(-.001,.001,-v.z-.065-f*.128));
    color*=1.-smoothstep(.07,.22,-v.z)*.6;
  }
  return color;
}
void main() {
  vec2 p=coord*size;
  float mixSky=smoothstep(.57,.815,progress);
  vec3 c=vec3(0.);
  if(progress<.83) c=orbit(p);
  if(progress>.57) c=mix(c,landscape(p),mixSky);
  float mist=exp(-pow(abs(progress-.675)*11.,2.));
  if(mist>.001) {
    vec2 uv=(coord-.5)*vec2(size.x/size.y,1.)*.095*(1.15-progress)+vec2(.4,.51-progress*.055);
    float vapor=texture2D(clouds,uv).r;
    c=mix(c,vec3(.19,.35,.56)+vapor*vec3(.6,.58,.56),mist*(.71+.28*vapor));
  }
  c+=(rand(gl_FragCoord.xy)-.5)*.009;
  gl_FragColor=vec4(c,1.);
}
