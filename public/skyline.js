import * as T from 'three'

// The distant horizon and the aerial view occupy different elevation bands.
// Perspective division keeps the avenue aligned when the viewer turns.
// Day and night are two pixel-aligned photographs (night: Nano Banana edits of the
// day plates, auto-aligned), crossfaded by the real Antalya clock and weather.
// Rain lives on the glass: beads and running drops refract the city behind them.
export function skyline(scene,loader){
 const tex=(url,srgb=true)=>{const t=loader.load(url);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=T.MirroredRepeatWrapping;return t}
 const horizon=tex('/manhattan.png'),avenue=tex('/avenue.png')
 const horizonN=tex('/manhattan_night_photo.jpg'),avenueN=tex('/avenue_night_photo.jpg')
 const hMask=tex('/manhattan_night.png',false) // R channel: sky of the horizon plate
 const GLASS_Z=-3.215
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{horizon:{value:horizon},avenue:{value:avenue},horizonN:{value:horizonN},avenueN:{value:avenueN},hMask:{value:hMask},
   night:{value:0},dusk:{value:0},dawn:{value:0},cloud:{value:0},fog:{value:0},rain:{value:0},snow:{value:0},time:{value:0},glassZ:{value:GLASS_Z}},
  vertexShader:`varying vec3 ray; varying vec3 wpos;
  void main(){ray=position;wpos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D horizon,avenue,horizonN,avenueN,hMask;
  uniform float night,dusk,dawn,cloud,fog,rain,snow,time,glassZ;
  varying vec3 ray; varying vec3 wpos;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}

  // Rain on the window pane (p in metres on the glass). xy: refraction, z: drop coverage
  vec3 rainGlass(vec2 p,float t){
    vec3 o=vec3(0.);
    // resting beads, ~2 cm cells, slowly renewed
    for(int k=0;k<3;k++){
      float sc=k==0?62.:k==1?31.:15.;
      vec2 g=p*sc+float(k)*13.7, id=floor(g), f=fract(g)-.5;
      float life=fract(t*.04+hash(id+5.));
      float on=step(k==2?.74:.45,hash(id))*smoothstep(0.,.08,life)*(1.-smoothstep(.85,1.,life));
      vec2 c=(vec2(hash(id+3.),hash(id+7.))-.5)*.5;
      float r=(.08+.16*hash(id+11.))*(k==0?1.:.85);
      vec2 q=f-c; float d=length(q*vec2(1.,.9));
      float m=smoothstep(r,r*.7,d)*on;                 // soft lens edge, no dark ring
      o.xy-=q/r*m*.34*(.35+.65*d/r); o.z=max(o.z,m);       // a drop is a fisheye: the city hangs upside down in it
    }
    // running drops with a beaded trail, ~11 lanes per metre
    vec2 s=p*vec2(13.,1.); float lane=floor(s.x), n=hash(vec2(lane,1.7));
    float live=step(.42,n);
    float hx=(lane+.5+(hash(vec2(lane,9.))-.5)*.5)/13.;
    float wob=.004*sin(p.y*23.+n*30.);
    float hy=3.15-fract(t*(.05+.09*n)+n*7.)*3.6;
    vec2 dq=(p-vec2(hx+wob,hy))/vec2(.010,.014);
    float head=smoothstep(1.,.35,length(dq))*live;
    o.xy-=dq*.16*head; o.z=max(o.z,head);
    float up=p.y-hy;
    float trail=step(0.,up)*(1.-smoothstep(.0,.45,up))*smoothstep(.0035,.001,abs(p.x-hx-wob))*live;
    float bead=trail*step(.6,hash(vec2(lane,floor(up*40.))));
    o.x+=sign(p.x-hx-wob)*.07*trail; o.y+=.10*bead; o.z=max(o.z,.45*trail+.5*bead);
    return o;
  }

  void main(){
    vec3 d=normalize(ray);
    // where does this pixel's view ray cross the pane? refract the city through the drops there
    vec3 v=normalize(wpos-cameraPosition);
    float tg=(glassZ-cameraPosition.z)/min(v.z,-1e-4);
    vec3 wet=vec3(0.);
    if(rain>0.&&tg>0.) wet=rainGlass((cameraPosition+v*tg).xy,time)*smoothstep(0.,.25,rain);
    d=normalize(d+vec3(wet.xy,0.));

    float az=atan(d.x,-d.z);
    float alt=asin(clamp(d.y,-1.,1.));
    // Horizon plate: cylindrical, 1.30/rad instead of 1.47 so its lower edge reaches alt -.475
    // and has real pixels where it meets the aerial view; .6169 keeps the roofline (plate v .555)
    // at the same altitude, so the skyline itself does not move.
    vec2 h=vec2(.48+az*.50,.6169+alt*1.30);
    // Aerial photo as a true pinhole image: its own camera looks 52.3° down (f), up axis u.
    // A rectilinear projection keeps every building edge straight, exactly like the photo.
    // 0.86x focal widens it until its top edge reaches alt -.414: the plates overlap in the
    // join band instead of both clamping at their border rows (that clamp was the smear).
    float df=max(.25,-.611*d.z-.792*d.y);
    vec2 lo=vec2(.5+.3655*d.x/df,.5+.91504*(.611*d.y-.792*d.z)/df);
    lo.y=clamp(lo.y,.004,.996);
    // The join rides the city, not a latitude: slow harmonics, ~6 screen px of blend.
    float jalt=-.440+.0055*sin(az*16.7+1.3)+.0045*sin(az*6.9-2.1)+.0022*sin(az*43.1+3.7);
    float edge=smoothstep(jalt-.0045,jalt+.0045,alt);
    float seam=1.-smoothstep(0.,.05,abs(alt-jalt));   // the two plates meet inside a band of haze
    float skyHi=smoothstep(.235,.52,alt);
    float skyM=max(texture2D(hMask,h).r,skyHi);

    // ---- day: golden/blue hour + overcast grading of the day plates
    // The two photographs carry different exposure at the join: split the band mean between
    // them (square root) and fade over .24 rad, so it is a gradient, not a step across a line.
    float mh=luma(textureLod(horizon,h,6.).rgb*1.57),ma=luma(textureLod(avenue,lo,6.).rgb*1.38);
    float sq=sqrt(clamp(ma/max(mh,.004),.5,2.));
    float wh=1.-smoothstep(jalt,jalt+.24,alt),wl=smoothstep(jalt-.24,jalt,alt);
    vec3 upper=mix(texture2D(horizon,h).rgb*1.57*(mix(1.,sq,wh)),vec3(.47,.64,.88),skyHi);
    vec3 lower=texture2D(avenue,lo).rgb*1.38*mix(1.,1./sq,wl);
    vec3 duskTint=mix(vec3(1.06,.66,.42),vec3(.50,.50,.58),dawn);
    upper*=mix(vec3(1.),duskTint,dusk*.85); lower*=mix(vec3(1.),duskTint,dusk*.65);
    vec3 duskSky=mix(vec3(.98,.44,.17),vec3(.30,.33,.56),smoothstep(-.02,.40,alt));
    duskSky=mix(duskSky,mix(vec3(.60,.34,.20),vec3(.095,.185,.36),smoothstep(-.02,.27,alt)),dawn); // thin gold band under clear cold blue
    float sunA=az+mix(.70,-.70,dawn), sunH=alt-.20;                    // glow around the low sun, left of the panorama
    duskSky+=mix(vec3(1.25,.56,.17),vec3(.50,.27,.10),dawn)*(.85*exp(-(sunA*sunA*1.6+sunH*sunH*9.))+.5*exp(-(sunA*sunA*9.+sunH*sunH*30.)));
    upper=mix(upper,mix(upper,duskSky,.86),dusk*skyM);
    // rolling cloud deck: broad soft billows, heavy and blue-grey when it rains
    vec2 cp=vec2(az*2.1+time*.004,alt*5.2); float cn=0.,ca=.55;
    if(cloud>.3)for(int i=0;i<4;i++){vec2 ci=floor(cp),cf=fract(cp);cf=cf*cf*(3.-2.*cf);
      cn+=ca*mix(mix(hash(ci),hash(ci+vec2(1,0)),cf.x),mix(hash(ci+vec2(0,1)),hash(ci+vec2(1,1)),cf.x),cf.y);cp=cp*2.07+7.3;ca*=.5;}
    vec3 overcast=mix(vec3(.66,.69,.73),vec3(.105,.125,.160),rain)*(1.+(cn-.5)*(.30+.75*rain));
    lower*=1.-.58*rain; upper*=1.-.58*rain;
    upper=mix(upper,mix(vec3(luma(upper)),upper,.45),cloud*.7);
    upper=mix(upper,overcast,cloud*skyM*(.85+.12*rain));
    lower=mix(lower,mix(vec3(luma(lower)),lower,.5),cloud*.6)*(1.-.18*cloud);
    vec3 dayCol=mix(lower,upper,edge);
    // aerial perspective: the far city (top of the aerial plate) a shade lighter and softer
    float far=smoothstep(-.70,-.34,alt)*(1.-skyM)*.16;
    dayCol=mix(dayCol,luma(dayCol)*vec3(1.02,1.03,1.06)+.02,far);

    // settled snow: pale flat areas of the day photo are roofs, ledges and streets; walls in shade stay dark
    float snowK=0.;
    if(snow>0.){
      vec3 ref=mix(texture2D(avenue,lo).rgb,texture2D(horizon,h).rgb,edge);
      float sl=luma(ref),sb=luma(mix(textureLod(avenue,lo,3.5).rgb,textureLod(horizon,h,3.5).rgb,edge));
      snowK=smoothstep(.16,.50,sl)*smoothstep(-.10,.10,sl-sb*.92)*(1.-skyM)*mix(.92,.50,edge)*smoothstep(0.,.6,snow);
      dayCol=mix(dayCol,luma(dayCol)*vec3(.94,1.,1.09),.55*snow*(1.-skyM));
      dayCol=mix(dayCol,vec3(.70,.77,.87)*(.55+.75*sl),snowK);
      dayCol=mix(dayCol,vec3(.60,.65,.72)*(1.+(cn-.5)*.16),skyM*snow*.75);
    }

    // ---- night: the night plates (overcast by nature); clear nights get a darker sky + stars
    float mn=luma(textureLod(horizonN,h,6.).rgb*1.3),mq=luma(textureLod(avenueN,lo,6.).rgb*1.25);
    float sqN=sqrt(clamp(mq/max(mn,.004),.5,2.));
    vec3 nUp=texture2D(horizonN,h).rgb*1.3*mix(1.,sqN,wh);
    vec3 nSkyTop=mix(vec3(.022,.026,.04),vec3(.07,.062,.066),cloud);
    nUp=mix(nUp,nSkyTop,skyHi);
    vec2 sid=floor(vec2(az,alt)*420.); float srn=hash(sid+vec2(hash(sid.yx+3.7),hash(sid*1.31+9.1))*97.);
    float star=step(.9983,srn)*(.35+.65*fract(srn*7919.))*smoothstep(.12,.3,alt)*smoothstep(.6,.15,cloud)*(1.-fog);
    nUp=mix(nUp,nUp*.45+star*vec3(.9,.92,1.),skyM*(1.-cloud)*.8);
    vec3 nLo=texture2D(avenueN,lo).rgb*1.25*mix(1.,1./sqN,wl);
    vec3 nightCol=mix(nLo,nUp,edge);
    if(snow>0.){ // city glow on fresh snow and in the low cloud
      nightCol=mix(nightCol,nightCol*.8+vec3(.105,.115,.145),snowK*.62);
      nightCol=mix(nightCol,vec3(.118,.104,.108)*(1.+(cn-.5)*.5)+.05*exp(-max(alt,0.)*7.)*vec3(1.,.78,.58),skyM*snow*.85);
    }
    if(night>.15){ // aviation lights on the tallest towers: slow, each on its own rhythm
      vec2 tip[6]; tip[0]=vec2(0.31745,0.97928);tip[1]=vec2(0.40723,0.71823);tip[2]=vec2(0.45281,0.75691);tip[3]=vec2(0.58310,0.76934);tip[4]=vec2(0.67933,0.66989);tip[5]=vec2(0.13099,0.69613);
      for(int i=0;i<6;i++){
        vec2 q=(h-tip[i])*vec2(2.,.769); float bd=dot(q,q), f=float(i);
        float on=smoothstep(.15,.95,.5+.5*sin(time*(1.75+.13*f)+f*2.3));
        nightCol+=vec3(1.,.075,.035)*(1.5*exp(-bd/2.1e-6)+.42*exp(-bd/2.8e-5)+.05*exp(-bd/2.2e-4)*(fog+cloud+snow))*(.015+.985*on*on)*smoothstep(.15,.6,night);
      }
    }
    vec3 col=mix(dayCol,nightCol,night);
    col+=max(nightCol-.16,0.)*dusk*(1.-night)*(1.-skyM)*.55;  // the first office lights come on

    // ---- haze grows toward the horizon; rain dims and veils the city; drops darken at their rims
    vec3 fogCol=mix(mix(vec3(.72,.74,.76),vec3(.150,.172,.205),rain),vec3(.07,.065,.07),night);
    col=mix(col,mix(fogCol,col,.35)*(1.+.25*night),seam*seam*(.06+.5*max(fog,rain)));
    col=mix(col,fogCol,fog*(.35+.55*(1.-smoothstep(.0,.55,abs(alt)))));
    col=mix(col,fogCol*.9,rain*.18*(1.-smoothstep(-.6,.1,-abs(alt))));
    col*=1.-.10*rain;
    if(rain>0.){
      // slanting rain between us and the city, three depths
      for(int i=0;i<3;i++){float f=float(i),sz=70.+f*55.;vec2 rs=vec2((az+alt*.10)*sz,alt*(3.2+f)+time*(5.5-f));
        float rn=hash(vec2(floor(rs.x),floor(rs.y)+f*17.)),rx=abs(fract(rs.x)-.5);
        col+=smoothstep(.16,.0,rx)*step(.80,rn)*smoothstep(0.,.3,fract(rs.y))*smoothstep(1.,.5,fract(rs.y))*rain*mix(.055,.022,night)/(1.+f*.4);}
      // lit like a lens: dark crown, bright foot
      col*=1.+clamp(wet.y*3.2,-.42,.65)*wet.z;
      // at night every drop is a tiny lens: blurred city lights from outside, the warm ceiling from inside
      if(night>.01){
        vec3 bok=textureLod(horizonN,h+wet.xy*.35,3.5).rgb*1.5+textureLod(avenueN,lo+wet.xy*.25,4.).rgb*.5;
        float foot=clamp(wet.y*3.5,0.,1.), crown=clamp(-wet.y*3.5,0.,1.);
        col+=night*wet.z*(bok*(.22+.75*foot)+vec3(.30,.175,.085)*crown*crown*.85);
      }
      // a few lit windows on a dark afternoon
      col+=max(nightCol-.18,0.)*(1.-night)*(1.-skyM)*rain*.55;
    }
    if(snow>0.){
      // falling snow in five depths: far flakes are fine and dense, near ones large, soft and few
      vec3 flake=mix(vec3(.93,.96,1.),vec3(.50,.47,.46),night);
      for(int i=0;i<5;i++){
        float f=float(i),sz=f<.5?130.:f<1.5?68.:f<2.5?40.:f<3.5?22.:11.;
        float gust=.30+.14*sin(time*.21+f*.5);          // the wind leans on the snow, then lets go
        vec2 p=vec2(az*sz-alt*sz*.22+sin(time*(.32+.07*f)+f*2.1)*(.5+.25*f)+time*.34+gust*sin(time*.21),alt*sz+time*(2.0-.14*f))+f*19.3;
        vec2 id=floor(p),q=fract(p)-.5; float rn=hash(id),r2=hash(id+31.7);
        q-=(vec2(r2,hash(id+57.1))-.5)*.62+vec2(.07*sin(time*1.3+rn*40.),0.);
        q.y*=.72; q.x+=q.y*.18;                              // a little motion blur along the fall
        float r=(.045+.085*r2*r2)*(1.+.22*f), soft=f<2.5?.25:0.;
        float on=step(1.-(.62-.07*f)*smoothstep(0.,.9,snow+.15),rn);
        col=mix(col,flake,smoothstep(r,r*soft,length(q))*on*(.45+.55*hash(id+83.))*(f<.5?.55:f<1.5?.66:f<2.5?.70:f<3.5?.46:.24)*mix(1.,.72,night));
      }
      // snow that has settled outside on the rails, deeper in the corners; a breath of frost above it
      vec2 gp=(cameraPosition+v*tg).xy; float bay=abs(fract(gp.x/1.074)-.5)*2.;
      float base=gp.y>1.0?1.0325:.5105, n1=sin(gp.x*5.3+base*9.)*.5+sin(gp.x*13.7+2.)*.3+sin(gp.x*31.)*.12;
      float top=base+(.040+.015*n1+.070*pow(bay,6.))*snow, hgt=gp.y-top;
      float grain=hash(floor(gp*900.));
      vec3 bank=mix(vec3(.90,.95,1.03),vec3(.215,.200,.205),night)*(.66+.34*smoothstep(-.045,0.,hgt))*(.97+.06*grain);
      float frost=exp(-max(hgt,0.)*mix(34.,15.,pow(bay,4.)))*(.45+.55*hash(floor(gp*420.)))*.42;
      col=mix(col,flake*mix(.96,.42,night),frost*snow);
      // ice creeping in from the frame: feathery, thin, gone a hand's width from the edge
      float ex=(1.-bay)*.537, ey=min(gp.y-base,(base>.9?2.75:1.0)-gp.y), edgeD=min(ex,ey);
      if(edgeD<.22){
        vec2 ic=gp*26.; float ri=0.,ra=.6;
        for(int i=0;i<3;i++){vec2 ii=floor(ic),jf=fract(ic);jf=jf*jf*(3.-2.*jf);
          float nn=mix(mix(hash(ii),hash(ii+vec2(1,0)),jf.x),mix(hash(ii+vec2(0,1)),hash(ii+vec2(1,1)),jf.x),jf.y);
          ri+=ra*(1.-abs(nn*2.-1.));ic=mat2(1.6,1.2,-1.2,1.6)*ic+3.1;ra*=.5;}
        float reach=.035+.075*ri+.05*exp(-(ex+ey)*9.);
        float ice=smoothstep(reach,reach*.15,edgeD)*(.35+.65*ri*ri);
        col=mix(col,flake*mix(vec3(.93,.98,1.04),vec3(.50,.52,.60),night),ice*.50*snow);
      }
      col=mix(col,bank,smoothstep(.0025,-.0025,hgt)*step(0.,tg));
    }
    col+=wet.z*.04*mix(vec3(.9),vec3(.25,.22,.2),night);                       // faint wet sheen

    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
 })
 const sky=new T.Mesh(new T.SphereGeometry(58,48,36),mat)
 sky.renderOrder=-5;sky.position.set(-.5,1.53,0);scene.add(sky)
 // A small flock beyond the glazing. Only advances when the room renders.
 const birds=[],wingMat=new T.MeshBasicMaterial({color:0x504f51,side:T.DoubleSide})
 const wing=new T.BufferGeometry()
 wing.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.21,.085,.018,.41,.04,.085,0,0,0,.41,.04,.085,.18,.047,.11],3))
 for(let i=0;i<5;i++){
  const b=new T.Group()
  for(const s of [-1,1]){
    const m=new T.Mesh(wing,wingMat);m.scale.x=s;b.add(m)
  }
  b.scale.setScalar(.42+i*.025)
  b.rotation.y=-.52
  b.userData.moves=true;scene.add(b);birds.push(b)
 }
 let x=-16
 const animate=(dt,t)=>{
   mat.uniforms.time.value=t
   x+=dt*2.05
   if(x>38)x=-38
   birds.forEach((b,i)=>{
     b.position.set(x-i*.91,3.66+Math.sin(i*3.91)*.49+.23*Math.cos(t*.63+i),-26+i*.71)
     b.children.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.24+.46*Math.sin(6*t+i*1.76)))
   })
 }
 animate.setAmbient=a=>{
   for(const k of ['night','dusk','dawn','cloud','fog','rain','snow'])mat.uniforms[k].value=a[k]
   wingMat.color.setHex(a.night>.5?0x0b0b0d:0x504f51)
   birds.forEach(b=>b.visible=a.night<.6&&a.rain<.5&&a.snow<.2)
 }
 animate.raining=()=>mat.uniforms.rain.value>.05
 return animate
}
