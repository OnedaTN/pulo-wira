import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {P,stick,bone} from './units.js';
const PI=Math.PI;
const STD={Idle:'Idle',Walk:'Walk',Run:'Run',Hit:'RecieveHit',Death:'Death',Victory:'Victory'};
export const U={
 prajurit:{base:'Kimono_Male',pal:{Skin:0xc68a5e,Clothes:0x8a9a5b,Band:0xb5483a},tim:'Band',attack:'SwordSlash',
   props:[['tombak',[],'Fist.R',[0,0,0],[0,0,0]],['perisai',[],'Fist.L',[0.08,0.1,0.1],[0,PI/2,0]]]},
 pemanah:{base:'Casual_Male',pal:{Skin:0xc68a5e,Shirt:0xc8ad7a,Pants:0x6f6a3e,Belt:0x6b4a2e,Hair:0x2b1d14},tim:'Belt',attack:'Shoot_OneHanded',
   props:[['busur',[],'Fist.L',[0,0,0],[0,PI/2,PI/2]],['tabung',[],'Torso',[0.12,0.25,-0.28],[0,0,-0.4]],['ikat',[0x5f8f3e],'Head',[0,0.42,0],[0,0,0]]]},
 dukun:{base:'Doctor_Male_Old',pal:{Skin:0xb07a52,Main:0x5a3a28,Black:0x2e2a26,Brown:0xd9a93a,Hair:0xe8e4dc},tim:'Black',attack:'Shoot_OneHanded',
   props:[['tongkat',['daun'],'Fist.R',[0,0,0],[0,0,0]],['blangkon',[],'Head',[0,0.42,0],[0,0,0]]]},
 resi:{base:'Wizard',pal:{Skin:0xc68a5e,Clothes:0xf1ece0,Belt:0xd98b2b,Gold:0xd9a93a,Hair:0xf3f0ea},hide:['Hat'],tim:'Belt',attack:'Shoot_OneHanded',
   props:[['tongkat',['emas'],'Fist.R',[0,0,0],[0,0,0]]]},
 arjuna:{base:'Elf',pal:{Skin:0xd39a6a,Clothes:0x3f8a4f,Belt:0x6b4a2e,Gold:0xd9a93a},hide:['Hat'],tim:'Belt',attack:'Shoot_OneHanded',
   props:[['busur',[],'Fist.L',[0,0,0],[0,PI/2,PI/2]],['tabung',[],'Torso',[0.12,0.25,-0.28],[0,0,-0.4]],['mahkota',[],'Head',[0,0.5,0],[0,0,0],0.75]]},
 anoman:{base:'Goblin_Male',pal:{Skin:0xeeeae2,Pants:0xb5483a,Teeth:0xffffff},tim:'Pants',attack:'Punch',
   props:[['mahkota',[],'Head',[0,0.5,0],[0,0,0],0.75],['ekor',[],'Hips',[0,-0.1,-0.1],[0,0,0]]]},
};
export async function build(name,qBase='q/'){
  const u=U[name]; const gl=await new GLTFLoader().loadAsync(qBase+u.base+'.gltf'); const o=gl.scene;
  o.traverse(n=>{if(n.isMesh){const mats=Array.isArray(n.material)?n.material:[n.material];
    const nm=mats.map(m=>{const c=m.clone(); if(u.pal[m.name]!==undefined) c.color.setHex(u.pal[m.name]); c.roughness=1; c.metalness=0; if(m.name===u.tim) c.name='Tim'; return c;});
    n.material=Array.isArray(n.material)?nm:nm[0]; if(u.hide&&mats.some(m=>u.hide.includes(m.name))) n.userData.hide=true; n.castShadow=true;}});
  const rm=[]; o.traverse(n=>{if(n.userData.hide)rm.push(n)}); rm.forEach(n=>n.parent.remove(n));
  const mx0=new THREE.AnimationMixer(o); const ic=gl.animations.find(a=>a.name==='Idle'); mx0.clipAction(ic).play(); mx0.setTime(0); o.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(o); const H=b.max.y-b.min.y; const k=H/1.8;
  for(const [p,args,bn,pos,rot,sc] of u.props){ const obj=P[p](...args); stick(o,bn,obj,pos.map(x=>x*k),rot,(sc||1)*k); obj.name='prop_'+p; }
  const map={...STD,Attack:u.attack}; const anims=[];
  for(const [nn,src] of Object.entries(map)){const c=gl.animations.find(a=>a.name===src); if(c){const cc=c.clone(); cc.name=nn; anims.push(cc);}}
  mx0.stopAllAction(); mx0.uncacheRoot(o);
  return {o,anims,H};
}
export async function buildKebo(){
  const L=new GLTFLoader(); const bg=await L.loadAsync('a/Bull.gltf'); const o=bg.scene;
  const pal={Main:0x6e7179,Main_Light:0x8a8c92,Muzzle:0x3a3b3e,Horns:0xd8ccb0,Hooves:0x2c2c2c};
  o.traverse(n=>{if(n.isMesh){n.material=n.material.clone(); const c=pal[n.material.name]; if(c!==undefined)n.material.color.setHex(c); n.material.roughness=1; n.material.metalness=0; n.castShadow=true;}});
  const b0=new THREE.Box3().setFromObject(o); const BH=b0.max.y-b0.min.y;
  const {P2}=await import('./units.js');
  const mx=new THREE.AnimationMixer(o); mx.clipAction(bg.animations.find(a=>a.name==='Idle')).play(); mx.setTime(0); o.updateMatrixWorld(true);
  stick(o,'Head',P2.tanduk(),[0,BH*0.1,-BH*0.02],[0,0,0],BH/3.4);
  // rider
  const rg=await L.loadAsync('q/Worker_Male.gltf'); const r=rg.scene;
  const rp={Skin:0xc68a5e,Shirt:0xc8ad7a,Vest:0xb5483a,Pants:0x5e4a33};
  r.traverse(n=>{if(n.isMesh){const nm=n.material.name; n.material=n.material.clone(); if(rp[nm]!==undefined)n.material.color.setHex(rp[nm]); if(nm==='Vest')n.material.name='Tim'; n.material.roughness=1; if(nm==='Hat') n.userData.hide=true; n.castShadow=true;}});
  const rm=[]; r.traverse(n=>{if(n.userData.hide)rm.push(n)}); rm.forEach(n=>n.parent.remove(n));
  const rb=new THREE.Box3().setFromObject(r); const RH=rb.max.y-rb.min.y;
  const rmx=new THREE.AnimationMixer(r); const sit=rg.animations.find(a=>a.name==='SitDown'); rmx.clipAction(sit).play(); rmx.setTime(sit.duration-0.01); r.updateMatrixWorld(true);
  const rk=RH/1.8; stick(r,'Fist.R',P.tombak(),[0,0,0],[0.9,0,0],rk); stick(r,'Head',P.ikat(0xb5483a),[0,0.42*rk,0],[0,0,0],rk);
  const tracks=[]; r.traverse(n=>{if(n.isBone){n.name='Rider_'+n.name; tracks.push(new THREE.QuaternionKeyframeTrack(n.name+'.quaternion',[0],n.quaternion.toArray())); tracks.push(new THREE.VectorKeyframeTrack(n.name+'.position',[0],n.position.toArray()));}});
  r.name='Penunggang';
  // seat: scale rider so rider height ~ 0.75 of bull height (chibi), place on Back bone
  const back=bone(o,'Torso2'); const s=(BH*0.8)/RH; r.scale.setScalar(s);
  const bp=new THREE.Vector3(); back.getWorldPosition(bp);
  const holder=new THREE.Group(); holder.name='Penunggang_Pos'; o.add(holder); holder.position.copy(o.worldToLocal(bp)); holder.position.y+=BH*0.22; holder.position.z+= BH*0.3; holder.add(r);
  // move holder under the back bone so it rides with the body
  const hp=new THREE.Vector3(); holder.getWorldPosition(hp); back.add(holder); holder.position.copy(back.worldToLocal(hp)); const bq=new THREE.Quaternion(); back.getWorldQuaternion(bq); holder.quaternion.copy(bq.invert()); const bs=new THREE.Vector3(); back.getWorldScale(bs); holder.scale.setScalar(1/bs.x);
  mx.stopAllAction(); rmx.stopAllAction();
  const map={Idle:'Idle',Walk:'Walk',Run:'Gallop',Attack:'Attack_Headbutt',Hit:'Idle_HitReact1',Death:'Death'};
  const anims=[]; for(const [nn,src] of Object.entries(map)){const c=bg.animations.find(a=>a.name===src).clone(); c.name=nn; c.tracks.push(...tracks.map(t=>t.clone())); anims.push(c);}
  const bb=new THREE.Box3().setFromObject(o); return {o,anims,H:bb.max.y-bb.min.y, BH};
}
