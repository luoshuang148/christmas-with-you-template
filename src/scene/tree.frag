varying vec3 tint;
varying float lamp;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float d=dot(uv,uv);
  if(d>1.) discard;
  float glow=exp(-d*5.);
  if(lamp>.5){
    vec2 q=abs(uv);
    float rays=exp(-min(q.x,q.y)*47.)*max(0.,1.-length(q));
    glow=exp(-d*64.)+.17*exp(-d*6.)+.48*rays*rays;
  }
  gl_FragColor=vec4(tint*glow,1.);
}
