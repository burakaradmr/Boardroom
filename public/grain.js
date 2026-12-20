import * as T from 'three'

// Deterministic texture helpers shared by the lounge and the planters.
// Seeded PRNG only: never Math.random, so the maps are pixel-identical on every load.
// Seeded LCG: a negative or zero seed would collapse it (and NaN the geometry), so normalise.
export const prng=n=>{let s=(Math.abs(Math.round(n))|0)||1;return ()=>((s=s*16807%2147483647)/2147483647)}
export const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h||w})

// Tileable value noise (the lattice wraps, so the canvas tiles without a seam).
export function vnoise(w,h,cx,cy,rand){
  const lat=new Float32Array(cx*cy)
  for(let i=0;i<lat.length;i++) lat[i]=rand()
  const at=(x,y)=>lat[(y%cy)*cy+(x%cx)]
  const out=new Float32Array(w*h)
  for(let y=0;y<h;y++){
    const fy=y/h*cy, y0=fy|0, ty=fy-y0, wy=ty*ty*(3-2*ty)
    for(let x=0;x<w;x++){
      const fx=x/w*cx, x0=fx|0, tx=fx-x0, wx=tx*tx*(3-2*tx)
      const a=at(x0,y0), b=at(x0+1,y0), c=at(x0,y0+1), d=at(x0+1,y0+1)
      const top=a+(b-a)*wx
      out[y*w+x]=top+((c+(d-c)*wx)-top)*wy
    }
  }
  return out
}

// Fractal sum of tileable octaves, 0..1.
export function fbm(w,h,rand,oct=4,cx=4,cy=cx){
  const out=new Float32Array(w*h)
  let amp=1,sum=0
  for(let o=0;o<oct;o++){
    const n=vnoise(w,h,cx<<o,cy<<o,rand)
    for(let i=0;i<out.length;i++) out[i]+=n[i]*amp
    sum+=amp; amp*=.5
  }
  for(let i=0;i<out.length;i++) out[i]/=sum
  return out
}

// Height field (0..1) -> tangent-space normal map canvas (OpenGL convention).
export function normalCanvas(h,w,ht,strength=2){
  const c=canvas(w,ht), g=c.getContext('2d'), img=g.createImageData(w,ht)
  const at=(x,y)=>h[(((y%ht)+ht)%ht)*w+(((x%w)+w)%w)]
  for(let y=0;y<ht;y++)for(let x=0;x<w;x++){
    const dx=(at(x+1,y)-at(x-1,y))*strength, dy=(at(x,y+1)-at(x,y-1))*strength
    const l=Math.hypot(dx,dy,1), i=(y*w+x)*4
    img.data[i]=(-dx/l*.5+.5)*255; img.data[i+1]=(-dy/l*.5+.5)*255; img.data[i+2]=(1/l*.5+.5)*255; img.data[i+3]=255
  }
  g.putImageData(img,0,0); return c
}

// Per-pixel painter: fn(x,y,out) writes 0..255 RGBA.
export function paintCanvas(w,h,fn){
  const c=canvas(w,h), g=c.getContext('2d'), img=g.createImageData(w,h)
  const px=[0,0,0,255]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    fn(x,y,px)
    const i=(y*w+x)*4
    img.data[i]=px[0]; img.data[i+1]=px[1]; img.data[i+2]=px[2]; img.data[i+3]=px[3]
  }
  g.putImageData(img,0,0); return c
}

// Canvas -> tiling texture. Colour maps are sRGB, data maps (normal/rough) stay linear.
export function tex(c,{srgb=true,rx=1,ry=rx,aniso=4}={}){
  const t=new T.CanvasTexture(c)
  t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rx,ry); t.anisotropy=aniso
  if(srgb) t.colorSpace=T.SRGBColorSpace
  return t
}

export const clamp=(v,a,b)=>v<a?a:v>b?b:v
export const smoothstep=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
