(() => {
'use strict';
const $ = s => document.querySelector(s);
const canvas = $('#gameCanvas');
const gl = canvas.getContext('webgl', {antialias:true, alpha:false});
if (!gl) {
  $('#loading').classList.add('hidden');
  $('#startScreen').classList.remove('hidden');
  $('#startScreen').innerHTML = '<div class="start-card"><h1>WebGL فعال نیست</h1><p>در تنظیمات مرورگر، شتاب‌دهی سخت‌افزاری و WebGL را فعال کن و صفحه را دوباره بارگذاری کن.</p></div>';
  return;
}
const questLines = window.QUEST_LINES || [];
const sideQuests = window.SIDE_QUESTS || [];
let player = {x:0,z:13,y:0,vy:0,walk:0,yaw:0,isMoving:false,isRunning:false,name:'قهرمان'};
let cameraYaw = 0, cameraPitch = .34, cameraDistance = 15, dragging = false, pointer = {x:0,y:0};
let keys = {}, lastTime = 0, started = false, paused = false, activeNpc = null, activeSide = null;
let animationFrameId = null, lastHudUpdate = 0, lastFrameAt = 0;
let waypoint = null, toastTimer = 0, world = [], npcs = [], buildings = [];
let save = {name:'قهرمان',xp:0,coins:0,level:1,progress:{},sideDone:[],sound:false,quality:'medium'};
const VS = 'attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor; uniform mat4 uModel; uniform mat4 uView; uniform mat4 uProj; uniform vec3 uColor; varying vec3 vNormal; varying vec3 vPos; varying vec3 vColor; void main(){ vec4 p=uModel*vec4(aPos,1.0); vPos=p.xyz; vNormal=normalize(mat3(uModel)*aNormal); vColor=aColor*uColor; gl_Position=uProj*uView*p; }';
const FS = 'precision mediump float; uniform vec3 uLight; varying vec3 vNormal; varying vec3 vPos; varying vec3 vColor; void main(){ float d=max(dot(normalize(vNormal),normalize(uLight)),0.0); float shade=0.48+0.58*d; float haze=smoothstep(115.0,210.0,length(vPos)); vec3 sky=vec3(0.55,0.70,0.72); gl_FragColor=vec4(mix(vColor*shade,sky,haze),1.0); }';
function shader(type, source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
const program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
gl.useProgram(program);
const aPos=gl.getAttribLocation(program,'aPos'), aNormal=gl.getAttribLocation(program,'aNormal'), aColor=gl.getAttribLocation(program,'aColor');
const uModel=gl.getUniformLocation(program,'uModel'), uView=gl.getUniformLocation(program,'uView'), uProj=gl.getUniformLocation(program,'uProj'), uColor=gl.getUniformLocation(program,'uColor'), uLight=gl.getUniformLocation(program,'uLight');
function makeCube(){
 const faces=[
  [[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[0,0,1]],
  [[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[0,0,-1]],
  [[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-1,0,0]],
  [[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[1,0,0]],
  [[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5],[0,1,0]],
  [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5],[0,-1,0]]
 ];
 let p=[],n=[];
 faces.forEach(f=>{[0,1,2,0,2,3].forEach(i=>{p.push(...f[i]);n.push(...f[4]);});});
 const positions=new Float32Array(p),normals=new Float32Array(n);
 const pb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STATIC_DRAW);
 const nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,normals,gl.STATIC_DRAW);
 return {pb,nb,count:36,positions,normals};
}
const cube=makeCube();
const modelMatrix=new Float32Array(16);
const identityMatrix=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const whiteColor=new Float32Array([1,1,1]);
const colorCache=new Map();
let staticWorldBuffers=null;
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
gl.clearColor(.55,.70,.75,1);
function perspective(fovy,aspect,near,far){
 const f=1/Math.tan(fovy/2),nf=1/(near-far);
 return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);
}
function lookAt(eye,target){
 const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);
 return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*eye[0]+x[1]*eye[1]+x[2]*eye[2]),-(y[0]*eye[0]+y[1]*eye[1]+y[2]*eye[2]),-(z[0]*eye[0]+z[1]*eye[1]+z[2]*eye[2]),1]);
}
function model(x,y,z,sx,sy,sz,rotation){
 const r=typeof rotation==='number'?{ry:rotation}:(rotation||{});
 const rx=Number.isFinite(r.rx)?r.rx:0, ry=Number.isFinite(r.ry)?r.ry:0, rz=Number.isFinite(r.rz)?r.rz:0;
 const cx=Math.cos(rx),sxr=Math.sin(rx),cy=Math.cos(ry),syr=Math.sin(ry),cz=Math.cos(rz),szr=Math.sin(rz);
 const m00=cy*cz+syr*sxr*szr,m01=-cy*szr+syr*sxr*cz,m02=syr*cx;
 const m10=cx*szr,m11=cx*cz,m12=-sxr;
 const m20=-syr*cz+cy*sxr*szr,m21=syr*szr+cy*sxr*cz,m22=cy*cx;
 modelMatrix.set([m00*sx,m10*sx,m20*sx,0,m01*sy,m11*sy,m21*sy,0,m02*sz,m12*sz,m22*sz,0,x,y,z,1]);
 return modelMatrix;
}
function color(hex){
 const key=String(hex||'').toLowerCase();
 if(colorCache.has(key))return colorCache.get(key);
 const h=key.replace('#','');
 const value=[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
 colorCache.set(key,value);return value;
}
function bindCubeAttributes(){
 gl.bindBuffer(gl.ARRAY_BUFFER,cube.pb);gl.enableVertexAttribArray(aPos);gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ARRAY_BUFFER,cube.nb);gl.enableVertexAttribArray(aNormal);gl.vertexAttribPointer(aNormal,3,gl.FLOAT,false,0,0);
 gl.disableVertexAttribArray(aColor);gl.vertexAttrib3f(aColor,1,1,1);
}
function buildStaticWorld(){
 const geometry=window.AlgebraRenderGeometry.buildStaticGeometry(world,cube.positions,cube.normals);
 const position=gl.createBuffer(),normal=gl.createBuffer(),colorBuffer=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,position);gl.bufferData(gl.ARRAY_BUFFER,geometry.positions,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,normal);gl.bufferData(gl.ARRAY_BUFFER,geometry.normals,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,colorBuffer);gl.bufferData(gl.ARRAY_BUFFER,geometry.colors,gl.STATIC_DRAW);
 staticWorldBuffers={position,normal,color:colorBuffer,vertexCount:geometry.vertexCount};
}
function drawStaticWorld(){
 if(!staticWorldBuffers||!staticWorldBuffers.vertexCount)return;
 gl.uniformMatrix4fv(uModel,false,identityMatrix);gl.uniform3fv(uColor,whiteColor);
 gl.bindBuffer(gl.ARRAY_BUFFER,staticWorldBuffers.position);gl.enableVertexAttribArray(aPos);gl.vertexAttribPointer(aPos,3,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ARRAY_BUFFER,staticWorldBuffers.normal);gl.enableVertexAttribArray(aNormal);gl.vertexAttribPointer(aNormal,3,gl.FLOAT,false,0,0);
 gl.bindBuffer(gl.ARRAY_BUFFER,staticWorldBuffers.color);gl.enableVertexAttribArray(aColor);gl.vertexAttribPointer(aColor,3,gl.FLOAT,false,0,0);
 gl.drawArrays(gl.TRIANGLES,0,staticWorldBuffers.vertexCount);
}
function box(x,y,z,sx,sy,sz,c,rot){
 gl.uniformMatrix4fv(uModel,false,model(x,y,z,sx,sy,sz,rot||0));
 gl.uniform3fv(uColor,color(c));
 gl.drawArrays(gl.TRIANGLES,0,cube.count);
}
function add(x,y,z,sx,sy,sz,c,rot){world.push({x,y,z,sx,sy,sz,c,rot:rot||0});}
function building(x,z,w,d,h,wall,roof){
 buildings.push({x,z,w,d,h,wall,roof});
 add(x,h/2,z,w,h,d,wall);add(x,h+.5,z,w+1,1,d+1,roof);
 add(x-w*.22,1.4,z-d*.505,w*.18,2.4,.12,'#293b42');add(x+w*.22,1.4,z-d*.505,w*.18,2.4,.12,'#293b42');
 add(x,2.1,z-d*.515,w*.2,1.6,.18,'#d7c68e');
}
function tree(x,z,s){
 add(x,.8*s,z,.32*s,1.6*s,.32*s,'#725238');
 add(x,2.0*s,z,1.7*s,1.9*s,1.7*s,'#397b49');
 add(x-.45*s,1.8*s,z+.2*s,1.05*s,1.2*s,1.05*s,'#4b914e');
}
function buildWorld(){
 add(0,-.35,0,230,.5,230,'#71875d');
 add(0,-.08,0,13,.08,220,'#4a5050');add(0,-.07,0,220,.08,13,'#4a5050');
 add(-34,-.06,0,8,.08,220,'#5b6260');add(34,-.06,0,8,.08,220,'#5b6260');
 add(0,-.06,-34,220,.08,8,'#5b6260');add(0,-.06,34,220,.08,8,'#5b6260');
 add(0,.01,0,34,.12,34,'#b3a68a');
 add(0,.18,0,9,.22,9,'#667b7a');add(0,.48,0,4,.65,4,'#c7b98e');
 building(-13, -13,9,8,7,'#cbb99c','#805b43');building(13,-13,9,8,7,'#b6c6c2','#475e70');
 building(-13,13,9,8,6,'#d4c4a4','#8a664b');building(13,13,9,8,8,'#a8b7b2','#596b79');
 for(let i=-5;i<=5;i+=2){tree(i*8,-25,0.8);tree(i*8,25,.75);tree(-25,i*8,.75);tree(25,i*8,.8);}
 for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++){
  const x=col*38+(row%2)*5,z=row*38+8;
  if(Math.abs(x)<28&&Math.abs(z)<28)continue;
  building(x,z,8+(Math.abs(row+col)%3)*2,7,5+(Math.abs(row*col)%4),['#c6b99f','#aab9b5','#bd9d82'][Math.abs(row+col)%3],['#805f48','#4d6574','#a16e4b'][Math.abs(row+col)%3]);
  tree(x+7,z+5,.8);
 }
 questLines.forEach((q,i)=>{
  const x=q.pos[0],z=q.pos[1];
  add(x,-.01,z,40,.08,40,'#8a9270');
  add(x,.18,z-13,12,.36,1.1,'#34454a');add(x,.55,z-13,11,.3,.5,q.color);
  for(let k=-1;k<=1;k++){tree(x+k*10,z+12,.8);}
 });
 // Bridge district
 add(0,.7,-66,46,1.4,8,'#806c55');add(0,1.5,-66,46,.3,7,'#bda57b');
 for(let x=-20;x<=20;x+=4)add(x,2.5,-66,.35,3,.35,'#5d6665');
 // Water district: tank shell and pipe runs
 add(66,4,0,13,8,13,'#657a83');add(66,2.8,0,10,5.6,10,'#4b9db6');
 add(66,8.5,0,14,.8,14,'#53666a');add(52,1,0,2,2,28,'#4f8895');add(77,1,0,2,2,28,'#4f8895');
 // Farm rows
 add(-66,.02,0,38,.08,38,'#806548');
 for(let r=0;r<12;r++){let z=-16+r*2.8;add(-66,.25,z,38,.18,.4,'#a17a4f');}
 building(-82,-20,10,8,5,'#aa8d64','#77523b');
 // Industrial zone
 building(66,66,23,15,12,'#65717a','#425968');
 add(66,.7,82,28,1.4,5,'#4d5152');
 for(let x=53;x<80;x+=4)add(x,1.6,82,2,1.8,2,'#b98747');
 // Architecture zone
 building(-66,-66,19,16,9,'#c7bca9','#776c5d');
 for(let x=-80;x<=-52;x+=4)for(let z=-80;z<=-56;z+=4)add(x,.5,z,3,1,3,'#a9a69d');
 // Solar district
 add(0,.35,66,35,.6,28,'#8b8062');
 for(let x=-14;x<=14;x+=7)for(let z=57;z<=75;z+=6)add(x,1.2,z,5,.3,3,'#3f6980',-.12);
 // Market
 for(let x=-82;x<=-50;x+=8){add(x,1,-66,5,2,4,'#a67b4c');add(x,2.2,-66,5,.3,4,'#c58a4d');}
 // Mine
 add(66,.8,-66,30,1.6,25,'#786e62');add(66,4,-78,16,7,2,'#554c45');add(66,2,-77,6,3,.3,'#282e30');
 if(window.AlgebraWorldEnvironment&&typeof window.AlgebraWorldEnvironment.decorateWorld==='function'){
  window.AlgebraWorldEnvironment.decorateWorld({add,tree});
 }
}
function addNpcs(){
 npcs=questLines.map(q=>({id:q.id,name:q.npc,role:q.role,district:q.district,x:q.pos[0],z:q.pos[1]-6,color:q.color,icon:q.icon}));
 npcs.push({id:'side',name:'استاد دانا',role:'تابلوی چالش‌های شهر',district:'میدان مرکزی',x:4,z:9,color:'#e6c46f',icon:'∑'});
}
function drawPerson(x,z,c,walk,isHero){
 const bob=Math.abs(Math.sin(walk))*.08;
 box(x,1.1+bob,z,.8,1.35,.55,c);
 box(x,2.05+bob,z,.62,.62,.6,'#c99a77');
 box(x,2.38+bob,z,.68,.18,.65,isHero?'#263d48':'#35434a');
 box(x-.22,1.05+bob,z,.24,.9,.28,'#344755',Math.sin(walk)*.25);
 box(x+.22,1.05+bob,z,.24,.9,.28,'#344755',-Math.sin(walk)*.25);
}
function drawDynamic(renderBox=box){
 questLines.forEach(q=>{
  const p=save.progress[q.id]||0,x=q.pos[0],z=q.pos[1];
  if(q.id==='water'){renderBox(x,2+p*.55,z,8,1+p*1.1,8,p?'#4b9fbb':'#365965');}
  if(q.id==='farmer'){for(let i=0;i<Math.min(5,p);i++)for(let j=0;j<5;j++)renderBox(x-12+j*6,.5+i*.15,z-12+i*4,.5,.7+i*.22,.5,'#5d9d4c');}
  if(q.id==='engineer'&&p>0){for(let i=0;i<Math.min(5,p);i++)renderBox(-16+i*8,1.75,-66,1,.5,8,'#d8bd8d');}
  if(q.id==='mechanic'&&p>0){renderBox(x,2.4,82,25,.3,3,'#a97742');for(let i=0;i<Math.min(5,p);i++)renderBox(x-10+i*5,3.3,82,2,2,2,'#e0ad5f');}
  if(q.id==='architect'&&p>0){for(let i=0;i<Math.min(5,p);i++)renderBox(x-9+i*4,2+p*.35,z+11,2,2+p*.35,2,'#d2c8b7');}
  if(q.id==='solar'&&p>0){for(let i=0;i<Math.min(5,p);i++)renderBox(x-12+i*6,2.2,z-3,4,.25,3,'#59a8cd');}
  if(q.id==='merchant'&&p>0){for(let i=0;i<Math.min(5,p);i++)renderBox(x-10+i*5,1.5,z+5,2,2,2,'#d0a45f');}
  if(q.id==='geologist'&&p>0){for(let i=0;i<Math.min(5,p);i++)renderBox(x-10+i*5,1,z+7,3,2,3,'#8b8984');}
 });
}
function renderScale(){
 const d=window.devicePixelRatio||1;
 if(save.quality==='low')return Math.min(d,.85);
 if(save.quality==='high')return Math.min(d,1.8);
 return Math.min(d,1.25);
}
function resize(){
 const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),d=renderScale();
 const width=Math.max(1,Math.round(w*d)),height=Math.max(1,Math.round(h*d));
 if(canvas.width===width&&canvas.height===height)return false;
 canvas.width=width;canvas.height=height;
 gl.viewport(0,0,width,height);
 return true;
}
function render(){
 const aspect=canvas.width/Math.max(1,canvas.height),fx=Math.sin(cameraYaw),fz=Math.cos(cameraYaw);
 const eye=[player.x+fx*cameraDistance*Math.cos(cameraPitch),5+cameraDistance*Math.sin(cameraPitch),player.z+fz*cameraDistance*Math.cos(cameraPitch)];
 const view=lookAt(eye,[player.x,1.0,player.z]),proj=perspective(Math.PI/3,aspect,.1,260);
 const threeWorld=window.AlgebraRealHero&&window.AlgebraRealHero.worldReady;
 if(!threeWorld){
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  gl.uniformMatrix4fv(uView,false,view);gl.uniformMatrix4fv(uProj,false,proj);gl.uniform3fv(uLight,[-.4,.9,.35]);
  drawStaticWorld();bindCubeAttributes();
  drawDynamic();
  if(window.AlgebraWorldScene&&typeof window.AlgebraWorldScene.draw==='function')window.AlgebraWorldScene.draw({box,player,save});
  npcs.forEach(n=>{drawPerson(n.x,n.z,n.color,performance.now()*.002+n.x,false);box(n.x,3.2,n.z,.7,.13,.7,n.color);});
  if(!window.AlgebraRealHero || !window.AlgebraRealHero.ready){
   if(window.AlgebraCharacter&&typeof window.AlgebraCharacter.drawCharacter==='function')window.AlgebraCharacter.drawCharacter({box},player,performance.now()/1000);
   else drawPerson(player.x,player.z,'#da9f4f',player.walk,true);
  }
 }
 if(window.AlgebraRealHero&&window.AlgebraRealHero.worldReady){
  window.AlgebraRealHero.render({player,viewMatrix:view,projectionMatrix:proj,canvas});
 }
 drawMiniMap();
}
function fa(v){return String(v).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);}
function distance(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function nearestNpc(){return npcs.reduce((best,n)=>distance(player,n)<distance(player,best)?n:best,npcs[0]);}
function showToast(t){const el=$('#toast');el.textContent=t;el.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add('hidden'),2400);}
function saveGame(){try{localStorage.setItem('algebraAdventureSaveV2',JSON.stringify(save));}catch(e){console.warn(e);}}
function loadSave(){try{const d=JSON.parse(localStorage.getItem('algebraAdventureSaveV2')||'null');if(d&&d.progress){const quality=['low','medium','high'].includes(d.quality)?d.quality:'medium';save=Object.assign(save,d,{quality});}}catch(e){console.warn(e);}}
function updateHud(){
 $('#level').textContent=fa(save.level);$('#xp').textContent=fa(save.xp%100)+' / ۱۰۰';$('#coins').textContent=fa(save.coins);$('#xpBar').style.width=(save.xp%100)+'%';
 const n=nearestNpc();$('#districtLabel').textContent=n&&distance(player,n)<24?n.district:districtAt(player.x,player.z);
 const q=questLines.find(v=>v.id===trackedLine);const tracked=save.progress[trackedLine]||0;
 $('#objectiveText').textContent=(window.AlgebraWorldScene&&window.AlgebraWorldScene.objective&&window.AlgebraWorldScene.objective(player))||(q?q.npc+' | مرحله '+Math.min(tracked+1,5)+' از ۵ | '+Math.round(Math.hypot(player.x-q.pos[0],player.z-q.pos[1]))+' متر':'به متخصص نزدیک شو و E را بزن.');
}
let trackedLine='engineer';
function districtAt(x,z){if(Math.hypot(x,z)<25)return 'میدان مرکزی';let best=questLines.reduce((a,q)=>{let d=Math.hypot(x-q.pos[0],z-q.pos[1]);return d<a.d?{d,name:q.district}:a;},{d:999,name:'حومه شهر'});return best.d<38?best.name:'حومه شهر';}
function drawMiniMap(){
 const c=$('#minimap');if(!c||$('#minimapWrap').classList.contains('hidden'))return;
 const ctx=c.getContext('2d'),w=c.width;ctx.fillStyle='#20393b';ctx.fillRect(0,0,w,w);ctx.strokeStyle='#65796f';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,w);ctx.moveTo(0,w/2);ctx.lineTo(w,w/2);ctx.stroke();
 const pt=(x,z)=>[w/2+x/220*w,w/2+z/220*w];
 questLines.forEach(q=>{const p=pt(q.pos[0],q.pos[1]);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(p[0],p[1],4,0,Math.PI*2);ctx.fill();});
 if(window.AlgebraWorldScene&&window.AlgebraWorldScene.drawMiniMap)window.AlgebraWorldScene.drawMiniMap(ctx,pt);
 const h=pt(player.x,player.z);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(h[0],h[1],5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e7c46d';ctx.lineWidth=2;ctx.stroke();
}
function beginGame(fresh){
 if(fresh){save={name:($('#heroName').value||'قهرمان').trim(),xp:0,coins:0,level:1,progress:{},sideDone:[],sound:false,quality:'medium'};player.x=0;player.z=13;resize();}
 else player.name=save.name||'قهرمان';
 player.name=save.name;started=true;paused=false;
 $('#loading').classList.add('hidden');$('#startScreen').classList.add('hidden');
 ['hud','minimapWrap','objective','controls'].forEach(id=>$('#'+id).classList.remove('hidden'));
 saveGame();updateHud();showToast('به شهر ماجراجویی خوش آمدی؛ به متخصصان نزدیک شو.');if(window.AlgebraRealHero&&typeof window.AlgebraRealHero.initialize==='function')window.AlgebraRealHero.initialize();startFrameLoop();
}
function openDialog(html){$('#dialogContent').innerHTML=html;$('#dialogShade').classList.remove('hidden');}
function talk(npc){
 if(window.AlgebraWorldScene&&window.AlgebraWorldScene.talk&&window.AlgebraWorldScene.talk(npc))return;
 if(npc.id==='side'){openSideBoard();return;}
 activeNpc=npc;trackedLine=npc.id;save.lastLine=npc.id;
 const q=questLines.find(x=>x.id===npc.id);if(!q)return;
 const p=save.progress[q.id]||0;if(p>=q.stages.length){openDialog('<div class="success-banner"><b>این مسیر کامل شده است.</b><p>همه پنج مرحله '+q.name+' را با موفقیت انجام داده‌ای.</p><button class="primary" id="completeClose">بازگشت به شهر</button></div>');$('#completeClose').addEventListener('click',()=>$('#dialogShade').classList.add('hidden'));return;}const s=q.stages[p];
 openDialog('<div class="lesson-head"><div class="npc-avatar">'+q.icon+'</div><div><h2>'+q.npc+'</h2><div class="sub">'+q.role+' • '+q.district+'</div></div></div><p class="sub">'+q.desc+'</p><div class="lesson-box"><span class="badge">مرحله '+fa(p+1)+' از ۵ • '+s.skill+'</span><h3>'+s.title+'</h3><p>'+s.story+'</p><div class="equation">'+s.eq+'</div><div class="hint">'+s.hint+'</div><p class="sub">نکته آموزشی: '+s.explain+'</p><div class="answer-row"><input id="answerInput" type="number" step="any" placeholder="مقدار x"><button id="submitAnswer" class="primary">بررسی پاسخ</button></div><div id="answerFeedback"></div></div>');
 $('#submitAnswer').addEventListener('click',checkAnswer);
 $('#answerInput').addEventListener('keydown',e=>{if(e.key==='Enter')checkAnswer();});
 setTimeout(()=>$('#answerInput').focus(),80);
}
function checkAnswer(){
 const q=questLines.find(x=>x.id===activeNpc.id),p=save.progress[q.id]||0,s=q.stages[p],v=Number($('#answerInput').value);
 const f=$('#answerFeedback');if(!Number.isFinite(v)){f.innerHTML='<div class="feedback bad">یک عدد وارد کن.</div>';return;}
 if(Math.abs(v-s.answer)<.00001){
  save.progress[q.id]=p+1;save.xp+=100;save.coins+=25;if(save.xp>=save.level*300){save.level++;showToast('سطح جدید باز شد!');}
  saveGame();updateHud();
  f.innerHTML='<div class="success-banner"><b>آفرین! پاسخ درست است.</b><p>'+s.reward+'</p><p>راه‌حل: '+s.steps.join(' ← ')+'</p><button id="nextStep" class="primary">ادامه در شهر</button></div>';
  $('#nextStep').addEventListener('click',()=>{$('#dialogShade').classList.add('hidden');showToast('تغییر در محیط شهر انجام شد؛ برای مرحله بعد دوباره با متخصص صحبت کن.');render();});
 }else{f.innerHTML='<div class="feedback bad">هنوز درست نیست. '+s.hint+' دوباره امتحان کن.</div>';}
}
function openSideBoard(){
 const done=save.sideDone.length;
 openDialog('<h2>تالار چالش‌های شهر</h2><p class="sub">۱۲ مسئله جانبی؛ هر زمان می‌توانی یکی را انتخاب کنی.</p><div class="progress-track"><i style="width:'+(done/12*100)+'%"></i></div><div class="card-meta"><span>تکمیل‌شده</span><b>'+fa(done)+' از ۱۲</b></div><div class="lesson-grid">'+sideQuests.map((s,i)=>'<article class="side-card"><div class="badge">'+s.category+'</div><h3>'+s.title+'</h3><p>'+s.prompt+'</p><button class="card-btn '+(save.sideDone.includes(i)?'secondary':'primary')+'" data-side="'+i+'">'+(save.sideDone.includes(i)?'مرور مأموریت':'شروع چالش')+'</button></article>').join('')+'</div>');
 $('#dialogContent').querySelectorAll('[data-side]').forEach(b=>b.addEventListener('click',()=>startSide(+b.dataset.side)));
}
function startSide(i){
 activeSide=i;const s=sideQuests[i];
 openDialog('<h2>'+s.title+'</h2><div class="sub">'+s.category+'</div><div class="lesson-box"><p>'+s.prompt+'</p><div class="equation">'+s.eq+'</div><div class="hint">'+s.hint+'</div><div class="answer-row"><input id="sideAnswer" type="number" step="any" placeholder="پاسخ"><button id="sideSubmit" class="primary">ثبت پاسخ</button></div><div id="sideFeedback"></div></div>');
 $('#sideSubmit').addEventListener('click',()=>{
  const v=Number($('#sideAnswer').value),f=$('#sideFeedback');
  if(v===s.answer){if(!save.sideDone.includes(i)){save.sideDone.push(i);save.xp+=s.reward;save.coins+=Math.round(s.reward/3);}saveGame();updateHud();f.innerHTML='<div class="success-banner"><b>پاسخ درست!</b><p>'+s.explain+'</p><button class="primary" id="sideBack">بازگشت به تالار</button></div>';$('#sideBack').addEventListener('click',openSideBoard);}
  else f.innerHTML='<div class="feedback bad">دوباره تلاش کن. '+s.hint+'</div>';
 });
}
function openPanel(type){
 if(type==='world'&&window.AlgebraWorldScene){window.AlgebraWorldScene.openMap();return;}
 const c=$('#panelContent');let html='';
 if(type==='map'){
  html='<h2>نقشه شهر</h2><p class="sub">انتخاب مقصد فقط راهنما را تغییر می‌دهد؛ بازیکن جابه‌جا نمی‌شود.</p><div class="district-grid">';
  questLines.forEach(q=>{let d=Math.round(Math.hypot(player.x-q.pos[0],player.z-q.pos[1]));html+='<article class="district-card"><h3>'+q.icon+' '+q.district+'</h3><p>'+q.desc+'</p><div class="card-meta"><span>پیشرفت '+fa(save.progress[q.id]||0)+' از ۵</span><span>'+fa(d)+' متر</span></div><button class="card-btn secondary" data-dest="'+q.id+'">انتخاب مقصد</button></article>';});
  html+='</div>';
 }else if(type==='quests'){
  html='<h2>دفتر مأموریت‌ها</h2><div class="quest-grid">';
  questLines.forEach(q=>{let p=save.progress[q.id]||0;html+='<article class="quest-card"><div class="badge">'+q.district+'</div><h3>'+q.icon+' '+q.name+'</h3><p>'+q.desc+'</p><div class="progress-track"><i style="width:'+(p/5*100)+'%"></i></div><div class="card-meta">'+fa(p)+' از ۵ مرحله</div><button class="card-btn secondary" data-dest="'+q.id+'">نمایش مسیر</button></article>';});
  html+='</div><button class="primary" id="sideBoardBtn">تالار ۱۲ چالش جانبی</button>';
 }else if(type==='journal'){
  const formulas=[['جمع و تفریق','x+a=b  ⇒  x=b−a'],['ضرب و تقسیم','ax=b  ⇒  x=b÷a'],['معادله دو مرحله‌ای','ax+b=c  ⇒  x=(c−b)÷a'],['مجهول در دو طرف','ax+b=cx+d  ⇒  (a−c)x=d−b'],['محیط مستطیل','P=2L+2W'],['مساحت مستطیل','A=L×W'],['محیط مربع','P=4s']];
  html='<h2>دفتر جبر قهرمان</h2><p class="sub">فرمول‌های کلیدی را هنگام حل مرحله‌ها مرور کن.</p><div class="journal-list">'+formulas.map(f=>'<div class="journal-row"><b>'+f[0]+'</b><span dir="ltr">'+f[1]+'</span></div>').join('')+'</div>';
 }else{
  html='<h2>تنظیمات</h2><div class="setting-row"><span>نام قهرمان</span><input id="renameHero" maxlength="18" value="'+save.name+'"></div><div class="setting-row"><span>کیفیت گرافیک</span><select id="qualitySelect"><option value="high">بالا</option><option value="medium">متعادل</option><option value="low">سبک</option></select></div><div class="setting-row"><span>ذخیره پیشرفت</span><button id="saveNow">ذخیره دستی</button></div><p class="sub">کنترل‌ها: WASD حرکت، Shift دویدن، کشیدن ماوس چرخش دوربین، E تعامل، Space پرش، M نقشه و Esc توقف.</p>';
 }
 c.innerHTML=html;$('#panelShade').classList.remove('hidden');
 c.querySelectorAll('[data-dest]').forEach(b=>b.addEventListener('click',()=>{let q=questLines.find(x=>x.id===b.dataset.dest);if(q){trackedLine=q.id;waypoint={x:q.pos[0],z:q.pos[1]};showToast('مقصد روی نقشه مشخص شد.');}$('#panelShade').classList.add('hidden');}));
 const side=$('#sideBoardBtn');if(side)side.addEventListener('click',()=>{$('#panelShade').classList.add('hidden');openSideBoard();});
 const saveBtn=$('#saveNow');if(saveBtn)saveBtn.addEventListener('click',()=>{saveGame();showToast('پیشرفت ذخیره شد.');});
 const rename=$('#renameHero');if(rename)rename.addEventListener('change',()=>{save.name=rename.value.trim()||'قهرمان';player.name=save.name;saveGame();});
 const quality=$('#qualitySelect');if(quality){quality.value=save.quality;quality.addEventListener('change',()=>{save.quality=['low','medium','high'].includes(quality.value)?quality.value:'medium';resize();saveGame();lastFrameAt=0;if(started&&!paused)render();showToast('کیفیت گرافیک ذخیره شد.');});}
}
function interact(){
 const n=nearestNpc();if(n&&distance(player,n)<9){talk(n);return;}
 showToast('برای تعامل به شخصیت نزدیک‌تر شو.');
}
function closeUI(){if(!$('#dialogShade').classList.contains('hidden')){$('#dialogShade').classList.add('hidden');return;}if(!$('#panelShade').classList.contains('hidden')){$('#panelShade').classList.add('hidden');return;}paused=!paused;if(paused)stopFrameLoop();else startFrameLoop();showToast(paused?'بازی متوقف شد':'ادامه ماجراجویی');}
function update(dt){
 if(!started||paused)return;
 let dx=0,dz=0;if(keys.KeyW||keys.ArrowUp)dz-=1;if(keys.KeyS||keys.ArrowDown)dz+=1;if(keys.KeyA||keys.ArrowLeft)dx-=1;if(keys.KeyD||keys.ArrowRight)dx+=1;
 player.isMoving=!!(dx||dz);
 player.isRunning=player.isMoving&&(keys.ShiftLeft||keys.ShiftRight);
 if(player.isMoving){const l=Math.hypot(dx,dz);dx/=l;dz/=l;const angle=Math.atan2(dx,dz)+cameraYaw;let speed=player.isRunning?15:8;
  player.x+=Math.sin(angle)*speed*dt;player.z+=Math.cos(angle)*speed*dt;player.walk+=dt*(player.isRunning?14:10);player.yaw=angle;
 }
 if(player.y>0||player.vy>0){player.vy-=22*dt;player.y+=player.vy*dt;if(player.y<0){player.y=0;player.vy=0;}}
 player.x=Math.max(-108,Math.min(108,player.x));player.z=Math.max(-108,Math.min(108,player.z));
 if(waypoint&&Math.hypot(player.x-waypoint.x,player.z-waypoint.z)<5){waypoint=null;showToast('به مقصد رسیدی.');}
}
function loop(t){const dt=Math.min(.04,(t-lastTime)/1000||0);lastTime=t;update(dt);render();updateHud();requestAnimationFrame(loop);}
function interactHint(){
 const n=nearestNpc();const h=$('#interactionHint');
 if(started&&n&&distance(player,n)<9&&!paused&&!$('#dialogShade').classList.contains('hidden')){} 
 if(started&&n&&distance(player,n)<9&&!paused&&$('#dialogShade').classList.contains('hidden')){h.textContent='E  تعامل با '+n.name;h.classList.remove('hidden');}
 else h.classList.add('hidden');
}
function stopFrameLoop(){if(animationFrameId!==null){cancelAnimationFrame(animationFrameId);animationFrameId=null;}}
function startFrameLoop(){if(!started||paused||document.hidden||animationFrameId!==null)return;lastTime=performance.now();lastFrameAt=lastTime;animationFrameId=requestAnimationFrame(frameLoop);}
function frameLoop(t){
 animationFrameId=null;
 if(!started||paused||document.hidden)return;
 const fps=save.quality==='low'?30:(save.quality==='high'?60:45);
 if(t-lastFrameAt>=1000/fps){
  const dt=Math.min(.04,(t-lastTime)/1000||0);lastTime=t;
  update(dt);render();
  if(t-lastHudUpdate>=100){updateHud();interactHint();lastHudUpdate=t;}
  lastFrameAt=t;
 }
 animationFrameId=requestAnimationFrame(frameLoop);
}
function init(){
 try{buildWorld();buildStaticWorld();addNpcs();loadSave();resize();setTimeout(()=>{ $('#loadBar').style.width='100%';$('#loadText').textContent='شهر آماده است';setTimeout(()=>{$('#loading').classList.add('hidden');$('#startScreen').classList.remove('hidden');if(localStorage.getItem('algebraAdventureSaveV2'))$('#continueGame').classList.remove('hidden');else $('#continueGame').classList.add('hidden');},250);},250);}
 catch(e){console.error(e);$('#loadText').textContent='خطا در راه‌اندازی: '+e.message;}
}
$('#newGame').addEventListener('click',()=>beginGame(true));
$('#continueGame').addEventListener('click',()=>beginGame(false));
$('#closeDialog').addEventListener('click',()=>$('#dialogShade').classList.add('hidden'));
$('#closePanel').addEventListener('click',()=>$('#panelShade').classList.add('hidden'));
$('#hud nav').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));
window.addEventListener('keydown',e=>{
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(e.code==='Escape'){closeUI();return;}
 if(e.code==='KeyM'){openPanel('map');return;}
 if(e.code==='KeyE'&&!e.repeat)interact();
 if(e.code==='Space'&&!e.repeat&&player.y===0){player.vy=8;}
 keys[e.code]=true;
});
window.addEventListener('keyup',e=>keys[e.code]=false);window.addEventListener('blur',()=>keys={});
canvas.addEventListener('pointerdown',e=>{dragging=true;pointer={x:e.clientX,y:e.clientY};});
canvas.addEventListener('pointermove',e=>{if(dragging){let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;cameraYaw-=dx*.006;cameraPitch=Math.max(.12,Math.min(.8,cameraPitch+dy*.004));pointer={x:e.clientX,y:e.clientY};}});
canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);
canvas.addEventListener('wheel',e=>cameraDistance=Math.max(8,Math.min(25,cameraDistance+e.deltaY*.012)),{passive:true});
$('#panelShade').addEventListener('click',e=>{if(e.target.id==='panelShade')$('#panelShade').classList.add('hidden');});
$('#dialogShade').addEventListener('click',e=>{if(e.target.id==='dialogShade')$('#dialogShade').classList.add('hidden');});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFrameLoop();else startFrameLoop();});

window.AlgebraGameAPI = {
 isStarted(){return started;},
 registerNpc(npc){if(npc&&npc.id&&!npcs.some(n=>n.id===npc.id))npcs.push(npc);},
 openDialog,
 pause(){paused=true;stopFrameLoop();},
 resume(){paused=false;startFrameLoop();},
 teleport(x,z){player.x=x;player.z=z;player.y=0;player.vy=0;render();updateHud();},
 setCamera(yaw,pitch,distance){cameraYaw=yaw;cameraPitch=pitch;cameraDistance=distance;},
 setWaypoint(x,z){waypoint={x,z};},
 getSceneData(){
  const dynamicObjects=[];
  const collect=(x,y,z,sx,sy,sz,c,rotation)=>{
   const rot=typeof rotation==='number'?rotation:(rotation&&Number.isFinite(rotation.ry)?rotation.ry:0);
   dynamicObjects.push({x,y,z,sx,sy,sz,c,rot});
  };
  drawDynamic(collect);
  if(window.AlgebraWorldScene&&typeof window.AlgebraWorldScene.draw==='function'){
   window.AlgebraWorldScene.draw({box:collect});
  }
  return {staticObjects:world, dynamicObjects, buildings, npcs};
 },
 award(xp,coins){save.xp+=xp;save.coins+=coins;if(save.xp>=save.level*300){save.level++;showToast('سطح جدید باز شد!');}saveGame();updateHud();},
 notify:showToast,
 save:saveGame
};

init();
})();
