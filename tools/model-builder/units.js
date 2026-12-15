import * as THREE from 'three';
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:1,metalness:0,flatShading:true,...o});
const mesh=(g,m,p=[0,0,0],r=[0,0,0],s)=>{const x=new THREE.Mesh(g,m);x.position.set(...p);x.rotation.set(...r);if(s)x.scale.set(...s);x.castShadow=true;return x;};
const BAMBU=M(0x7f9a45,{name:'Bambu'}), KAYU=M(0x7a5232,{name:'Kayu'}), EMAS=M(0xd9a93a,{name:'Emas'}), ANYAM=M(0xc49a58,{name:'Anyaman'}), BESI=M(0xb9bdc0,{name:'Besi'}), DAUN=M(0x5f8f3e,{name:'Daun'}), MERAH=M(0xb5483a,{name:'Tim'});
export const P={
 tombak(){const g=new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.03,0.035,2.1,6),BAMBU,[0,0.35,0]));
   for(const y of [-0.3,0.2,0.7]) g.add(mesh(new THREE.CylinderGeometry(0.04,0.04,0.04,6),KAYU,[0,y,0]));
   g.add(mesh(new THREE.ConeGeometry(0.045,0.28,6),BAMBU,[0,1.54,0])); return g;},
 perisai(){const g=new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.36,0.36,0.06,10),ANYAM,[0,0,0],[Math.PI/2,0,0]));
   g.add(mesh(new THREE.TorusGeometry(0.36,0.035,4,10),KAYU,[0,0,0]));g.add(mesh(new THREE.SphereGeometry(0.07,6,4),KAYU,[0,0,0.05])); return g;},
 busur(){const g=new THREE.Group(); const c=new THREE.TorusGeometry(0.55,0.03,4,10,Math.PI*0.9); g.add(mesh(c,KAYU,[-0.42,0,0],[0,0,-Math.PI*0.45]));
   const s=mesh(new THREE.CylinderGeometry(0.006,0.006,1.07,3),M(0xeeeadf),[ -0.42+0.0,0,0]); s.position.x=-0.42+0.55*Math.cos(Math.PI*0.45)*0+0.0; g.add(s);
   g.add(mesh(new THREE.CylinderGeometry(0.04,0.04,0.16,6),EMAS,[0.12,0,0])); return g;},
 tabung(){const g=new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.11,0.09,0.55,7),KAYU));
   for(let i=0;i<4;i++) g.add(mesh(new THREE.ConeGeometry(0.035,0.12,4),M(0xe9e4d4),[(i%2-0.5)*0.08,0.36,(i>>1)*0.06-0.03])); return g;},
 tongkat(top='daun'){const g=new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.035,0.04,1.9,6),KAYU,[0,0.3,0]));
   if(top==='daun'){for(let i=0;i<5;i++){const l=mesh(new THREE.ConeGeometry(0.06,0.3,4),DAUN,[0,1.3,0],[0.9,i*1.256,0]); l.position.add(new THREE.Vector3(Math.sin(i*1.256)*0.1,0,Math.cos(i*1.256)*0.1)); g.add(l);} g.add(mesh(new THREE.SphereGeometry(0.08,6,4),M(0xe06a4a),[0,1.32,0]));}
   else {g.add(mesh(new THREE.TorusGeometry(0.13,0.025,4,8),EMAS,[0,1.36,0])); g.add(mesh(new THREE.OctahedronGeometry(0.09,0),M(0xf2d27a,{emissive:0x5a4010}),[0,1.36,0]));}
   return g;},
 mahkota(){const g=new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.3,0.33,0.13,8,1,true),EMAS));
   for(let i=0;i<8;i++){const a=i/8*Math.PI*2; g.add(mesh(new THREE.ConeGeometry(0.06,0.18,4),EMAS,[Math.sin(a)*0.3,0.14,Math.cos(a)*0.3]));}
   g.add(mesh(new THREE.ConeGeometry(0.07,0.35,5),EMAS,[0,0.3,-0.05])); return g;},
 ikat(color=0xb5483a){const g=new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(0.31,0.05,4,12),M(color,{name:'Tim'}),[0,0,0],[Math.PI/2,0,0]));
   g.add(mesh(new THREE.BoxGeometry(0.06,0.2,0.04),M(color,{name:'Tim'}),[0,-0.05,-0.33],[0.3,0,0])); return g;},
 blangkon(){const g=new THREE.Group(); const m=M(0x6b3d24,{name:'Batik'}); g.add(mesh(new THREE.SphereGeometry(0.36,8,5,0,Math.PI*2,0,Math.PI/2),m,[0,0,0],[0,0,0],[1,0.7,1]));
   g.add(mesh(new THREE.SphereGeometry(0.11,6,4),m,[0,0.02,-0.34])); g.add(mesh(new THREE.TorusGeometry(0.36,0.035,4,12),M(0xd9a93a),[0,0,0],[Math.PI/2,0,0])); return g;},
 ekor(){const g=new THREE.Group(); const pts=[]; for(let i=0;i<=10;i++){const t=i/10; pts.push(new THREE.Vector3(0,0.15+t*0.9+Math.sin(t*3)*0.1,-0.1-t*0.55+ (t>0.7?(t-0.7)*1.2:0)));}
   const c=new THREE.CatmullRomCurve3(pts); g.add(mesh(new THREE.TubeGeometry(c,12,0.06,5),M(0xeeeae2,{name:'Bulu'}))); return g;},
};
export function bone(root,name){let b; root.traverse(n=>{if(n.isBone&&(n.name===name||n.name===name.replace(/\./g,''))&&!b)b=n;}); return b;}
export function stick(root,name,obj,pos=[0,0,0],rot=[0,0,0],sc=1){const b=bone(root,name); root.updateMatrixWorld(true);
  const rs=new THREE.Vector3(); root.getWorldScale(rs);
  // pos/rot are in root space (character facing +Z, y up), relative to the bone's current (posed) position
  const wq=new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)); const rq=new THREE.Quaternion(); root.getWorldQuaternion(rq);
  const bq=new THREE.Quaternion(); b.getWorldQuaternion(bq);
  const bp=new THREE.Vector3(); b.getWorldPosition(bp);
  const target=bp.clone().add(new THREE.Vector3(...pos).multiply(rs).applyQuaternion(rq));
  const ws=new THREE.Vector3(); b.getWorldScale(ws);
  b.add(obj); obj.position.copy(b.worldToLocal(target)); obj.quaternion.copy(bq.invert().multiply(rq).multiply(wq)); obj.scale.setScalar(sc*rs.x/ws.x); return obj;}
export const P2={
 tanduk(){const g=new THREE.Group(); const m=M(0xd8ccb0,{name:'Tanduk'});
   for(const s of [-1,1]){const pts=[]; for(let i=0;i<=8;i++){const t=i/8; pts.push(new THREE.Vector3(s*(0.15+t*0.6),t*0.12+Math.max(0,t-0.6)*0.5,-t*0.3-Math.max(0,t-0.5)*0.3));}
     g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),8,0.07,5).scale(1,1,1),m));}
   g.traverse(n=>n.castShadow=true); return g;},
};
