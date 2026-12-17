attribute vec4 attr;
attribute float kind;
uniform vec4 viewport;
uniform vec4 anim;
uniform vec4 scale;
varying vec3 tint;
varying float lamp;
void main(){
  float angle=anim.x, g=anim.y, time=anim.z;
  float c=cos(angle),s=sin(angle);
  vec3 p = vec3(c*position.x+s*position.z,position.y,c*position.z-s*position.x);
  // 枝尖随高度错峰摆动，灯带的行光从下至上依次扫过。
  float sway=sin(time*1.32+position.y*9.+position.x*3.);
  if(kind<.5) {
    p.x+=.009*sway*(1.-p.y)*sin(p.y*7.);
    p.y+=.012*length(p.xz)*cos(1.6*time+position.y*12.+p.x*6.);
  }
  // 灯带的垂坠由当前深度决定，转到背面也与飞星的尾迹对齐。
  if(kind>.5 && kind<1.5) p.y+=.13*(p.z-position.z);
  float tip=anim.w;
  float level=kind>.5 && kind<1.5 ? (position.y+.027-position.z*.13)/1.04 : position.y;
  float age=level-tip;
  float visible=kind>1.5 && kind<2.5 ? smoothstep(-1.17,-1.,-tip) :
    (kind>.5 && kind<1.5 ? smoothstep(-.002,.006,age) : smoothstep(-.015,.114,age-.034*attr.w));
  if(visible<=0.) {gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;return;}
  if(kind<.5 || kind>2.5) {
    float flick=(1.-visible);
    p.xz*=1.+flick*(attr.z-.4)*.64;
    p.y+=.09*flick*attr.w;
  }
  float radius=max(.025,.41*p.y);
  float front=smoothstep(-.62,.28,p.z/radius);
  float f=1./(1.-p.z*.172);
  float delay=.22*(1.-clamp(p.y,0.,1.))+.06*attr.w;
  float w=smoothstep(delay,delay+.72,g);
  float a=6.283185*attr.z+2.2*(1.-w);
  vec2 spread=vec2(sin(a),cos(a))*(.25+attr.w*.89)*max(viewport.xy,vec2(scale.x));
  vec2 point=(p.xy-vec2(0.,.5))*f*scale.x+vec2(0.,.5*scale.x);
  point.x*=scale.w;
  vec2 pixel=viewport.zw+mix(spread+vec2(0.,.46*scale.x),point,w);
  gl_Position=vec4(pixel/viewport.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  float pulse=.78+.22*sin(time*(1.6+attr.w)+attr.z*72.);
  float l=attr.x*pulse*mix(.08,1.,front);
  float twinkle=pow(.5+.5*sin(time*(1.7+attr.z)+attr.w*66.),8.);
  lamp=0.;
  if(kind<.5) {
    vec3 pine=mix(vec3(.006,.30,.115),vec3(.07,.93,.45),attr.z);
    if(attr.z>.85) pine=vec3(.54,1.,.65);
    float ridge=.64+.46*smoothstep(.55,1.,length(p.xz)/radius);
    tint=pine*l*2.85*ridge*(.94+.19*sin(12.*p.y+time*1.52));
    if(attr.w>.977){lamp=1.;tint=vec3(.87,1.,.74)*(.6+2.9*twinkle)*front;}
  } else if(kind<1.5) {
    float wave=fract(level+time/5.);
    l*=.84+1.6*exp(-pow(abs(wave-.5)*22.,2.));
    lamp=step(4.,attr.y);
    tint=mix(vec3(1.,.44,.10),vec3(1.,.91,.69),attr.w)*l*1.35;
  } else if(kind<2.5){
    tint=mix(vec3(.1,.73,.39),vec3(1.,.79,.36),attr.z)*attr.x*pulse*w*1.65;
  } else {
    lamp=1.;
    tint=mix(vec3(1.,.24,.14),vec3(1.,.8,.35),step(.26,attr.w))*l*(2.+2.*twinkle);
  }
  float sz=attr.y*(lamp>.5?6.4:2.4)*mix(.55,1.,w);
  gl_PointSize=max(1.,sz*scale.y*f*clamp(scale.x/495.,.51,1.55));
  tint*=mix(.79,1.,smoothstep(215.,360.,scale.x))*scale.z*mix(.2,1.,w)*visible;
}
