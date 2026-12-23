/* Original remotely piloted aircraft. Distances are in model units. */
const Airframes=(()=>{
  const T=THREE, tau=Math.PI*2, vec=(a)=>new T.Vector3(...a);
  const ink=0x101922, carbon=0x1d262e, edge=0x586269, shell=0x394551,
        silver=0x88929a, safety=0xe8a335, red=0xff3c1e, white=0xfff3d1;
  const layers=new Map();
  function finish(col,lit){
    let code=col+'-'+lit;
    if(!layers.has(code))layers.set(code,lit?new T.MeshBasicMaterial({color:col}):new T.MeshStandardMaterial({color:col}));
    return layers.get(code)
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.34,flatShading:true});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 coat;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoat=position;');
    shader.fragmentShader='varying vec3 coat;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float rim=pow(1.-max(0.,dot(eye,normal)),3.);
      float grit=fract(sin(dot(floor(coat*310.),vec3(24.64,37.31,12.84)))*4323.68);
      float brushed=fract(sin(floor((coat.y+coat.z*.036)*290.))*731.57);
      vec3 ref=reflect(-eye,normal);
      float band=pow(max(0.,cos((ref.y+.34)*5.7)),17.);
      outgoingLight=outgoingLight*(.81+.32*grit+.12*brushed);
      outgoingLight+=vec3(.31,.45,.6)*(band*.164+.27*rim)*(.67+grit*.51);
      outgoingLight+=vec3(.5,.22,.067)*rim*max(normal.x,0.)*.66;
      #include <opaque_fragment>
    `);
  };
  const unlit=new T.MeshBasicMaterial({vertexColors:true});
  function group(p,x=0,y=0,z=0){let o=new T.Group();if(p)p.add(o);o.position.set(x,y,z);return o}
  function part(p,geo,x,y,z,c,lit=false){let m=new T.Mesh(geo,finish(c,lit));p.add(m);m.position.set(x,y,z);return m}
  const unit=new T.BoxGeometry(),round=new T.SphereGeometry(1,20,12);
  function box(p,x,y,z,w,h,d,c,l=false,rz=0,ry=0,rx=0){
    const m=part(p,unit,x,y,z,c,l);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);return m
  }
  function oval(p,x,y,z,w,h,d,c,l){let m=part(p,round,x,y,z,c,l);m.scale.set(w,h,d);return m}
  function tube(p,a,b,r,d,c,l=false,n=12){
    let A=vec(a),B=vec(b),dir=B.clone().sub(A),m=part(p,new T.CylinderGeometry(d,r,dir.length(),n),...A.lerp(B,.5).toArray(),c,l);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m
  }
  function ring(p,x,y,z,r,w,c,l=false,arc=tau,n=48){return part(p,new T.TorusGeometry(r,w,7,n,arc),x,y,z,c,l)}
  function panel(p,xy,z,d,c,b=.015){
    let shape=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)));
    return part(p,new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:2,bevelSize:b,bevelThickness:b,bevelEnabled:true}),0,0,z,c)
  }
  function combine(parent) {
    parent.updateMatrixWorld(true);
    const inv=parent.matrixWorld.clone().invert(), bins=[[],[]];
    parent.traverse(m=>{if(m.isMesh)bins[+!!m.material.isMeshBasicMaterial].push(m)});
    bins.forEach((meshes,j)=>{
      if(!meshes.length)return;
      let size=0;for(const m of meshes)size+=m.geometry.index?.count||m.geometry.attributes.position.count;
      const p=new Float32Array(size*3), c=new Float32Array(size*3), a=new T.Vector3(),M=new T.Matrix4();let n=0;
      for(const m of meshes) {
        const pos=m.geometry.attributes.position,idx=m.geometry.index;
        M.multiplyMatrices(inv,m.matrixWorld);
        for(let i=0;i<(idx?idx.count:pos.count);i++){
          a.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(M).toArray(p,n);m.material.color.toArray(c,n);n+=3;
        }
        m.removeFromParent();
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(c,3));geo.computeVertexNormals();
      parent.add(new T.Mesh(geo,j?unlit:mat));
    });return parent
  }
  const can=document.createElement('canvas');can.width=can.height=96;const cx=can.getContext('2d'),grad=cx.createRadialGradient(48,48,0,48,48,48);
  [[0,1],[.06,.96],[.18,.62],[.4,.18],[.72,.035],[1,0]].forEach(([k,v])=>grad.addColorStop(k,'rgba(255,255,255,'+v+')'));cx.fillStyle=grad;cx.fillRect(0,0,96,96);
  const flareMap=new T.CanvasTexture(can);
  function glow(p,x,y,z,w,h,c,opacity=1) {
    const m=new T.Sprite(new T.SpriteMaterial({map:flareMap,color:c,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity}));
    m.position.set(x,y,z);m.scale.set(w,h,1);p.add(m);return m
  }
  function optic(p,x,y,z,r){
    const o=group(p,x,y,z);
    tube(o,[0,0,-r*.84],[0,0,0],r*1.18,r,ink,false,32);
    ring(o,0,0,0,r,r*.069,edge);ring(o,0,0,.04*r,r*.86,r*.046,ink);
    oval(o,0,0,.02*r,r*.83,r*.83,r*.29,0x620c06);
    ring(o,0,0,.19*r,r*.64,r*.037,red,true);
    oval(o,0,0,r*.3,r*.43,r*.43,r*.099,0xff3a0f,true);
    oval(o,-.08*r,.07*r,r*.42,r*.25,r*.25,.04*r,0xffeed9,true);
    oval(o,-.285*r,.417*r,r*.32,r*.145,r*.055,r*.05,white,true);
    return o
  }
  function drone(heavy){
    const root=group(),m=group(root),coat=heavy?0x776455:0x455566;
    panel(m,[[-.68,.21],[-.39,.41],[.4,.41],[.68,.21],[.47,-.21],[.24,-.36],[-.24,-.36],[-.47,-.21]],-.49,.96,coat,.064);
    panel(m,[[-.57,.12],[-.29,.29],[.29,.29],[.57,.12],[.41,-.19],[-.41,-.19]],.502,.025,carbon);
    box(m,0,.42,.2,.43,.094,.3,ink);
    for(let j=-3;j<=3;j++)box(m,j*.053,.45,.361,.024,.058,.018,edge);
    optic(m,0,-.04,.68,.28);
    const spin=group(),hubs=[];
    for(const s of [-1,1]){
      const x=s*1.016;
      for(const l of [-1,1])tube(m,[s*.38,l*.11,.14],[x,.17,l*.074],.085,.061,carbon);
      ring(m,x,.16,.12,.474,.068,carbon).rotation.x=1.18;
      ring(m,x,.197,.12,.48,.018,edge).rotation.x=1.18;
      ring(m,x,.16,.12,.49,.026,safety,false,1.07).rotation.set(1.18,0,1.1);
      tube(m,[x,-.08,.22],[x,.38,.019],.161,.109,ink);
      tube(m,[x,.255,.06],[x,.3,.037],.126,.126,safety);
      for(let i=0;i<4;i++){
        const a=i*tau/4;tube(m,[x,0,.16],[x+.45*Math.cos(a),.16+.173*Math.sin(a),.12+.412*Math.sin(a)],.026,.016,edge);
      }
      tube(m,[s*.35,.31,-.27],[s*.62,.94,-.68],.018,.008,ink);
      tube(m,[s*.36,-.3,.24],[s*.58,-.642,.47],.05,.031,ink);
      tube(m,[s*.43,-.66,.48],[s*.68,-.66,.48],.034,.017,carbon);
      box(m,s*.429,.098,.57,.15,.039,.036,red,true);
      box(m,s*.39,.29,.484,.16,.051,.063,safety,false,s*-.53);
      if(heavy) {
        box(m,s*.44,-.22,.02,.194,.27,.63,ink);
        for(let k=-1;k<=1;k++)tube(m,[s*.465,-.218+k*.071,.31],[s*.465,-.218+k*.071,.53],.032,.032,edge);
      }
      const hub=group(root,x,.17,.13);hub.rotation.x=1.18;hubs.push(hub);
    }
    for(let j=0;j<4;j++){const a=j*tau/4;box(spin,.24*Math.cos(a),.24*Math.sin(a),0,.38,.082,.022,ink,false,a+.253)}
    combine(m);combine(spin);
    hubs.forEach(q=>q.add(spin.clone()));
    glow(root,0,-.034,.85,1.9,1.23,0xff3012,.94);glow(root,0,-.04,.87,2.6,.086,0xff4421);
    root.userData.kind=heavy?'brute':'scout';return {root,hubs}
  }
  function frigate(){
    const root=group(),h=group(root),pods=[],fans=[],jets=[];
    // Hull, chin turret, dorsal radiator and split, swept tail.
    panel(h,[[-.365,.017],[-.287,.26],[-.148,.355],[.148,.355],[.287,.26],[.365,.017],[.26,-.198],[.101,-.31],[-.101,-.31],[-.26,-.198]],-.83,1.087,shell,.035);
    panel(h,[[-.309,.084],[-.17,.256],[.17,.256],[.309,.084],[.221,-.127],[0,-.179],[-.221,-.127]],.279,.264,carbon,.027);
    panel(h,[[-.279,.099],[-.152,.198],[.152,.198],[.279,.099],[.159,-.029],[-.159,-.029]],.565,.013,ink,.007);
    optic(h,0,.012,.61,.115);
    oval(h,0,-.269,.31,.143,.118,.139,ink);
    box(h,0,.348,-.251,.245,.071,.76,carbon);
    for(let i=-4;i<=4;i++)box(h,i*.026,.352,.131,.012,.061,.017,edge);
    tube(h,[0,.385,-.36],[0,.459,-.36],.041,.032,carbon);
    oval(h,0,.46,-.356,.158,.028,.129,ink);
    for(const s of [-1,1]) {
      const xy=(pts)=>pts.map(([x,y])=>[x*s,y]);
      tube(h,[s*.218,.133,-.54],[s*.723,.239,-1.62],.146,.036,shell);
      panel(h,xy([[.46,.102],[.812,.64],[.917,.65],[.777,.164],[.72,.072]]),-1.48,.24,shell);
      box(h,s*.771,.431,-1.21,.168,.028,.048,safety,false,.2*s);
      tube(h,[s*.21,.27,-.3],[s*.293,.61,-.61],.008,.005,ink);
      panel(h,xy([[.164,.183],[.35,.229],[.867,.118],[1.14,.073],[1.34,.03],[.97,-.037],[.287,-.079]]),-.43,.65,shell);
      panel(h,xy([[.274,.106],[.844,.035],[.833,-.021],[.281,.032]]),.227,.024,carbon,.007);
      panel(h,xy([[.287,.203],[.494,.184],[.49,.051],[.362,-.093],[.293,-.024]]),-.15,.518,edge);
      box(h,s*.391,.087,.39,.119,.137,.025,ink);
      for(let k=0;k<6;k++)box(h,s*.389,.029+.021*k,.409,.111,.008,.012,edge,false,-.145*s);
      box(h,s*.198,.083,.592,.105,.019,.03,0xff4518,true,s*.336);
      box(h,s*.192,.248,.465,.127,.028,.056,0xffac45,true,-s*.237);
      // Twin launch racks, recessed ports and landing skids.
      box(h,s*.538,-.064,.059,.149,.156,.176,carbon);
      tube(h,[s*.531,-.158,-.14],[s*.531,-.158,.315],.111,.112,shell,false,16);
      tube(h,[s*.531,-.158,.317],[s*.531,-.158,.331],.108,.104,ink);
      for(let j=0;j<7;j++){
        const a=j*tau/7; ring(h,s*.531+.064*Math.cos(a),-.158+.064*Math.sin(a),.336,.019,.004,edge,false,tau,12);
      }
      for(let k of [-1,1])tube(h,[s*.202,-.168,k*.18],[s*.35,-.399,k*.246],.017,.021,carbon);
      tube(h,[s*.35,-.404,-.374],[s*.35,-.404,.401],.023,.023,ink);
      tube(h,[s*.35,-.404,.401],[s*.35,-.36,.465],.023,.017,edge);
      for(let k=0;k<3;k++)tube(h,[s*.051,-.259+.024*k,.409],[s*.051,-.259+.024*k,.68],.011,.011,carbon);
      const pod=group(root,s,.09,.13);pods.push(pod);
      tube(pod,[0,0,-.29],[0,0,.111],.244,.275,shell,false,40);
      tube(pod,[0,0,.119],[0,0,.132],.256,.253,ink,false,48);
      ring(pod,0,0,.137,.261,.017,edge);
      ring(pod,0,0,.136,.225,.009,carbon);ring(pod,0,0,.134,.195,.011,0xff5516,true);
      for(let i=0;i<12;i++){
        let a=i*tau/12;
        ring(pod,0,0,.146,.274,.009,i%3?carbon:safety,false,.34,9).rotation.z=a;
        tube(pod,[.245*Math.cos(a),.245*Math.sin(a),.142],[.245*Math.cos(a),.245*Math.sin(a),.171],.006,.007,silver,false,6)
      }
      box(pod,s*.284,.06,0,.059,.099,.23,carbon);
      box(pod,s*.307,.079,.129,.037,.027,.028,0xff4226,true);
      const rotor=group();
      for(let k=0;k<17;k++){
        let a=k*tau/17;
        box(rotor,.134*Math.cos(a),.134*Math.sin(a),.157,.163,.031,.012,k%2?shell:edge,false,a+.418,.05)
      }
      tube(rotor,[0,0,.16],[0,0,.232],.086,.027,carbon,false,25);
      ring(rotor,0,0,.216,.051,.009,safety);
      combine(pod);combine(rotor);pod.add(rotor);fans.push(rotor);
      jets.push(glow(pod,0,0,.258,.99,.78,0xff6023,.66));
      glow(pod,s*.307,.079,.139,.23,.19,red);
    }
    combine(h);const core=glow(h,0,.021,.701,1.19,.687,red,.68);
    glow(h,0,.015,.7,1.82,.028,0xff4b17,.91);
    return {root,pods,fans,jets,core}
  }
  function missile(){
    const m=group();
    tube(m,[0,0,-1.62],[0,0,.59],.25,.25,silver);
    tube(m,[0,0,.59],[0,0,1.12],.25,.011,ink);
    for(let i=0;i<4;i++){let a=tau*i/4;box(m,.356*Math.cos(a),.356*Math.sin(a),-.98,.346,.062,.72,carbon,false,a)}
    ring(m,0,0,.43,.24,.029,safety);combine(m);glow(m,0,0,-1.76,2.8,2.8,0xff6612);return m
  }
  return {drone,frigate,missile,glow}
})();
