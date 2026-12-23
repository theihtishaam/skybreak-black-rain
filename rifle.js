// BLACK RAIN  /  deck carbine + cut-resistant storm glove
// Procedural close-up layer. Geometry, markings and weathering are local.
(() => {
'use strict';
const T=THREE,P=Math.PI,tau=2*P,v=(x,y,z)=>new T.Vector3(x,y,z);
const colors={
  shell:[.255,.282,.306,.37],gun:[.178,.202,.218,.32],dark:[.099,.109,.115,.4],
  rib:[.126,.144,.157,.44],steel:[.331,.354,.357,.22],polish:[.51,.508,.483,.18],
  gasket:[.048,.054,.059,.66],black:[.023,.028,.032,.88],anod:[.322,.301,.268,.37],
  lock:[.574,.267,.078,.37],amber:[.983,.534,.157,.44],silver:[.67,.71,.72,.34],
  leather:[.153,.146,.131,.64],palm:[.188,.193,.169,.75],fabric:[.225,.233,.21,.87],
  cuff:[.095,.109,.116,.90],stitch:[.37,.37,.33,.87],rubber:[.092,.106,.112,.55],
  litz:[.075,.077,.075,.54],lit:[.97,.255,.08,-1],lamp:[.19,.903,.84,-1]
};
let seed=7322;
const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
// Independent high-frequency grain, longer tooling marks, paint loss and water.
function metalMap(){
  const s=512,b=new Uint8Array(4*s*s);
  const addr=(x,y)=>4*((y&511)*s+(x&511));
  for(let i=0;i<b.length;i+=4){
    b[i]=random()*255;b[i+1]=0;b[i+2]=115+random()*25;b[i+3]=0;
  }
  for(let i=0;i<3500;i++){
    let x=random()*s,y=random()*s;
    const a=(random()-.5)*(i<2450?.15:6),n=1+random()**3*66,
    h=5+random()*175,layer=i<2450?2:1;
    for(let j=0;j<n;j++,x+=Math.cos(a),y+=Math.sin(a)){
      const p=addr(x,y)+layer,k=h*Math.sin(j/n*P)*(.21+random()*.79);
      b[p]=Math.min(254,b[p]+k);
    }
  }
  for(let i=0;i<400;i++){
    const x=random()*s,y=random()*s,w=1+random()**3*4.7,h=w*(1+random()*.42);
    for(let j=Math.floor(x-w);j<=x+w;j++)for(let k=Math.floor(y-h);k<=y+h;k++){
      const q=1-((j-x)/w)**2-((k-y)/h)**2;
      if(q>0)b[addr(j,k)+3]=Math.round(Math.pow(q,.65)*254);
    }
  }
  const tex=new T.DataTexture(b,s,s,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
const vertexShader=`
uniform float flash,flip;
attribute vec4 finish;
attribute float edge;
varying vec4 m;
varying vec3 p,n,eye;
varying float wear;
varying vec2 st;
void main(){
 m=finish;p=position;n=normal;
 float slide=step(1.5,edge);
 vec3 moving=position+vec3(0.,0.,slide*sqrt(flash)*1.25);
 eye=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz-moving;
 wear=edge-2.*slide;st=vec2(mix(uv.x,1.-uv.x,flip),uv.y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(moving,1.);
}`;
const fragmentShader=`
uniform sampler2D grit,marks;
uniform float flash;
varying vec4 m;
varying vec3 p,n,eye;
varying float wear;
varying vec2 st;
vec3 unit(vec3 v){return v*inversesqrt(max(dot(v,v),1.e-8));}
float sat(float v){return clamp(v,0.,1.);}
float blob(vec3 d,vec3 axis,float gloss){return pow(sat(dot(d,unit(axis))),gloss);}
void main(){
 vec3 N=normalize(n),V=normalize(eye);
 vec3 a=abs(N);a=pow(a,vec3(4.));a/=a.x+a.y+a.z;
 vec2 uv=(p.zy*a.x+p.zx*a.y+p.xy*a.z)*.071;
 // Use dominant projections on broad faces. Round edges use geometric highlights.
 vec4 b=texture2D(grit,uv);
 vec2 dx=vec2(.001953125,0.);
 float drop=b.a;
 vec3 raw=m.rgb;
 float rough=abs(m.a),grain=b.r-.5;
 if(m.a<0.){gl_FragColor=vec4(raw,1.);return;}
 if(m.a>1.){
   vec4 ink=texture2D(marks,st);
   if(ink.a<.36)discard;
   raw=ink.rgb;rough=.66;
 }
 float mat=smoothstep(.43,.86,rough);
 float tactile=mat*step(m.a,1.);
 float direction=dot(N,V);
 float patina=texture2D(grit,p.xz*.021+p.zy*.027).r;
 float attrition=clamp(.6*wear*patina+b.g*.24,0.,1.);
 float rain=drop*(.95-mat)*.87;
 vec2 corr=vec2(texture2D(grit,uv+dx.xy).a-texture2D(grit,uv-dx.xy).a,texture2D(grit,uv+dx.yx).a-texture2D(grit,uv-dx.yx).a);
 vec3 normal=unit(N+vec3(-corr.y*a.y-corr.x*a.z,-corr.y*(a.x+a.z),-corr.x*(a.x+a.y))*(.61-mat*.4)+(b.rgb-vec3(.5,0.,.51))*(.04+mat*.25)*(.6+wear));
 float textile=abs(sin(33.*(p.z+p.x-p.y*.35))*sin(38.*(p.z*.2+p.x*.5+p.y)));
 raw*=1.+grain*(.16+.31*mat)+(b.b-.5)*.18+(patina-.5)*.105+tactile*(textile-.39)*.20;
 raw=mix(raw,vec3(.51,.532,.548),attrition*(1.-mat));
 // Stipple and salt deposits catch secondary reflections on matte finishes.
 float coat=smoothstep(.15,.4,rough)*(1.-mat);
 raw*=1.-.085*coat*smoothstep(.48,.7,patina);
 if(m.a>.80&&m.a<1.){
   float t=texture2D(grit,(p.xz-.67*p.y)*.002).r;
   raw*=.78+.32*smoothstep(.3,.58,t)+.19*smoothstep(.52,.66,patina);
 }
 vec3 R=reflect(-V,normal);
 float sky=smoothstep(-.27,.56,normal.y);
 float glint=1.-mat*.91;
 float fres=pow(1.-sat(direction),3.);
 float edge=wear*glint;
 float cc=1.-rough*.84;
 float shine=sat(cc+rain*.64+attrition*.15);
 float dark=smoothstep(.028,.115,dot(raw,vec3(.333)));
 vec3 key=unit(vec3(-.55,1.,-.75));
 vec3 warm=unit(vec3(1.,.29,-.44));
 float diffuse=sat(dot(key,normal));
 vec3 light=mix(vec3(.31,.345,.375),vec3(.62,.76,.87),sky)
  +vec3(.54,.625,.73)*diffuse +vec3(.11,.114,.13)*sat(dot(normal,vec3(-.65,.2,.79)));
 float socket=1.-.44*smoothstep(39.,51.,p.z)*(1.-smoothstep(55.,63.,p.z))*(1.-smoothstep(2.75,5.,p.y))*(1.-smoothstep(2.,3.4,abs(p.x)));
 float wet=shine*(.44+.26*glint+.25*fres+.12*edge);
 vec3 refl=vec3(.54,.705,.92)*(smoothstep(.00,.78,R.y)*.145+blob(R,key,9.)*.25);
 refl+=vec3(.75,.878,1.)*(blob(R,key,90.)*.62+blob(R,vec3(-.97,.44,.09),38.)*.46+blob(R,vec3(.21,.91,.49),24.)*.40);
 refl+=vec3(.63,.793,.92)*(.135+.2*grain)*pow(sat(1.-abs(R.y-.34)),14.);
 refl+=vec3(1.,.502,.19)*(blob(R,warm,17.)*.37+blob(R,vec3(-.8,.13,-.48),35.)*.43);
 refl+=vec3(.8,.917,1.)*blob(R,vec3(-.21,.28,-.83),58.)*1.12;
 vec3 cool=vec3(.49,.64,.77)*(.042+.12*sky+.22*diffuse);
 vec3 rim=vec3(1.,.44,.11)*pow(sat(dot(normal,warm)),3.);
 vec3 col=raw*light+wet*refl+rim*(.081+.15*shine)+cool*(fres*(.14+.85*shine)+edge*.57);
 col+=(.033+.073*wear)*shine*vec3(.6,.74,.9);
 float rlight=blob(R,vec3(-.91,-.04,-.24),29.)+blob(R,vec3(.78,.02,-.23),17.);
 col+=vec3(1.,.479,.126)*(rlight*(.18+wet*.24)+edge*.078*sat(-N.x)+.022*sat(-N.x));
 col+=vec3(.22,.279,.315)*shine*(b.g*b.g*.69+wear*.21*b.r);
 col*=socket*(.48+.52*dark);
 col+=vec3(1.,.545,.21)*flash*max(.02,1.-.029*max(p.z,0.))*(.16+.6*sat(-N.z)+.3*sat(normal.y));
 gl_FragColor=vec4(col,1.);
}
`;
function build(twin=false){
  const pos=[],norm=[],finish=[],edge=[],uv=[],idx=[];
  let offset=0;
  const right=new T.Quaternion().setFromEuler(new T.Euler(0,0,-P/2)),along=new T.Quaternion().setFromEuler(new T.Euler(P/2,0,0));
  const quat=rot=>rot instanceof T.Quaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(rot||[])));
  function add(g,c,x,y,z,rot,scale,edgeFn,tile){
    const r=quat(rot),tr=new T.Matrix4().compose(v(x,y,z),r,scale||v(1,1,1));
    const nm=new T.Matrix3().getNormalMatrix(tr);
    const a=g.attributes,pp=a.position,nn=a.normal,t=a.uv,q=v(),u=v();
    for(let i=0;i<pp.count;i++){
      q.fromBufferAttribute(pp,i);u.fromBufferAttribute(nn,i);
      edge.push(edgeFn?edgeFn(q,u):0);
      q.applyMatrix4(tr);u.applyMatrix3(nm).normalize();
      pos.push(q.x,q.y,q.z);norm.push(u.x,u.y,u.z);finish.push(...colors[c]);
      if(tile!==undefined)uv.push(t.getX(i),1-(1-t.getY(i)+tile)/8);else uv.push(0,0);
    }
    if(g.index){const data=g.index.array;for(let i=0;i<data.length;i++)idx.push(offset+data[i]);}
    else for(let i=0;i<pp.count;i++)idx.push(offset+i);
    offset+=pp.count;
  }
  // Chamfers with smooth edge normals catch the stadium lights.
  const bevelCache=new Map();
  function box(c,x,y,z,w,h,d,b=.055,rot){
    b=Math.min(b,w*.47,h*.47,d*.47);
    const key=[w,h,d,b].join(',');
    if(!bevelCache.has(key)){
      const S=b>0?3:1,g=new T.BoxGeometry(w,h,d,S,S,S),pp=g.attributes.position,nn=g.attributes.normal;
      if(b>0)for(let i=0;i<pp.count;i++){
        const a=[pp.getX(i),pp.getY(i),pp.getZ(i)],s=[w,h,d],m=a.map((u,j)=>Math.abs(u)>.45*s[j]?Math.sign(u):0);
        const k=Math.hypot(...m);
        const t=a.map((u,j)=>Math.sign(u)*(s[j]/2-b)+b*m[j]/k);
        pp.setXYZ(i,...t);nn.setXYZ(i,...m.map(u=>u/k));
      }
      bevelCache.set(key,g);
    }
    add(bevelCache.get(key),c,x,y,z,rot,null,b>0?(q,n)=>Math.max(Math.min(1,(Math.abs(n.x)+Math.abs(n.y)+Math.abs(n.z)-1)*1.63),0):null);
  }
  const forms=new Map();
  function cyl(c,x,y,z,r,l,axis='z',N=24,R=r){
    const key=[r,l,N,R].join(',');
    if(!forms.has(key))forms.set(key,new T.CylinderGeometry(R,r,l,N));
    add(forms.get(key),c,x,y,z,axis==='x'?right:axis==='z'?along:axis==='y'?null:axis);
  }
  const shell=new T.SphereGeometry(1,18,12);
  function oval(c,x,y,z,w,h,d,rot){add(shell,c,x,y,z,rot,v(w,h,d))}
  function wire(c,points,r=.1,n=15,k=8){
    const curve=new T.CatmullRomCurve3(points.map(i=>v(...i)));
    add(new T.TubeGeometry(curve,n,r,k,false),c,0,0,0);
  }
  function stud(x,y,z,r=.24,axis='x',sign=-1,metal='steel'){
    const push=(c,q,t,dist,n)=>cyl(c,x+(axis==='x'?dist*sign:0),y+(axis==='y'?dist*sign:0),z+(axis==='z'?dist*sign:0),q,t,axis,n);
    push('gasket',r*1.2,.044,.013,16);push(metal,r,.071,.047,14);push('black',r*.54,.014,.086,6);
  }
  function sticker(i,x,y,z,w,h,rot){
    add(new T.PlaneGeometry(w,h), 'decal',x,y,z,rot,null,null,i);
  }
  colors.decal=[1,1,1,2];
  function packed(){
    const geo=new T.BufferGeometry();
    const attr=(name,data,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(data,n));
    attr('position',pos,3);attr('normal',norm,3);attr('finish',finish,4);attr('edge',edge,1);attr('uv',uv,2);
    geo.setIndex(idx);return geo;
  }
  if(twin){
    // Compact deck pistols. Both hands reuse one geometry. The metal slide
    // reciprocates independently of the fixed compensator, grip and glove.
    cyl('black',0,0,12.22,1.01,24.35);
    box('gun',0,0,2.03,3.01,3.12,3.93,.41);
    cyl('steel',0,0,.102,1.192,.19);
    cyl('dark',0,0,.066,.946,.13);
    for(const z of [1.11,2.151,3.125]){
      box('black',0,1.553,z,1.939,.102,.56,.05);
      box('steel',0,1.571,z+.272,1.82,.061,.061,.021);
      for(const sign of [-1,1])box('black',1.504*sign,0,z,.118,1.143,.65,.048);
    }
    box('gasket',0,-1.397,11.56,2.797,.717,16.41,.186);
    box('gun',0,-1.99,13.616,3.238,1.54,20.362,.317);
    box('dark',0,-2.932,10.563,2.333,.552,13.078,.139);
    for(let i=0;i<6;i++)box('gun',0,-3.208,5.38+1.55*i,2.78,.343,.831,.07);
    box('gun',0,-7.226,20.971,3.593,11.09,6.338,.67,[.233,0,0]);
    box('dark',0,-2.345,23.11,3.509,1.645,3.996,.299);
    box('rubber',0,-3.342,23.331,3.683,1.733,3.884,.388,[.25,0,0]);
    box('dark',0,-5.679,15.917,1.987,.526,6.867,.177,[-.061,0,0]);
    box('gun',0,-4.295,12.54,1.938,2.847,.57,.143,[-.212,0,0]);
    for(const sign of [-1,1]){
      for(const z of [5.84,13.767,20.391])stud(1.59*sign,-2.07,z,.22,'x',sign,'gun');
      box('gasket',1.619*sign,-1.737,17.08,.249,.559,3.521,.09);
      box('shell',1.673*sign,-1.722,17.456,.245,.447,2.515,.078);
      for(let j=0;j<8;j++)box('dark',1.8*sign,-1.722,16.547+j*.27,.062,.395,.124,.029);
      box('lock',1.64*sign,-1.984,21.74,.156,.264,.901,.062);
    }
    // Frame mounted laser module, rubberized grip and trigger hand.
    box('rib',0,-3.674,8.63,3.014,1.986,6.21,.268);
    cyl('gun',0,-3.75,5.757,1.316,2.261);
    for(const z of [4.69,5.067,5.437])cyl('dark',0,-3.75,z,1.401,.194);
    for(const sign of [-1,1]){
      box('gun',sign*1.494,-3.687,8.557,.247,1.201,4.293,.118);
      stud(1.625*sign,-3.69,7.21,.252,'x',sign);
      stud(1.625*sign,-3.69,10.14,.227,'x',sign);
    }
    oval('leather',1.446,-6.308,21.644,2.885,3.983,4.769,[.199,-.197,-.105]);
    oval('palm',-.416,-6.555,23.96,3.375,3.543,2.716,[.467,.034,-.035]);
    oval('cuff',.744,-9.083,25.097,4.473,4.52,5.094,[.364,.19,.126]);
    oval('fabric',1.212,-11.941,27.772,4.996,5.325,6.178,[.552,.158,.03]);
    for(let i=0;i<4;i++){
      const yy=-4.815-i*1.69,zz=i===0?15.598:17.119+i*.487;
      oval('leather',.215,yy,zz,2.484,.959,1.172,[0,-.204,.04]);
      oval('palm',-1.925,yy-.094,zz+.656,1.131,.852,1.39,[.01,-.24,.055]);
      oval('rubber',-2.708,yy,zz+.941,.375,.635,.933,[.065,-.227,0]);
    }
    oval('palm',-2.105,-4.719,21.44,1.507,1.576,3.615,[.297,.156,-.019]);
    oval('leather',-2.118,-3.64,18.984,1.136,1.092,2.402,[.16,-.1,.01]);
    for(let j=0;j<3;j++)oval('rubber',-2.474,-2.739-.164*j,18.313+j*.717,.879,.245,.31,[.22,-.026,-.147]);
    wire('palm',[[-3.192,-3.456,18.088],[-3.437,-3.548,20.485],[-3.691,-5.401,22.926],[-3.497,-7.633,24.961]],.076,14,6);
    wire('leather',[[-3.143,-3.98,18.088],[-3.572,-4.193,20.485],[-3.609,-6.021,22.926],[-3.566,-8.361,24.961]],.134,13,6);
    for(let i=0;i<3;i++){
      oval('rubber',-2.926+.17*i,-6.258-i*.68,24.623+i*.45,.764,.41,1.417,[.44,.143,-.28]);
    }
    // Encode slide membership in the unused upper range of the wear channel.
    const start=edge.length;
    box('gasket',0,0,4.343,2.875,2.817,.782,.246);
    box('gun',0,.241,14.304,3.372,3.282,19.939,.393);
    box('shell',0,1.171,14.359,3.058,1.884,19.987,.46);
    box('dark',0,2.078,14.36,1.654,.122,18.943,.054);
    for(let j=0;j<7;j++)box('rib',-.626+.211*j,2.146,14.257,.102,.106,17.755,.043);
    for(const sign of [-1,1]){
      const x=1.701*sign;
      for(const z of [5,5.89,6.78,7.67,8.56,9.45,18.63,19.36,20.09,20.82,21.55,22.28,23.01]){
        box('gasket',x,.344,z,.126,2.313,.351,.06,[.304,0,0]);
        box('shell',x+.017*sign,.34,z+.18,.145,2.249,.091,.038,[.304,0,0]);
        box('dark',sign*1.344,1.849,z+.269,.108,.662,.338,.046,[0,0,sign*.789]);
      }
      box('dark',x,.35,13.904,.116,1.472,6.944,.054);
      box('gun',x+.055*sign,.35,13.894,.106,1.221,6.644,.052);
      box('lock',x+.116*sign,.344,16.911,.054,1.061,.229,.023);
      sticker(4,x+.115*sign,.387,13.636,5.641,.983,[0,sign*P/2,0]);
      box('lock',x,.106,23.774,.12,1.436,.25,.047,[.304,0,0]);
    }
    box('gasket',0,2.134,13.697,2.481,.341,6.696,.136);
    box('steel',0,2.211,13.562,2.235,.335,6.116,.135);
    box('gun',0,2.382,13.669,1.762,.085,4.777,.041);
    sticker(6,0,2.431,13.617,3.99,.88,[-P/2,0,P/2]);
    for(const z of [10.813,16.315])box('dark',0,2.352,z,2.132,.087,.177,.029);
    box('rib',0,2.257,5.842,1.313,.493,1.734,.13);
    box('dark',0,2.812,5.842,.466,1.146,1.31,.104);
    cyl('lit',0,3.091,6.552,.142,.19);
    box('gun',0,2.39,22.452,3.289,.71,2.317,.152);
    for(const sign of [-1,1]){
      box('dark',sign*1.085,2.858,22.686,1.082,1.259,1.664,.175);
      cyl('steel',sign*1.053,3.014,23.51,.24,.075);
      cyl('lamp',sign*1.053,3.014,23.573,.156,.072);
      stud(sign*1.111,2.122,18.27,.154,'y',1,'gun');
    }
    box('rubber',0,.55,24.355,2.754,2.579,.229,.097);
    box('dark',0,.527,24.495,2.334,2.277,.184,.079);
    for(let j=0;j<5;j++)box('rib',0,-.109+j*.366,24.596,1.945,.124,.083,.039);
    stud(0,.659,24.694,.317,'z',1);
    for(let i=start;i<edge.length;i++)edge[i]+=2;
    return packed();
  }

  // Recessed muzzle device, crowned collar, barrel shroud and cooling slots.
  cyl('gun',0,0,10.2,1.02,20.2);
  cyl('steel',0,0,.29,1.78,.46);
  cyl('gun',0,0,5.16,1.85,9.3,'z',36,1.95);
  for(const z of [.6,1.2,6,7.1,8,8.5,9.2,9.65,10,11.65]){
    cyl('dark',0,0,z,1.988,.24);
    cyl('steel',0,0,z+.134,1.98,.065);
  }
  for(let j=0;j<10;j++){
    const a=tau*j/10,x=Math.sin(a)*1.94,y=Math.cos(a)*1.94;
    for(const z of [2.53,4.22])box('black',x,y,z,.73,.13,1.13,.055,[0,0,-a]);
  }
  cyl('dark',0,0,10.85,1.73,2.7,'z',20);
  cyl('shell',0,0,13.69,1.477,4.6,'z',16);
  cyl('gun',0,0,16,2.05,1.6,'z',10,2.5);
  cyl('black',0,0,28.2,1.91,22);
  cyl('dark',0,0,28.25,2.32,23.5,'z',8);
  for(const side of [-1,1]){
    for(const y of [-1.85,1.85])box('gun',side*1.32,y,28,1,1.15,23.9,.13,[0,0,side*Math.sign(y)*P/4]);
    for(const y of [-.755,.755])box('shell',side*2.275,y,28.38,.36,.54,24.3,.1);
    for(let i=0;i<7;i++){
      const z=i*3.22+18.84;
      box('dark',side*2.16,0,z,.374,1.15,2.78,.15);
      box('black',side*2.358,0,z,.075,.78,2.54,.03);
      box('gun',side*2.231,0,z-1.51,.425,1.31,.57,.095);
      for(let k=0;k<2;k++)box('black',side*1.64,1.964,z+k*1.43-.74,.42,.119,1.08,.045,[0,0,-side*P/4]);
    }
    for(const z of [16.88,39.61]){
      box('gun',side*2.23,0,z,.51,2.358,1.05,.13);stud(side*2.49,-.63,z,.246,'x',side);
      stud(side*2.49,.63,z,.219,'x',side);
    }
  }
  box('dark',0,-2.19,28,2,.54,23.45,.092);
  for(let i=0;i<17;i++)box('gun',0,-2.62,i*1.31+17.39,2.4,.53,.76,.07);
  // Upper carrier. Individual bosses and fasteners break up large flat surfaces.
  cyl('gun',0,0,54.3,2.63,28.1,'z',10);
  box('shell',0,.61,55.22,4.39,3.22,29.76,.42);
  box('gun',0,-1.275,56.5,4.62,2.56,31.8,.32);
  box('dark',0,-2.54,56,4.57,.39,29,.085);
  box('dark',0,-4.34,55.27,4.24,3.47,28.1,.37);
  box('gun',0,-5.75,46.91,4.9,6,10.64,.48,[-.08,0,0]);
  box('dark',0,-13,45.42,4.62,14,9.8,.47,[.067,0,0]);
  for(let i=0;i<5;i++)box('rubber',-2.32,-14.5,42.12+i*1.4,.14,9.21,.548,.05,[.067,0,0]);
  for(const side of [-1,1]){
    box('gun',side*2.2,.69,52.7,.391,1.535,19.67,.18);
    box('steel',side*2.254,1.515,52.5,.184,.092,18.9,.04);
    box('gasket',side*2.36,.131,49.92,.11,.34,12,.05);
    box('dark',side*2.39,-.56,49.42,.36,1.507,8.9,.136);
    box('gun',side*2.54,-.506,49.61,.18,1.15,8.3,.061);
    box('gasket',side*2.33,-1.611,52.61,.12,.36,19.47,.042);
    for(const z of [41.04,58.46,64.52])stud(side*2.42,-.324,z,.338,'x',side,'gun');
    for(const z of [41.5,42.61,43.72])box('shell',side*2.27,.02,z,.62,3.32,.351,.12);
    box('rubber',side*2.19,-3.446,46,.211,.976,5.259,.076);
  }
  sticker(1,-2.64,-.507,49.57,7.13,.927,[0,-P/2,0]);
  sticker(2,-2.416,.89,46.95,4.62,.64,[0,-P/2,0]);
  // Machined charge lever, rear latch and grip ribs.
  box('gasket',0,1.333,66.02,5.13,.896,8.5,.25);
  box('gun',0,1.435,67.87,8.54,.822,1.66,.239);
  box('dark',-3.15,1.472,66.84,2.27,1.19,3.3,.29,[0,.201,0]);
  for(let i=0;i<9;i++)box('gun',-4.04+(i-4)*.059,1.491,65.9+i*.27,.46,1.1,.127,.055,[0,.201,0]);
  stud(-3.06,2.091,67.24,.29,'y',1);
  box('dark',0,2.324,42.327,2.17,.745,51.97,.108);
  for(let i=0;i<47;i++){
    const z=16.848+i*1.075;
    if(z<46||z>61)box('gun',0,2.81,z,2.675,.561,.643,.097);
  }
  // Fold-down front post.
  box('gun',0,3.224,18.146,3.126,1.01,3.675,.15);
  cyl('dark',0,3.9,18.188,.678,3.305,'x',16);
  stud(-1.67,3.904,18.188,.341);
  for(const x of [-.866,.866])box('gun',x,3.888,20.47,.49,.551,5.51,.15,[-.036,0,0]);
  box('dark',0,3.994,22.79,1.89,1.122,1.21,.21);
  // Rail light and shielded switch cable.
  box('dark',-2.976,.16,25.98,1.703,2.419,9.104,.32);
  box('gun',-3.223,.68,25.967,2.15,2.97,8.94,.444);
  cyl('gun',-3.298,.648,21.933,1.603,6.057);
  for(const z of [19.748,20.162,20.539,21.099,22.334,22.72]){
    cyl('rib',-3.298,.648,z,1.762,.241);
  }
  box('shell',-3.334,2.026,26.532,1.969,.689,5.834,.219);
  box('dark',-3.526,2.366,26.519,1.171,.11,4.166,.021);
  sticker(3,-3.541,2.431,26.66,3.933,.951,[-P/2,0,P/2]);
  cyl('gasket',-3.41,.742,30.629,1.292,.563);
  cyl('rib',-3.41,.742,30.987,1.155,.449);
  cyl('gun',-3.41,.742,31.247,.753,.192);
  cyl('steel',-3.41,.742,31.496,.45,.29);
  for(const z of [23.289,28.974])stud(-4.28,.71,z,.263);
  wire('litz',[[-3.41,.742,31.531],[-3.49,1.58,32.34],[-3.32,2.994,32.366],[-2.82,3.514,30.61],[-1.97,3.596,28.72],[-.67,3.428,27.717]],.17,22,10);
  for(let i=0;i<4;i++)cyl('rubber',-3.416,.756,31.543+i*.134,.254,.089);
  box('rubber',-.07,3.288,27.648,2.38,.72,6.507,.23);
  for(let i=0;i<7;i++)box('rib',0,3.646,25.42+i*.628,1.63,.119,.312,.041);
  // Reflex optic with a hood, recessed window, edge seals and independent dials.
  box('black',0,3.124,52.712,4.751,.721,13.588,.14);
  box('gun',0,3.58,52.942,5.746,.844,13.603,.221);
  box('dark',0,4.229,53.023,5.527,1.204,12.443,.271);
  box('shell',0,4.827,53.069,6.286,1.396,11.938,.277);
  for(const side of [-1,1]){
    box('gun',side*2.661,3.139,52.348,.812,1.184,10.66,.191);
    for(const z of [48.37,55.813]){
      cyl('black',side*3.12,3.157,z,.565,.166,'x');
      cyl('gun',side*3.268,3.143,z,.474,.18,'x',12);
      stud(side*3.36,3.144,z,.322,'x',side,'steel');
    }
  }
  function contour(w,h,r,clockwise){
    const q=[];
    for(let j=0;j<4;j++){
      const a=j*P/2,xx=(j===0||j===3?1:-1)*(w/2-r),yy=(j<2?1:-1)*(h/2-r);
      for(let k=0;k<=6;k++){const b=a+k*P/12;q.push(new T.Vector2(xx+r*Math.cos(b),yy+r*Math.sin(b)))}
    }
    return clockwise?q.reverse():q;
  }
  function hood(c,z,w,h,d,r,thick,bevel=.045){
    const s=new T.Shape(contour(w,h,r,true));
    s.holes.push(new T.Path(contour(w-2*thick,h-2*thick,r*.854,false)));
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4});
    add(g,c,0,8.352,z-d*.5,null,null,(q,n)=>Math.abs(n.z)>.129&&Math.abs(n.z)<.989?.483:0);
  }
  hood('dark',52.392,7.624,7.431,7.344,1.746,.672,.125);
  hood('gun',52.205,7.895,7.7,5.857,1.925,.451,.151);
  hood('rib',52.27,6.359,6.383,4.676,1.36,.338,.048);
  hood('black',53.963,5.782,5.733,1.81,1.026,.192,.04);
  hood('steel',55.14,6.553,6.838,.126,1.45,.075,.009);
  hood('gasket',55.259,6.378,6.348,.17,1.411,.094,.022);
  hood('dark',55.655,7.833,7.612,.875,1.916,.505,.096);
  box('dark',0,4.294,58.28,6.882,3.056,2.6,.56);
  box('rib',0,4.232,59.58,6.34,2.348,.426,.201);
  box('gasket',0,4.225,59.771,5.721,1.783,.245,.1);
  for(const x of [-1.59,1.59]){
    box('rubber',x,4.216,59.927,1.89,1.422,.23,.113);
    box('silver',x,4.244,60.052,.67,.104,.033,.011);
    if(x>0)box('silver',x,4.244,60.052,.104,.67,.034,.012);
  }
  cyl('lamp',0,4.222,59.919,.112,.065);
  box('shell',0,5.79,58.234,5.139,.237,1.9,.097);
  sticker(0,0,5.916,58.282,4.841,1.259,[-P/2,0,0]);
  for(const x of [-2.891,2.891])stud(x,5.21,59.766,.183,'z',1);
  for(const x of [-3.45,3.45])for(const y of [6.339,10.291])stud(x,y,56.144,.169,'z',1,'gun');
  // Recessed side controls and knurled turret.
  for(const sign of [-1,1]){
    const y=6.172,z=51.576;
    for(const [x,r,l,c] of [[3.954,1.439,.57,'black'],[4.338,1.328,.68,'gun'],[4.667,1.275,.21,'gasket'],[4.945,1.316,.382,'gun'],[5.131,1.034,.11,'dark']])cyl(c,x*sign,y,z,r,l,'x',30);
    for(let i=0;i<27;i++){
      const a=i*tau/27;
      box('shell',4.857*sign,y+Math.sin(a)*1.29,z+Math.cos(a)*1.29,.53,.137,.105,.039,[-a,0,0]);
    }
    cyl('steel',5.206*sign,y,z,.549,.085,'x',8);
    box('gasket',5.252*sign,y,z,.041,.113,.92,.02,[.2,0,0]);
    for(const z of [50.321,54.156])stud(4.006*sign,9.56,z,.245,'x',sign);
  }
  sticker(4,-4.114,8.385,52.226,4.923,1.413,[0,-P/2,0]);
  sticker(5,-4.114,10.23,52.238,4.185,.807,[0,-P/2,0]);
  box('lock',-4.091,8.049,54.936,.081,1.038,.185,.035);
  // Hood alignment marks, keeper strap and service fasteners.
  for(const z of [50.321,54.156])stud(-4.112,9.492,z,.235,'x',-1,'gun');
  for(let i=0;i<8;i++)box(i===3?'lock':'anod',-4.102,9.527,51.16+i*.295,.032,i===3?.32:.173,.049,.008);
  for(const sign of [-1,1]){
    for(const z of [50.105,54.161])stud(sign*1.767,12.364,z,.203,'y',1,'gun');
    box('dark',sign*1.984,12.367,52.338,.144,.051,2.764,.023);
    box('shell',sign*1.095,11.716,56.169,1.25,.075,.03,.012);
  }
  sticker(6,0,12.368,52.499,3.233,.78,[-P/2,0,0]);
  sticker(7,0,11.809,56.207,3.287,.465,[0,0,0]);
  for(const x of [-.43,.43])box('amber',x,5.377,59.789,.083,.08,.021,.012);
  box('gasket',0,5.164,59.817,.799,.102,.058,.024);

  // Sleeve lies on a banked line from the fore-end to the viewer's left.
  const p0=v(-4.7,-3.19,37.677),p1=v(-14.66,-11.49,60.72);
  const away=p1.clone().sub(p0).normalize(),q=new T.Quaternion().setFromUnitVectors(v(0,1,0),away);
  function sleeve(c,t,r,h,R=r){
    const a=p0.clone().addScaledVector(away,t);
    cyl(c,a.x,a.y,a.z,r,h,q,26,R);
  }
  const sleeveGeo=new T.CylinderGeometry(6.79,3.966,25.51,42,64,true);
  const pp=sleeveGeo.attributes.position;
  for(let i=0;i<pp.count;i++){
    const x=pp.getX(i),y=pp.getY(i),z=pp.getZ(i),a=Math.atan2(z,x);
    const l=y+14.41,contact=Math.max(0,Math.min(1,(l-4.7)*.82));
    const ridge=Math.sin(l*1.572+Math.sin(3*a+l*.14)*1.2+Math.cos(5*a+.17*l)*.94);
    const k=1+contact*(.04*Math.cos(4*a-.26*y)+.027*Math.sin(9*a+.076*l)+.065*ridge-.058*Math.pow(Math.abs(ridge),6));
    pp.setXYZ(i,x*k,y,z*k);
  }
  sleeveGeo.computeVertexNormals();
  const sleeveMid=p0.clone().addScaledVector(away,14.41);
  add(sleeveGeo,'fabric',sleeveMid.x,sleeveMid.y,sleeveMid.z,q);
  sleeve('palm',1.55,3.52,3.56,4.371);sleeve('cuff',4.342,4.44,2.171,4.59);
  sleeve('rubber',3.247,4.48,.303);sleeve('rubber',5.41,4.637,.303);
  sleeve('fabric',3.703,4.558,.313);sleeve('stitch',5.007,4.61,.105);
  const side=v(0,1,0).cross(away).normalize(),out=away.clone().cross(side).normalize();
  const Q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side,out,away));
  const patch=(x,y,z)=>p0.clone().addScaledVector(side,x).addScaledVector(out,y).addScaledVector(away,z).toArray();
  box('rubber',...patch(-.596,4.603,4.199),4.917,.662,2.638,.284,Q);
  box('cuff',...patch(-.553,4.869,4.179),4.673,.293,2.343,.133,Q);
  for(let i=0;i<7;i++)box('rubber',...patch(.177+i*.188,5.011,4.251),.091,.146,1.671,.033,Q);
  for(let i=0;i<2;i++)box('lock',...patch(-1.92+i*.477,5.014,4.064),.274,.076,1.653,.027,Q);
  for(const z of [3.269,5.062])for(let i=0;i<12;i++)
    box('stitch',...patch(-2.39+i*.32,5.008,z),.126,.026,.049,.007,Q);
  for(let i=0;i<3;i++)box('rubber',...patch(.26-i*.11,3.971-.173*i,2.217-i*.681),4.35-.34*i,.509,.534,.201,Q);
  oval('fabric',-4.296,-1.219,35.546,2.528,3.747,5.442,[.43,-.22,-.28]);
  oval('leather',-3.959,-2.288,34.83,2.29,2.949,4.758,[.43,-.22,-.28]);
  for(let i=0;i<4;i++){
    const z=31.473+1.925*i,y=-1.978-i*.14;
    oval('leather',-.64,y-.81,z,3.97,1.161,.989,[.049,-.052,.075]);
    oval('palm',1.93,y-.17,z,1.293,1.296,.879,[.15,.126,.49]);
    oval('rubber',-4.775,y-.05,z,1.576,1.247,.891,[.017,-.172,.128]);
    wire('palm',[[-5.632,y+.6,z],[-5.89,y-.57,z],[-4.265,y-1.53,z],[-2.15,y-1.713,z]],.091,9,5);
  }
  // Wrapped thumb, protective backs and contrasting sewn panels.
  oval('palm',-3.832,1.321,35.662,1.697,2.635,2.773,[.44,-.163,-.096]);
  oval('leather',-2.963,2.612,34.59,1.756,1.607,2.991,[.27,-.672,.093]);
  oval('palm',-1.125,3.661,33.218,2.254,1.181,1.283,[-.16,.34,.082]);
  oval('rubber',-1.854,4.448,33.871,1.696,.45,.935,[-.229,.452,.162]);
  for(let i=0;i<4;i++)wire('leather',[[-2.872+i*.446,4.342,34.687-i*.209],[-2.583+i*.446,4.786,34.191-i*.191],[-2.312+i*.446,4.51,33.459-i*.138]],.116,8,6);
  oval('cuff',-5.68,.156,36.74,1.39,2.793,3.549,[.451,-.205,-.303]);
  for(let i=0;i<3;i++)oval('rubber',-6.585+.471*i,.574+.643*i,36.901-.358*i,.499,1.124,2.867,[.41,-.36,-.33]);
  wire('stitch',[[-6.264,-.37,33.272],[-6.741,1.068,34.246],[-6.312,2.29,35.87],[-5.719,2.196,37.428],[-5.399,1.592,38.563]],.057,17,6);
  for(let i=0;i<3;i++)wire('leather',[[-6.448,.178,34.884+i*.775],[-6.249,2.15,35.864+i*.775],[-5.36,2.696,36.82+i*.775],[-4.594,2.196,37.723+i*.775]],.181,10,7);
  wire('leather',[[-4.446,2.37,32.906],[-4.189,3.697,34.4],[-3.334,4.025,35.73]],.093,13,5);
  return packed();
}
function decals(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const g=canvas.getContext('2d');g.textBaseline='middle';
 function line(i,x,y,text,size,color='#bac3c5',face='Consolas'){
   g.fillStyle=color;g.font='bold '+size+'px '+face;g.fillText(text,x,y+128*i);
 }
 function rect(i,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y+i*128,w,h)}
 line(0,36,67,'V E C T O R',77,'#cbd1d1','Arial');
 line(0,675,64,'R / 04',71,'#ed9b52');
 line(1,0,45,'BR  //  MARITIME SERIES    0628',46);
 line(1,0,101,'SERIAL      372-918-066',41,'#e8eaeb');
 for(let j=0;j<90;j++)rect(2,52+10*j,11,2+random()*7,69,'#f0e6d3');
 line(2,51,106,'BRM     |    A.361.744.681',42);
 rect(3,0,0,1024,128,'#d1b270');rect(3,15,6,999,116,'#26231f');
 rect(3,24,15,234,98,'#ef9c42');
 line(3,41,64,'CAUTION',43,'#10100f');
 line(3,284,39,'VISIBLE LIGHT / CLASS II',43);
 line(3,285,91,'DO NOT COVER EMITTER',39);
 line(4,11,71,'VECTOR',117,'#b8c0c1','Arial');
 line(4,654,42,'RX-4',62,'#efac5d');
 line(4,655,99,'HWS',47);
 line(5,19,72,'REV. 03   •   20M',79);
 line(6,31,66,'SERIAL  /  0628-D',95,'#807d78');
 line(7,123,68,'ZERO   /   50',104,'#9a9d98');
 const t=new T.CanvasTexture(canvas);t.anisotropy=4;return t;
}
class Rifle {
 constructor(){
  seed=7322;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(53,16/9,.5,150);
  this.frame=new T.Group();this.scene.add(this.frame);
  this.uniforms={flash:{value:0},flip:{value:0},grit:{value:metalMap()},marks:{value:decals()}};
  const mat=new T.ShaderMaterial({uniforms:this.uniforms,vertexShader,fragmentShader});
  this.mesh=new T.Mesh(build(),mat);this.frame.add(this.mesh);
  const lens=new T.Mesh(new T.PlaneGeometry(5.79,5.73),new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;
    void main(){vec2 d=(st-.5)*2.;float f=length(d);float arc=smoothstep(.72,1.48,d.x+d.y);
    vec3 blue=mix(vec3(.13,.36,.47),vec3(.26,.69,.8),arc);
    gl_FragColor=vec4(blue,.072+f*f*.095+arc*.26);}`}));
  lens.position.set(0,8.352,54.726);this.frame.add(lens);
  const reticle=new T.Mesh(new T.PlaneGeometry(2.252,2.252),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{brightness:{value:1}},
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 st;uniform float brightness;
   void main(){vec2 d=abs(st-.5)*2.;float f=length(d);float g=max(d.x,d.y),s=min(d.x,d.y);
   float ring=(1.-smoothstep(.018,.064,abs(f-.56)))*smoothstep(.012,.102,s);
   float cross=(1.-smoothstep(.01,.049,s))*smoothstep(.385,.437,g)*(1.-smoothstep(.807,.852,g));
   float dot=1.-smoothstep(.049,.098,f);float halo=(1.-smoothstep(.04,.195,f))*.34;
   gl_FragColor=vec4(1.,.195+dot*.37,.061,brightness*min(1.,ring+cross+dot+halo));}`}));
  this.reticle=reticle;reticle.position.set(0,8.352,54.826);reticle.renderOrder=2;this.frame.add(reticle);
  this.tip=v(0,0,0);
  this.pivot=v();this.target=v();this.optic=v();this.up=v(0,1,0);this.pose=new T.Matrix4();
  this.pair=null;
  this.update({});
 }
 preparePair(){
  if(this.pair)return;
  const geometry=build(true);
  this.pair=[-1,1].map(side=>{
   const uniforms={...this.uniforms,flash:{value:0},flip:{value:side<0?1:0}};
   const model=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}));
   model.scale.x=side;model.visible=false;this.scene.add(model);return model;
  });
 }
 // Choose the grip position in screen space, then orient its actual barrel
 // axis through the chosen aim point in camera space. The projected muzzle
 // and the projected barrel always line up with the same point.
 update({t=0,dt=0,aspect=16/9,aimX=.5,aimY=.5,kick=0,reload=0,ads=0,reduce=false,dual=false,leftKick=0,rightKick=0}={}){
  const C=this.camera,a=Math.max(.1,aspect),A=dual?0:ads,S=1-A;
  C.aspect=a;C.fov=53-8*A;C.updateProjectionMatrix();
  const span=2*Math.tan(C.fov*P/360),narrow=Math.min(1,a/1.55),wide=Math.min(1.37,Math.max(1,a/1.825));
  const fx=span*a,fy=span,forward=dual?89+13*(1-narrow):146+838*A*A;
  const dx=aimX-.5,dy=aimY-.5;
  this.target.set(dx*fx*forward,-dy*fy*forward,-forward);
  const pose=(G,side,pulse)=>{
   const k=Math.max(0,Math.min(1,pulse)),jolt=k*(reduce?.26:1);
   const sway=Math.sin(t*1.643+side*.78)*(reduce?0:1),breath=Math.sin(t*2.197+side*.53)*(reduce?0:1);
   const r=reload>0?Math.max(0,Math.min(1,dual?(reload-(side<0?.11:0))/.89:reload)):0;
   const tilt=Math.sin(P*r)**2*(reduce?.35:1),seat=Math.exp(-((r-.684)**2)*319)*(reduce?.2:1);
   const settle=Math.sin(tau*r)*tilt;
   const depth=dual?24.65+12*(1-narrow)-1.92*jolt+1.33*seat:36.83+11*(1-narrow)-12.66*A-3.03*jolt+1.87*seat;
   const roll=dual?side*(.119+.044*jolt-.055*dy+.33*tilt-.047*seat+.012*sway):S*(-.023-.11*dx+.009*sway+.89*tilt-.092*seat+.138*settle);
   const anchorX=dual?side*(.311+.04*(1-narrow)+.034*tilt)+dx*.104+sway*.003:
     (.279+.112*dx-.052*tilt+.003*sway)*S;
   const anchorY=dual?.815+dy*(dy>0?.499:.182)-.014*jolt+tilt*.149-.037*seat:
     (.961+.254*dy-.009*jolt+.08*tilt-.031*seat+.0038*breath)*S+A*aimY;
   const Q=this.optic.set((anchorX+A*dx)*fx*depth,-(anchorY-.5)*fy*depth,-depth);
   const G0=this.pivot.copy(Q);
   // Account for the sight above the barrel. When scoped, the lens center
   // tracks the same projected point as the barrel, including off-center aim.
   for(let i=0;i<(A>0?4:1);i++){
    this.pose.lookAt(G0,this.target,this.up);
    G.quaternion.setFromRotationMatrix(this.pose);
    G.rotateZ(roll);
    if(A>0)G0.set(0,-8.352*A,0).applyQuaternion(G.quaternion).add(Q);
   }
   G.position.set(0,0,dual?-23.16:-54.826).applyQuaternion(G.quaternion).add(G0);
   G.updateMatrixWorld(true);
   const tip=this.tip.copy(G.position).project(C);
   return {x:.5+.5*tip.x,y:.5-.5*tip.y};
  };
  this.frame.visible=!dual;
  if(dual)this.preparePair();
  if(this.pair)for(const m of this.pair)m.visible=!!dual;
  if(dual){
   this.pair[0].material.uniforms.flash.value=leftKick**3;
   this.pair[1].material.uniforms.flash.value=rightKick**3;
   return [pose(this.pair[0],-1,leftKick),pose(this.pair[1],1,rightKick)];
  }
  this.uniforms.flash.value=kick**3;
  this.reticle.material.uniforms.brightness.value=.62+.38*A;
  return pose(this.frame,1,kick);
 }
}
window.Rifle=Rifle;
})();

