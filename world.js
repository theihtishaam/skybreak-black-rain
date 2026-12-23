/* Black Rain | projected harbor, rigid aircraft, optic and weather. */
class World {
  constructor(canvas){
    const T=THREE;
    this.gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.gl.autoClear=false;
    this.camera=new T.PerspectiveCamera(53,1,.04,160);
    this.span=2*Math.tan(53*Math.PI/360);
    this.scene=new T.Scene();
    this.rifle=new Rifle();
    this.scene.fog=new T.FogExp2(0x809ab0,.017);
    const key=(c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);this.scene.add(l)};
    this.scene.add(new T.HemisphereLight(0xddefff,0x475162,1.5));
    key(0xc6e5ff,2.3,-2,6,2);key(0xffaf6c,2.3,6,2,-2);key(0xaccdff,4,-2,4,-4);
    this.flash=new T.PointLight(0xff7931,0,7);this.scene.add(this.flash);
    this.wing=Airframes.frigate();this.scene.add(this.wing.root);
    this.fleet=[];
    for(let heavy of [false,true]){
      let ref=Airframes.drone(heavy);
      for(let i=0;i<5;i++) {
        let root=ref.root.clone();this.scene.add(root);
        this.fleet.push({root,hubs:root.children.slice(1,3)});
      }
    }
    this.rockets=[Airframes.missile(),Airframes.missile()];this.scene.add(...this.rockets);
    this.ads=0;this.last=0;this.death=null;this.drift=0;this.loaded=false;
    const pic=new T.TextureLoader().load('platform.webp',()=>{this.loaded=true;document.body.classList.add('ready');document.querySelector('#start').disabled=false;document.querySelector('#notice').textContent=''},undefined,()=>{
      document.querySelector('#notice').textContent='Harbor artwork missing. Use the complete offline file.';
    });
    pic.magFilter=T.LinearFilter;pic.minFilter=T.LinearMipmapLinearFilter;
    const plane=new T.PlaneGeometry(2,2);
    this.env={sky:{value:pic},ratio:{value:1},clock:{value:0},surge:{value:0},pan:{value:new T.Vector2()},scope:{value:1},glint:{value:new T.Vector3()},sector:{value:0}};
    const sky=new T.Mesh(plane,new T.ShaderMaterial({
      depthWrite:false,depthTest:false,uniforms:this.env,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader:`varying vec2 v;uniform sampler2D sky;uniform float ratio,clock,surge,scope,sector;uniform vec2 pan;uniform vec3 glint;
      float hash(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      void main(){
        vec2 f=vec2(min(1.,ratio/1.777),min(1.,1.777/ratio))/scope;
        vec2 c=.5+(v-.5)*f-clamp(pan*f,-.499+f*.5,.499-f*.5);
        vec3 col=texture2D(sky,c).rgb;
        float d=length((c-vec2(.525,.715))*vec2(1.45,1.));
        col+=vec3(.53,.67,.88)*exp(-4.2*d)*surge*(.3+col.b);
        vec2 wet=c*vec2(64.,113.);
        float wave=fract(clock*1.9+hash(floor(wet)));
        float ring=abs(length(fract(wet)-.5)-.44*wave);
        float drop=(1.-smoothstep(.0,.039,ring))*(1.-wave)*step(.72,hash(floor(wet)+13.));
        col+=step(c.y,.33)*drop*vec3(.25,.33,.44);
        vec2 dist=vec2((v.x-glint.x)*ratio,v.y-glint.y);
        col+=glint.z*vec3(1.,.36,.067)*exp(-9.*length(dist));
        col+=step(c.y,.33)*glint.z*vec3(.71,.29,.115)*exp(-abs(dist.x)*14.)*hash(floor(wet*vec2(1.,4.)));
        float flare=exp(-length((c-vec2(.945,.926))*vec2(15.,10.)));
        col+=flare*vec3(.35,.113,.012)*(.7+.2*sin(clock*16.));
        col*=1.-.55*dot(v-.5,v-.5);
        if(sector>1.5&&sector<2.5)col*=vec3(.65,.83,1.08);
        if(sector>2.5){
          vec2 horizon=vec2((c.x-.39)*1.35,c.y-.52);
          col=col*vec3(1.12,.94,.83)+vec3(.87,.32,.09)*exp(-4.*length(horizon))*(.3+col.b);
        }
        gl_FragColor=vec4(col,1.);
      }`
    }));
    sky.frustumCulled=false;sky.renderOrder=-99;this.scene.add(sky);
    this.resize()
  }
  resize() {
    this.a=innerWidth/innerHeight;
    this.camera.aspect=this.a;this.camera.updateProjectionMatrix();
    this.gl.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2410000/(innerWidth*innerHeight))));
    this.gl.setSize(innerWidth,innerHeight,false);this.env.ratio.value=this.a;
  }
  project(x,y){
    return {x:.5+(x-.5)*this.zoom+this.dx,y:.5+(y-.5)*this.zoom+this.dy}
  }
  place(o,x,y,z,r) {
    const q=this.project(x,y);
    o.position.set((q.x-.5)*z*this.span*this.a,(.5-q.y)*z*this.span,-z);
    o.scale.setScalar(z*this.span*r*this.zoom);
  }
  pose(t,s,aim,reduce,trigger=false) {
    const at=this.project(aim.x,aim.y);
    const pulse=i=>trigger?0:Math.max(0,1-(s.t-s.recoil[i])*11.5);
    const reload=s.reload>0?1-s.reload/s.cycle:0;
    const p=this.rifle.update({t,dt:this.dt,aspect:this.a,aimX:at.x,aimY:at.y,kick:Math.max(pulse(0),pulse(1)),
      leftKick:pulse(0),rightKick:pulse(1),dual:s.dual,reload,ads:this.ads,reduce});
    return Array.isArray(p)?p:[p,p];
  }
  prepare(t,mode,s,aim,reduce){
    const dt=this.dt=Math.max(0,Math.min(.08,t-this.last));this.last=t;
    const play=mode==='play', want=play&&aim.ads&&!s.done&&!s.reload&&!s.dual;
    this.ads+=((want?1:0)-this.ads)*(1-Math.exp(-dt*20));
    if(!play||s.dual)this.ads=0;
    this.zoom=1+.46*this.ads;
    const hit=play&&!reduce?Math.max(0,1-(s.t-s.lastHit)*3)*(1-this.ads):0;
    this.dx=(.5-aim.x)*this.zoom*this.ads+hit*.006*Math.sin(57*t);
    this.dy=(.5-aim.y)*this.zoom*this.ads+hit*.011*Math.cos(38*t);
    if(play){
      // Sample the actual barrel just before recoil. Convert it out of the
      // current zoom so the bullet survives pointer moves and scope changes.
      aim.barrels=target=>this.pose(t,s,target,reduce,true).map(p=>({
        x:.5+(p.x-.5-this.dx)/this.zoom,y:.5+(p.y-.5-this.dy)/this.zoom
      }));
    }
  }
  draw(t,mode,s,aim,kick,reduce,blast){
    const play=mode==='play', motion=reduce?0:1, clock=t*motion;
    if(!play){this.ads=0;this.zoom=1;this.dx=this.dy=0}
    if(!s.win||!play)this.death=null;
    else if(this.death===null)this.death=t;
    const fall=this.death===null?0:Math.min(1.8,t-this.death);
    const sun=this.env, shift=play?.016*(.5-aim.x):.009*Math.sin(clock*.32);
    sun.sector.value=play?s.level:0;sun.clock.value=clock;sun.scope.value=1.05*this.zoom;
    sun.pan.value.set(this.dx+shift*motion,-this.dy+.003*motion*Math.cos(clock*.8));
    sun.surge.value=motion*Math.pow(Math.max(0,Math.sin(clock*.82+1)*.56+.44),66)*.41;
    const pulse=this.project(blast.x,blast.y);
    sun.glint.value.set(pulse.x,1-pulse.y,blast.v);
    const b=s.boss,w=this.wing,mobile=this.a<1;
    w.root.visible=!play||s.t>=19;
    if(w.root.visible) {
      const approach=Math.max(0,(23-s.t)/4);
      const x=play?b.x:(mobile?.537:.687)+.023*Math.sin(clock*.74);
      const y=play?b.y+.28*fall*fall+.055*approach:(mobile?.286:.374)+.022*Math.sin(clock*1.32);
      const r=play?b.span*(1-.51*approach):Math.min(this.a*(mobile?.289:.18),.349);
      this.place(w.root,x,y,play?17+approach*23:9.4,r);
      // Orthogonal flight path keeps engine weak points centered under their hit rings.
      w.root.rotation.set(play?.034*Math.sin(clock):.047,play?.095*Math.cos(clock*.88):-.373+.069*Math.sin(clock*.51),play?b.bank-fall*1.17:-.119+.047*Math.sin(clock*.61));
      w.core.material.opacity=play&&b.open?1:.62;
      for(let i=0;i<2;i++){
        const active=!play||s.engines[i].hp;
        w.fans[i].rotation.z=active?t*(i?-12:12):.66;
        w.pods[i].rotation.x=active?0:.75;
        w.jets[i].material.opacity=active?.65+.13*Math.sin(clock*4):.03;
      }
    }
    for(const craft of this.fleet)craft.root.visible=false;
    const scouts=play?s.targets:mobile?[]:[{x:.451,y:.495,r:.044,phi:1.3},{x:.848,y:.646,r:.072,phi:2.3,heavy:true}];
    scouts.forEach((p,i)=>{
      const {root,hubs}=this.fleet[(p.heavy?5:0)+i];root.visible=true;
      this.place(root,p.x+(play?0:.014*Math.cos(clock+p.phi)),p.y+(play?0:.022*Math.sin(clock*1.4+p.phi)),play?Sortie.depth(p):9,p.r*.95);
      root.rotation.set(.094*Math.sin(clock*2.3+p.phi),(.5-p.x)*.68,.223*Math.cos(clock*2+p.phi));
      hubs.forEach((h,j)=>h.rotation.z=t*(j?1:-1)*29);
    });
    this.rockets.forEach((o,i)=>{
      const m=s.missiles[i];o.visible=!!(play&&m);
      if(!o.visible)return;
      this.place(o,m.x,m.y,Sortie.depth(m),m.r*.95);
      const next=Sortie.missilePath(m,m.u+.002),p=this.project(next.x,next.y);
      o.lookAt((p.x-.5)*this.a*this.span*next.z,(.5-p.y)*this.span*next.z,-next.z);
      o.rotateZ(t*4.3);
    });
    this.flash.position.set((pulse.x-.5)*this.a*9,(.5-pulse.y)*9,-8);
    this.flash.intensity=blast.v*29;
    this.gl.clear();this.gl.render(this.scene,this.camera);
    if(play) {
      this.muzzles=this.pose(t,s,aim,reduce);
      this.muzzle=this.muzzles[1];
      this.gl.clearDepth();this.gl.render(this.rifle.scene,this.rifle.camera);
    }
  }
}
