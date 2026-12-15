import * as THREE from 'three';
const M=(c,name)=>new THREE.MeshStandardMaterial({color:c,roughness:1,metalness:0,flatShading:true,name});
const add=(p,g,m,pos=[0,0,0],rot=[0,0,0],sc,name)=>{const x=new THREE.Mesh(g,m);x.position.set(...pos);x.rotation.set(...rot);if(sc)x.scale.set(...sc);x.castShadow=true;if(name)x.name=name;p.add(x);return x;};
const grp=(p,name,pos=[0,0,0])=>{const g=new THREE.Group();g.name=name;g.position.set(...pos);p.add(g);return g;};
const Q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z)).toArray();
const qt=(node,times,eulers)=>new THREE.QuaternionKeyframeTrack(node+'.quaternion',times,eulers.flatMap(e=>Q(...e)));
const vt=(node,times,vs)=>new THREE.VectorKeyframeTrack(node+'.position',times,vs.flat());
export function elang(){
  const o=new THREE.Group(); o.name='Elang';
  const coklat=M(0x7a5434,'Bulu'), gelap=M(0x5a3d26,'Sayap'), terang=M(0xd8c39a,'Ujung'), krem=M(0xefe6d2,'Kepala'), kuning=M(0xe6b23a,'Paruh'), hitam=M(0x222222,'Mata'), tim=M(0xb5483a,'Tim');
  const badan=grp(o,'Badan',[0,1.25,0]);
  add(badan,new THREE.DodecahedronGeometry(0.42,0),coklat,[0,0,0],[0,0,0],[1,0.95,1.25]);
  add(badan,new THREE.DodecahedronGeometry(0.3,0),krem,[0,-0.08,0.2],[0,0,0],[1,0.9,0.8]);
  const kepala=grp(badan,'Kepala',[0,0.42,0.32]);
  add(kepala,new THREE.DodecahedronGeometry(0.33,0),krem);
  add(kepala,new THREE.ConeGeometry(0.1,0.26,4),kuning,[0,-0.06,0.36],[Math.PI/2+0.35,0,0]);
  for(const s of [-1,1]) add(kepala,new THREE.SphereGeometry(0.06,6,4),hitam,[s*0.17,0.07,0.24]);
  for(let i=0;i<3;i++) add(kepala,new THREE.ConeGeometry(0.06,0.3,4),coklat,[0,0.22,-0.12-i*0.08],[-0.9-i*0.25,0,0]); // jambul elang jawa
  add(kepala,new THREE.TorusGeometry(0.29,0.04,4,10),tim,[0,-0.2,0],[Math.PI/2,0,0]); // kalung warna tim
  for(const s of [-1,1]){ const w=grp(badan,s<0?'SayapKiri':'SayapKanan',[s*0.32,0.18,0]);
    const sh=new THREE.Shape(); sh.moveTo(0,0.12); sh.lineTo(0.95,0.05); sh.lineTo(1.25,-0.15); sh.lineTo(0.9,-0.3); sh.lineTo(0.6,-0.22); sh.lineTo(0.3,-0.32); sh.lineTo(0,-0.15);
    const g=new THREE.ExtrudeGeometry(sh,{depth:0.06,bevelEnabled:false}); g.rotateX(Math.PI/2); if(s<0) g.scale(-1,1,1);
    add(w,g,gelap,[0,0,0.12]); 
    for(let i=0;i<4;i++) add(w,new THREE.ConeGeometry(0.07,0.32,3),terang,[s*(0.55+i*0.18),0,-0.25+i*0.02],[Math.PI/2,0,0],[1,1,0.4]);}
  const ekor=grp(badan,'Ekor',[0,0,-0.48]);
  for(let i=-2;i<=2;i++) add(ekor,new THREE.ConeGeometry(0.08,0.45,3),gelap,[i*0.07,0,-0.15],[-Math.PI/2+0.2,0,i*0.15],[1,1,0.35]);
  for(const s of [-1,1]){ add(badan,new THREE.CylinderGeometry(0.035,0.035,0.25,4),kuning,[s*0.14,-0.45,0.05]); add(badan,new THREE.ConeGeometry(0.06,0.12,4),kuning,[s*0.14,-0.6,0.1],[Math.PI/2,0,0]);}
  o.traverse(n=>n.castShadow=true);
  const flap=(T,amp,n=1)=>{const t=[],a=[],b=[];for(let i=0;i<=8;i++){const x=i/8*T;t.push(x);const v=Math.sin(i/8*Math.PI*2*n)*amp;a.push([0,0,v]);b.push([0,0,-v]);}return [qt('SayapKanan',t,a),qt('SayapKiri',t,b)];};
  const bob=(T,h,y0=1.25)=>vt('Badan',[0,T/2,T],[[0,y0,0],[0,y0+h,0],[0,y0,0]]);
  const anims=[
    new THREE.AnimationClip('Idle',1.2,[...flap(1.2,0.5),bob(1.2,0.08)]),
    new THREE.AnimationClip('Walk',0.6,[...flap(0.6,0.75),bob(0.6,0.12),qt('Badan',[0,0.6],[[0.25,0,0],[0.25,0,0]])]),
    new THREE.AnimationClip('Run',0.6,[...flap(0.6,0.75),bob(0.6,0.12),qt('Badan',[0,0.6],[[0.25,0,0],[0.25,0,0]])]),
    new THREE.AnimationClip('Attack',1.0,[...flap(1.0,0.6,2),vt('Badan',[0,0.35,0.55,1.0],[[0,1.25,0],[0,0.7,0.6],[0,0.75,0.5],[0,1.25,0]]),qt('Badan',[0,0.35,0.55,1.0],[[0,0,0],[0.8,0,0],[0.5,0,0],[0,0,0]])]),
    new THREE.AnimationClip('Hit',0.5,[...flap(0.5,0.3),qt('Badan',[0,0.1,0.25,0.5],[[0,0,0],[-0.3,0,0.3],[0.1,0,-0.2],[0,0,0]])]),
    new THREE.AnimationClip('Death',1.2,[vt('Badan',[0,0.9,1.2],[[0,1.25,0],[0,0.3,0],[0,0.3,0]]),qt('Badan',[0,0.9,1.2],[[0,0,0],[0.3,0,1.4],[0.3,0,1.57]]),qt('SayapKanan',[0,1.2],[[0,0,0],[0,0,-0.8]]),qt('SayapKiri',[0,1.2],[[0,0,0],[0,0,0.8]])]),
    new THREE.AnimationClip('Victory',1.2,[...flap(1.2,0.8,2),bob(1.2,0.3)])];
  return {o,anims,H:1.8,fixed:true};
}
export function ketapel(){
  const o=new THREE.Group(); o.name='Ketapel'; const kayu=M(0x8a5a34,'Kayu'), tua=M(0x6a4326,'KayuTua'), tali=M(0xcdb682,'Tali'), batu=M(0x9a958c,'Batu'), tim=M(0xb5483a,'Tim');
  const rangka=grp(o,'Rangka',[0,0.32,0]);
  for(const s of [-1,1]) add(rangka,new THREE.BoxGeometry(0.14,0.14,1.9),kayu,[s*0.42,0,0]);
  for(const z of [-0.75,0,0.75]) add(rangka,new THREE.BoxGeometry(0.98,0.12,0.12),tua,[0,0.02,z]);
  for(const s of [-1,1]){ add(rangka,new THREE.BoxGeometry(0.12,1.0,0.12),kayu,[s*0.42,0.5,-0.05],[0.12,0,0]); add(rangka,new THREE.BoxGeometry(0.1,0.9,0.1),tua,[s*0.42,0.42,0.38],[-0.5,0,0]);}
  add(rangka,new THREE.BoxGeometry(0.98,0.12,0.12),tua,[0,0.98,-0.1]);
  add(rangka,new THREE.CylinderGeometry(0.06,0.06,1.0,6),tali,[0,0.3,-0.6],[0,0,Math.PI/2]);
  add(rangka,new THREE.BoxGeometry(0.9,0.08,0.3),tim,[0,0.1,0.85]);
  for(const s of [-1,1]) for(const z of [-0.7,0.7]){const r=grp(o,`Roda_${s<0?'K':'N'}_${z<0?'B':'D'}`,[s*0.55,0.3,z]); add(r,new THREE.CylinderGeometry(0.3,0.3,0.12,8),tua,[0,0,0],[0,0,Math.PI/2]); add(r,new THREE.BoxGeometry(0.13,0.5,0.07),kayu);}
  const lengan=grp(rangka,'Lengan',[0,0.32,0.55]); lengan.rotation.x=-0.25;
  add(lengan,new THREE.BoxGeometry(0.12,0.12,1.7),kayu,[0,0,-0.8]);
  const mangkuk=grp(lengan,'Mangkuk',[0,0.08,-1.62]); add(mangkuk,new THREE.CylinderGeometry(0.2,0.12,0.12,7),tua); add(mangkuk,new THREE.DodecahedronGeometry(0.18,0),batu,[0,0.14,0],[0,0,0],undefined,'Batu');
  o.traverse(n=>n.castShadow=true);
  const wheels=(T,turns)=>['Roda_K_B','Roda_K_D','Roda_N_B','Roda_N_D'].map(n=>qt(n,[0,T/2,T],[[0,0,0],[Math.PI*turns,0,0],[Math.PI*2*turns-0.0001,0,0]]));
  const anims=[
    new THREE.AnimationClip('Idle',1,[qt('Lengan',[0,1],[[-0.25,0,0],[-0.25,0,0]])]),
    new THREE.AnimationClip('Walk',1.2,[...wheels(1.2,1),vt('Rangka',[0,0.3,0.6,0.9,1.2],[[0,0.32,0],[0,0.35,0],[0,0.32,0],[0,0.35,0],[0,0.32,0]])]),
    new THREE.AnimationClip('Attack',1.4,[qt('Lengan',[0,0.35,0.5,0.8,1.4],[[-0.25,0,0],[-0.35,0,0],[1.8,0,0],[1.6,0,0],[-0.25,0,0]]),vt('Rangka',[0,0.5,0.6,0.8],[[0,0.32,0],[0,0.32,0],[0,0.36,-0.05],[0,0.32,0]])]),
    new THREE.AnimationClip('Hit',0.5,[qt('Rangka',[0,0.1,0.25,0.5],[[0,0,0],[0,0,0.08],[0,0,-0.05],[0,0,0]])]),
    new THREE.AnimationClip('Death',1.2,[qt('Rangka',[0,0.8,1.2],[[0,0,0],[0.15,0,0.5],[0.15,0,0.55]]),vt('Rangka',[0,0.8,1.2],[[0,0.32,0],[0,0.15,0],[0,0.12,0]]),qt('Lengan',[0,0.8],[[-0.25,0,0],[0.4,0,0]])])];
  anims.splice(2,0,anims[1].clone()); anims[2].name='Run';
  return {o,anims,H:1.8,fixed:true};
}
export function prau(){
  const o=new THREE.Group(); o.name='Prau'; const kayu=M(0x8a5a34,'Kayu'), tua=M(0x5e3b22,'KayuTua'), bambu=M(0xb8a364,'Bambu'), tim=M(0xb5483a,'Tim');
  const kapal=grp(o,'Kapal',[0,0,0]);
  const pts=[]; for(let i=0;i<=6;i++){const t=i/6; pts.push(new THREE.Vector2(0.05+Math.sin(t*Math.PI/2)*0.55, -0.35+t*0.55));}
  const hull=new THREE.LatheGeometry(pts,10); hull.scale(1,1,4.2); const km=kayu.clone(); km.side=THREE.DoubleSide; add(kapal,hull,km,[0,0.35,0]);
  add(kapal,new THREE.TorusGeometry(0.6,0.05,4,10),tim,[0,0.55,0],[Math.PI/2,0,0],[1,4.2,1]);
  for(const z of [-2.2,2.2]) add(kapal,new THREE.ConeGeometry(0.12,0.7,4),tua,[0,0.75,z],[z>0?0.5:-0.5,0,0]);
  for(const s of [-1,1]){ add(kapal,new THREE.CylinderGeometry(0.09,0.09,3.4,6),bambu,[s*1.7,0.15,0],[Math.PI/2,0,0]);
    for(const z of [-0.9,0.9]) add(kapal,new THREE.CylinderGeometry(0.04,0.04,1.8,5),bambu,[s*0.85,0.45,z],[0,0,Math.PI/2+s*0.25]);}
  for(const z of [-0.8,0,0.8]) add(kapal,new THREE.BoxGeometry(1.0,0.06,0.25),tua,[0,0.5,z]);
  const tiang=grp(kapal,'Layar',[0,0.5,0.2]); add(tiang,new THREE.CylinderGeometry(0.05,0.06,3.0,6),tua,[0,1.5,0]);
  add(tiang,new THREE.CylinderGeometry(0.035,0.035,2.6,5),tua,[0,1.6,-0.6],[0.6,0,0]);
  const cols=[0x4aa3a0,0xe07a8a,0xf0c94a,0xe8894a,0x7fbf7a,0xd96a5a];
  const A=new THREE.Vector3(0,2.9,0.05),B=new THREE.Vector3(0,0.55,-1.4),C=new THREE.Vector3(0,0.5,0.1);
  const lerp=(p,q,t)=>p.clone().lerp(q,t); let k=0;
  for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){ // subdivide triangle into patches
    const P=(a,b)=>A.clone().multiplyScalar(1-a/3-b/3).add(B.clone().multiplyScalar(a/3)).add(C.clone().multiplyScalar(b/3));
    for(const tri of [[P(i,j),P(i+1,j),P(i,j+1)],...(i+j<2?[[P(i+1,j),P(i+1,j+1),P(i,j+1)]]:[])]){
      const g=new THREE.BufferGeometry().setFromPoints(tri); g.computeVertexNormals(); const m=M(cols[k++%cols.length],'Layar'+k); m.side=THREE.DoubleSide; add(tiang,g,m);}}
  o.traverse(n=>n.castShadow=true);
  const rock=(T,r,h)=>[qt('Kapal',[0,T/4,T/2,3*T/4,T],[[0,0,0],[0.03,0,r],[0,0,0],[-0.03,0,-r],[0,0,0]]),vt('Kapal',[0,T/2,T],[[0,0,0],[0,h,0],[0,0,0]])];
  const anims=[new THREE.AnimationClip('Idle',3,rock(3,0.04,0.05)),new THREE.AnimationClip('Walk',1.6,rock(1.6,0.07,0.08)),new THREE.AnimationClip('Run',1.6,rock(1.6,0.07,0.08)),
    new THREE.AnimationClip('Attack',1,[qt('Kapal',[0,0.3,0.6,1],[[0,0,0],[-0.12,0,0],[0.05,0,0],[0,0,0]])]),
    new THREE.AnimationClip('Hit',0.5,[qt('Kapal',[0,0.1,0.3,0.5],[[0,0,0],[0,0,0.15],[0,0,-0.08],[0,0,0]])]),
    new THREE.AnimationClip('Death',2,[qt('Kapal',[0,2],[[0,0,0],[0.3,0,0.6]]),vt('Kapal',[0,2],[[0,0,0],[0,-1.2,0]])])];
  kapal.scale.setScalar(0.65); return {o,anims,H:1.8,fixed:true};
}
