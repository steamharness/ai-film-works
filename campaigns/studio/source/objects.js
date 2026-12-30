import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const tau=Math.PI*2;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const sin=Math.sin,cos=Math.cos;
const rgb=(c)=>new T.Color(c);
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
};
function put(root,geometry,material,x=0,y=0,z=0) {
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);mesh.position.set(x,y,z);return mesh;
}
const box=(root,m,x,y,z,w,h,d,r=.1)=>put(root,new RoundedBoxGeometry(w,h,d,5,Math.min(r,d*.498,w*.498,h*.498)),m,x,y,z);
function round(root,m,x,y,z,w,h,d,r=.1){
  const s=new T.Shape(),a=-w/2,b=-h/2; r=Math.min(r,w*.49,h*.49);
  s.moveTo(a+r,b);s.lineTo(-a-r,b);s.quadraticCurveTo(-a,b,-a,b+r);s.lineTo(-a,-b-r);s.quadraticCurveTo(-a,-b,-a-r,-b);
  s.lineTo(a+r,-b);s.quadraticCurveTo(a,-b,a,-b-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);
  const v=Math.min(.048,d*.24,r*.32);
  return put(root,new T.ExtrudeGeometry(s,{depth:d-2*v,bevelThickness:v,bevelSize:v,bevelSegments:5,curveSegments:12}),m,x,y,z-d/2+v);
}
const ball=(root,m,x,y,z,r)=>put(root,new T.SphereGeometry(r,48,32),m,x,y,z);
const torus=(root,m,x,y,z,r,tube,angle=tau)=>put(root,new T.TorusGeometry(r,tube,20,112,angle),m,x,y,z);
const disc=(root,m,x,y,z,r,d=.08)=>{const t=put(root,new T.CylinderGeometry(r,r,d,72),m,x,y,z);t.rotation.x=Math.PI*.5;return t;};
function tube(root,m,points,r=.045){
 const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
 return put(root,new T.TubeGeometry(path,64,r,14,false),m);
}
const tick=(root,m,x,y,z,s=1)=>{
 const g=group(root,x,y,z);g.scale.setScalar(s);
 tube(g,m,[[-.33,.04,0],[-.108,-.17,0],[.34,.235,0]],.076);
 ball(g,m,-.33,.04,0,.076);ball(g,m,.34,.235,0,.076);return g;
};
function triangle(root,m,x,y,z,s=1) {
 const shape=new T.Shape();
 shape.moveTo(-.25,-.374);shape.quadraticCurveTo(-.34,-.42,-.34,-.29);shape.lineTo(-.34,.29);shape.quadraticCurveTo(-.34,.42,-.25,.374);
 shape.lineTo(.34,.08);shape.quadraticCurveTo(.48,0,.34,-.08);shape.closePath();
 const t=put(root,new T.ExtrudeGeometry(shape,{depth:.06,bevelSize:.044,bevelThickness:.044,bevelSegments:6}),m,x,y,z);
 t.scale.setScalar(s);return t;
}
const mat=(color,metalness=.15,roughness=.27,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
const glow=(color,b=.45)=>mat(color,.08,.18,{emissive:rgb(color),emissiveIntensity:b});
const white=mat('#edf4fc',.12,.2), ink=mat('#071331',.32,.26),rim=mat('#bacce2',.86,.21);
const charcoal=mat('#192842',.63,.28), black=mat('#051022',.28,.13), nick=mat('#526886',.78,.27), grey=mat('#a8b9cb',.26,.33);
const aqua=glow('#45f0cd',.45), lilac=mat('#6f57fd',.28,.21), sky=mat('#0a83f8',.38,.21);
const lemon=mat('#ffad26',.26,.24), coral=mat('#ff573c',.22,.29),plain=glow('#f2fcfe',.11);
function lens(root,r,m) {
 torus(root,m,0,0,0,r,.122);
 torus(root,rim,0,0,.078,r-.054,.052);
 torus(root,white,0,0,-.044,r,.048);
 const glass=mat('#76ddfb',.68,.13,{transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false});
 const surface=ball(root,glass,0,0,.04,r-.09);surface.scale.z=.11;surface.castShadow=false;
}
function desk(g,M,moves) {
 const frames=[];
 for(let i=0;i<3;i++) {
  const j=i-2;
  const win=group(g,j*.22,-j*.27,j*.53);
  const face=[lilac,M,ink][i];
  round(win,face,0,0,0,4.1,2.83,.2,.23);
  round(win,[nick,rim,charcoal][i],0,0,.1,4.03,2.78,.043,.2);
  round(win,face,0,0,.13,3.98,2.73,.06,.19);
  [coral,lemon,aqua].forEach((m,k)=>disc(win,m,-1.72+k*.2,1.11,.17,.055,.029));
  if(i===2) {
    round(win,charcoal,-1.46,-.14,.178,.78,2.07,.04,.1);
    for(let j=0;j<4;j++){
      round(win,j===0?M:nick,-1.45,.51-j*.392,.22,.53,.124,.031,.05);
    }
    for(let j=0;j<3;j++)for(let r=0;r<2;r++){
      const x=-.51+j*.95,y=.35-r*.93;
      round(win, [sky,lilac,white,white,lemon,aqua][r*3+j],x,y,.19,.76,.62,.085,.085);
      round(win,nick,x-.11,y-.427,.19,.44,.044,.04,.02);
    }
  }
  frames.push(win);
 }
 const finder=group(g,.48,.66,.79);
 round(finder,white,0,0,0,3.15,.716,.21,.38);
 torus(finder,sky,-1.13,.035,.145,.128,.035);
 const bar=box(finder,sky,-.986,-.093,.146,.21,.073,.07,.035);bar.rotation.z=-.76;
 const entry=round(finder,grey,-.17,0,.123,1.08,.067,.048,.032);
 const cursor=box(finder,M,.71,0,.13,.04,.34,.048,.02);
 const handle=group(g,1.66,-.91,.91);handle.rotation.z=.23;
 const shape=new T.Shape();shape.moveTo(-.23,.42);shape.lineTo(.47,-.10);shape.lineTo(.09,-.16);shape.lineTo(-.13,-.50);shape.closePath();
 put(handle,new T.ExtrudeGeometry(shape,{depth:.10,bevelThickness:.055,bevelSize:.055,bevelSegments:4}),plain);
 moves.push(t=>{frames.forEach((w,i)=>w.position.y=(2-i)*(.34+.09*sin(t*1.6))-.16);
 finder.position.y=.75+.12*sin(t*1.4);entry.scale.x=.91+.24*sin(t*1.7);cursor.position.x=.67+.22*sin(t*1.7);
 handle.position.x=1.46+.22*cos(t*1.28);handle.position.y=-.69+.56*sin(t*1.32-1.7);});
}
function bot(g,M,moves) {
 const body=group(g,0,-.1,0);
 round(body,white,0,0,0,3.32,2.36,1.45,.69);
 round(body,rim,0,-.025,.72,2.99,1.93,.17,.68);
 round(body,black,0,-.025,.809,2.906,1.87,.19,.65);
 const eyes=[-1,1].map(k=>round(body,aqua,k*.6,.084,.924,.20,.53,.102,.10));
 const smile=tube(body,aqua,[[-.24,-.315,.938],[0,-.408,.939],[.24,-.315,.938]],.039);
 for(const k of [-1,1]) {
   round(body,nick,k*1.72,0,0,.26,1.07,.92,.124);
   round(body,M,k*1.877,0,0,.26,.94,.802,.126);
   for(let j=-1;j<=1;j++) box(body,plain,k*1.89,j*.151,.42,.103,.045,.055,.021);
 }
 const ant=group(body,0,1.17,-.17);
 box(ant,rim,0,.36,0,.128,.83,.128,.052);
 ball(ant,M,0,.86,0,.236);disc(body,charcoal,0,-1.20,0,.32,.48).rotation.x=0;
 const base=round(g,M,0,-1.85,-.08,1.64,.41,.77,.2);
 for(let i=0;i<3;i++)disc(g,i===1?plain:rim,-.25+i*.25,-1.85,.345,.06,.05);
 moves.push(t=>{
   body.rotation.y=.11+.23*sin(t*1.36);body.rotation.z=.08*sin(t*1.5);
   ant.rotation.z=.20*cos(t*2);
   const blink=1-.93*(Math.exp(-((t-2.48)**2)*130)+Math.exp(-((t-4.94)**2)*110));
   eyes.forEach((e,i)=>{e.scale.y=blink;e.position.x=(i?1:-1)*.60+.12*sin(t*1.67);});
   smile.scale.x=1+.2*sin(t*2.5);base.rotation.z=.02*cos(2.2*t);
 });
}
function flow(g,M,moves) {
 const nodes=[[-1.92,-.20,.4],[0,.02,0],[1.98,1.18,-.16],[1.98,-1.20,-.16]];
 const units=[];
 for(const [i,[x,y,z]] of nodes.entries()){
   const block=group(g,x,y,z);units.push(block);
   const w=i===1?1.53:1.16;
   round(block,rim,0,0,-.11,w,w,.37,.28);
   round(block,[white,M,aqua,sky][i],0,0,.12,w-.06,w-.06,.24,.24);
   if(i===0)triangle(block,lilac,.07,0,.26,.74);
   if(i===1){
    tube(block,plain,[[0,-.32,.29],[0,.22,.29],[.28,.36,.29]],.05);
    tube(block,plain,[[0,-.03,.29],[-.25,.08,.29],[-.25,.33,.29]],.05);
    for(const [u,v] of [[0,-.34],[.29,.36],[-.25,.37]])ball(block,plain,u,v,.29,.104);
   }
   if(i>=2)tick(block,i===2?ink:white,0,0,.29,.89);
 }
 const paths=[
  [[-1.62,-.20,.32],[-1.03,-.19,.17],[-.59,.02,.08],[-.40,0,0]],
  [[.36,.0,-.11],[.96,.08,-.08],[1.18,1.08,-.16],[1.74,1.18,-.16]],
  [[.36,0,-.11],[.87,-.096,-.074],[1.17,-1.09,-.16],[1.76,-1.20,-.16]]
 ];
 paths.forEach((points,i)=>{
  tube(g,i===0?sky:rim,points,.073);
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p))), bead=ball(g,i?M:aqua,0,0,0,.122);
  moves.push(t=>bead.position.copy(curve.getPointAt(.5+.48*sin(3.2*t-i*.8))));
 });
 moves.push(t=>units.forEach((u,i)=>{u.rotation.y=.13*sin(t*2+i);u.rotation.z=.08*cos(t*1.39+i);}));
}
function board(g,M,moves) {
 const pad=group(g,-.44,.19,0);
 round(pad,rim,0,0,0,4.10,2.97,.26,.25);
 round(pad,ink,0,0,.149,3.96,2.85,.092,.209);
 round(pad,white,0,0,.199,3.77,2.68,.05,.16);
 round(pad,M,-1.54,0,.23,.56,2.51,.05,.1);
 for(let i=0;i<4;i++)disc(pad,i?aqua:plain,-1.54,.91-i*.42,.276,.103,.05);
 const bars=[];
 for(let i=0;i<8;i++){
  bars.push(round(pad,[M,lilac,sky][i%3],-.91+i*.34,-.58,.302,.202,1,.122,.083));
 }
 round(pad,nick,.22,-.971,.247,2.67,.048,.049,.019);
 round(pad,ink,-.44,.99,.25,1.13,.11,.058,.054);
 round(pad,grey,1.04,.99,.25,.81,.11,.058,.054);
 const phone=group(g,1.43,-.51,1.11);phone.rotation.z=-.16;phone.rotation.y=.19;
 round(phone,charcoal,0,0,0,1.41,2.74,.24,.26);
 round(phone,black,0,0,.136,1.33,2.63,.043,.211);
 round(phone,nick,0,1.16,.167,.34,.074,.028,.032);
 torus(phone,nick,0,.326,.194,.44,.077);
 const ring=torus(phone,aqua,0,.326,.22,.44,.083,tau*.74);
 disc(phone,M,0,.326,.203,.183,.053);
 for(let j=0;j<3;j++) round(phone,j===0?M:white,-j*.052,-.398-j*.235,.188,.93-j*.104,.094,.034,.035);
 moves.push(t=>{
   bars.forEach((bar,i)=>{const h=.32+i*.102+.25*sin(t*1.84+i*.86);bar.scale.y=h;bar.position.y=-.83+h*.5;});
   phone.position.y=-.51+.15*sin(t*1.62);ring.rotation.z=-t*1.2;
 });
}
function clap(g,M,moves){
 const g0=group(g,0,-.45,0);
 round(g0,charcoal,0,0,-.035,3.74,2.56,.49,.21);
 round(g0,M,0,-.16,.24,3.68,2.147,.13,.132);
 round(g0,ink,0,1.082,.218,3.69,.535,.24,.09);
 const arm=group(g0,-1.77,1.367,.21);
 round(arm,black,1.77,.32,0,3.84,.57,.43,.11);
 for(let i=0;i<5;i++){
   const stripe=box(arm,white,.463+i*.64,.323,.227,.311,.55,.046,.02);stripe.rotation.z=-.57;
   const lower=box(g0,white,-1.31+i*.64,1.083,.35,.311,.491,.042,.02);lower.rotation.z=.57;
 }
 round(g0,rim,-1.72,1.35,.487,.46,1.04,.105,.153);
 for(let i=0;i<2;i++)disc(g0,black,-1.72,1.09+.57*i,.58,.082,.068);
 torus(g0,ink,0,-.189,.39,.719,.078);
 triangle(g0,plain,.04,-.189,.35,1.18);
 for(const x of [-1.62,1.62])for(const y of [-1.025,.59])disc(g0,rim,x,y,.33,.05,.051);
 moves.push(t=>arm.rotation.z=.02+.341*(.5+.5*sin(t*2.12-1.36))**.62);
}
function trace(g,M,moves) {
 const book=group(g,-.38,.25,-.44);book.rotation.z=-.12;
 round(book,rim,0,0,0,3.29,3.68,.32,.24);
 round(book,ink,0,0,.184,3.222,3.61,.074,.20);
 for(let j=0;j<5;j++) {
  const strip=group(book,0,1.123-j*.58,.259);
  disc(strip,j===2?M:aqua,-1.081,0,0,.14,.073);
  if(j!==2)round(strip,j===0?white:nick,-.62+[1.61,1.08,1.66,1.4,1.67][j]/2,0,0,[1.61,1.08,1.66,1.4,1.67][j],.121,.098,.055);
 }
 const zoom=group(g,.38,.23,.63);
 lens(zoom,1.055,rim);
 const stem=group(zoom,.781,-.78,0);stem.rotation.z=.79;
 round(stem,nick,0,-.36,0,.22,.70,.218,.10);
 round(stem,M,0,-1.10,0,.39,1.44,.38,.18);
 const alert=group(zoom,0,0,-.201);
 disc(alert,M,0,0,0,.522,.095);
 round(alert,white,0,.101,.071,.132,.403,.058,.063);
 disc(alert,white,0,-.242,.077,.077,.062);
 moves.push(t=>{zoom.position.x=.224+.20*sin(t*1.17);zoom.position.y=.22+.09*cos(t*1.42);alert.scale.setScalar(1+.08*sin(5*t));});
}
function chat(g,M,moves) {
 const bubble=(r,color,w,h,flipped)=>{
  round(r,color,0,0,0,w,h,.54,.36);
  const wing=new T.Shape();
  wing.moveTo(-.34,0);wing.lineTo(.30,0);wing.lineTo(-.27,-.59);wing.closePath();
  const tail=put(r,new T.ExtrudeGeometry(wing,{depth:.17,bevelSize:.093,bevelThickness:.069,bevelSegments:5}),color,flipped?.86:-.91,-h*.5+.173,-.087);
  if(flipped)tail.scale.x=-1;
 };
 const first=group(g,-.42,.76,-.18);first.rotation.z=.11;bubble(first,white,3.59,1.98,false);
 const dots=[-1,0,1].map(i=>ball(first,M,i*.677,.03,.25,.216));
 const second=group(g,.698,-.834,.748);second.rotation.z=-.094;bubble(second,M,2.84,1.58,true);
 tick(second,ink,-.165,.01,.33,1.41);tick(second,white,.29,.01,.383,1.39);
 moves.push(t=>{dots.forEach((d,i)=>d.position.y=.16*Math.sin(4.32*t-i*.97));second.position.y=-.839+.113*sin(t*1.68);});
}
function parcel(g,M,moves) {
 const pack=group(g,0,-.82,0);
 for(const k of [-1,1]) {
   round(pack,M,0,0,k*1.10,3.39,1.96,.16,.106);
   box(pack,M,k*1.639,0,0,.15,1.971,2.25,.06);
   const flap=group(pack,k*1.661,.943,0);
   box(flap,lilac,k*.513,0,0,1.07,.112,2.17,.048);
   moves.push(t=>flap.rotation.z=k*(.44+.12*sin(2.1*t)));
 }
 round(pack,white,-.835,-.09,1.225,1.004,.61,.042,.076);
 for(let i=0;i<10;i++)box(pack,ink,-1.21+i*.08,-.084,1.274,i%3?.031:.06,.36,.028,.01);
 round(pack,plain,.81,.242,1.244,.93,.09,.053,.04);
 round(pack,white,1.00,-.049,1.244,.55,.09,.053,.04);
 for(let j=0;j<3;j++){
  const tile=group(g,(j-1)*1.19,1.155,j===1?.36:-.08);
  tile.rotation.z=(1-j)*.27;
  round(tile,[aqua,white,sky][j],0,0,0,1.08,1.08,.26,.24);
  if(j===0){round(tile,ink,0,0,.16,.77,.49,.11,.17);for(let k of [-1,1])disc(tile,plain,k*.17,.016,.23,.051,.044);}
  if(j===1)triangle(tile,M,.011,0,.16,.71);
  if(j===2)for(let k=0;k<3;k++)round(tile,plain,-.237+k*.23,-.143+k*.067,.155,.132,.292+k*.134,.054,.055);
  moves.push(t=>{tile.position.y=1.02+(j===1?.65:0)+.2*sin(1.86*t+j);tile.rotation.y=.20*cos(1.71*t+j);});
 }
}
window.buildObject=function(config,size=1280){
 const canvas=document.createElement('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
 renderer.setSize(size,size,false);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=config.tone==='day'?.91:1.025;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();
 scene.background=rgb(config.bg);
 const camera=new T.PerspectiveCamera(32,1,.1,60);camera.position.set(0,.15,11.6);camera.lookAt(0,0,0);
 const env=new T.PMREMGenerator(renderer);
 const room=new RoomEnvironment();
 scene.environment=env.fromScene(room,.05).texture;scene.environmentIntensity=.71;
 const sun=new T.DirectionalLight(0xfff4e6,2.65);sun.position.set(-3.8,7,5.6);
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.007;sun.shadow.bias=-.00019;
 Object.assign(sun.shadow.camera,{left:-4.5,right:4.5,bottom:-4.5,top:4.5,near:1,far:18});sun.shadow.camera.updateProjectionMatrix();
 scene.add(sun);
 const fill=new T.DirectionalLight('#a9d8ff',1.08);fill.position.set(4.2,1.5,3);scene.add(fill);
 const edge=new T.DirectionalLight('#d0f2ff',4.2);edge.position.set(-1.4,4,-4.4);scene.add(edge);
 const halo=new T.PointLight(config.color,33,12);halo.position.set(2.8,-2,1.2);scene.add(halo);
 const shell=group(scene),g=group(shell);
 const moves=[],M=mat(config.color,.24,.245);
 const kinds={desk,bot,flow,board,link:clap,trace,team:chat,store:parcel};
 kinds[config.id](g,M,moves);
 const params={desk:[.23,-.38,-.08,1.08],bot:[.17,-.31,.045,1.07],flow:[.17,-.20,.14,1.03],board:[.18,-.27,.06,1.05],
 link:[.15,-.30,.02,1.00],trace:[.14,-.23,.13,1],team:[.10,-.25,-.014,1.02],store:[.32,-.39,.005,.94]};
 const [x,y,z,scale]=params[config.id];
 const satellites=[];
 for(const [j,[sx,sy,sz,rad]] of [[-2.35,1.65,.3,.122],[2.15,-1.847,-.31,.144],[1.61,2.34,-.77,.083],[-1.89,-2.26,.62,.076]].entries()){
   const orb=ball(shell,[M,rim,aqua,white][j],sx,sy,sz,rad);
   satellites.push([orb,sx,sy,j]);
 }
 // A matte ground receives soft contact shadows under the moving geometry.
 const shade=document.createElement('canvas');shade.width=shade.height=256;
 const paint=shade.getContext('2d');
 const feather=paint.createRadialGradient(128,128,4,128,128,128);
 for(const [ratio,alpha] of [[0,1],[.25,.78],[.63,.24],[1,0]])feather.addColorStop(ratio,'rgba(3, 15, 42,'+alpha+')');
 paint.fillStyle=feather;paint.fillRect(0,0,256,256);
 const sm=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,opacity:config.tone==='day'?.29:.62,
   depthWrite:false,toneMapped:false,color:config.tone==='day'?0x8994b5:0x000000});
 const shadow=put(scene,new T.PlaneGeometry(5.8,.61),sm,0,-2.41,.09);
 shadow.castShadow=shadow.receiveShadow=false;
 const draw=t=>{
   shadow.scale.x=.91+.07*cos(t*1.2);
   const intro=Math.exp(-Math.max(0,t-.08)*2.8);
   g.rotation.set(x+.094*sin(t*1.25)+intro*.28,y+.285*sin(t*.994-.725)-intro*.72,z+.047*cos(t*1.35)-intro*.26);
   g.position.set(.03*sin(t*1.3),.097*sin(t*1.54+.18)-intro*.58,0);
   g.scale.setScalar(scale*(1-intro*.34+.02*Math.sin(.8*t)));
   for(const fn of moves)fn(t);
   for(const [orb,bx,by,j] of satellites){orb.position.x=bx+.18*sin(.83*t+j*1.6);orb.position.y=by+.17*cos(1.36*t+j);orb.scale.setScalar(1-intro*.7);}
   renderer.render(scene,camera);
 };
 return {draw,canvas,dispose(){room.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss();}};
};
