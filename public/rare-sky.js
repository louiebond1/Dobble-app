// A small rotating, faceted crystal, drawn back-to-front in its own orbital plane.
const RareSky=(()=>{
 const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
 const slow=matchMedia('(prefers-reduced-motion: reduce)');
 const sound=document.querySelector('#sound');
 let tally=null,audio,enabled=false,level=-1,burst=false,start=0,width,height,raf=0,previous=0;
 const tau=2*Math.PI, {sin,cos}=Math;
 const colours=['#cbb9ff','#a5cdff','#68e5c6','#d7a8ff','#ffd279'];
 const hues=[255,213,162,280,40];
 const particles=Array.from({length:90},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
 function notes(sequence){
   if(!audio||!enabled)return;
   sequence.forEach((semitones,i)=>{
     const t=audio.currentTime+i*.086;
     const osc=audio.createOscillator(),vol=audio.createGain();
     osc.frequency.value=392*2**(semitones/12);
     vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(.055,t+.012);
     vol.gain.exponentialRampToValueAtTime(.0001,t+.55);
     osc.connect(vol);vol.connect(audio.destination);osc.start(t);osc.stop(t+.57);
   });
 }
 sound.onclick=()=>{
   try{
     audio ||= new (window.AudioContext||window.webkitAudioContext)();
     enabled=!enabled;
     if(enabled){audio.resume();notes([0,7]);}else audio.suspend();
     sound.setAttribute('aria-pressed',enabled);
     sound.querySelector('span').textContent=enabled?'Sound on':'Sound off';
   }catch{sound.querySelector('span').textContent='Audio unavailable';}
 };
 function sparkle(x,y,s,alpha,fill){
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=Number(alpha);ctx.fillStyle=fill;
   ctx.beginPath();ctx.moveTo(0,-s);
   for(let i=0;i<4;i++){ctx.quadraticCurveTo(0,0,s,0);ctx.rotate(Math.PI/2);}
   ctx.fill();ctx.restore();
 }
 function gem(r,theta,pitch,hue){
   const ring=(y,radius,offset)=>Array.from({length:8},(_,i)=>{
     const a=theta+tau*i/8+offset,x=radius*cos(a),z=radius*sin(a);
     return [x,y*cos(pitch)-z*sin(pitch),z*cos(pitch)+y*sin(pitch)];
   });
   const top=ring(-.8,.37,.31),mid=ring(-.22,.86,0),rim=ring(-.08,.87,0),tip=ring(1.04,0,0)[0];
   const faces=[];
   function face(verts,k){
     const depth=verts.reduce((a,v)=>a+v[2],0)/verts.length;
     const [a,b,c]=verts, u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
     const [x,y,z]=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
     const light=Math.abs((-.48*x-.72*y+.5*z)/(Math.hypot(x,y,z)||1));
     const lit=28+light*43+Math.pow(light,8)*19+k;
     faces.push({verts,depth,fill:'hsl('+(hue+12-24*light)+' 93% '+Math.min(lit,98)+'%)'});
   }
   face(top,20);
   for(let i=0;i<8;i++){
     const j=(i+1)%8;
     face([top[i],mid[i],mid[j]],i%2?4:15);
     face([top[i],top[j],mid[j]],0);
     face([mid[i],rim[i],rim[j],mid[j]],18);
     face([rim[i],rim[j],tip],i%2?-3:8);
   }
   ctx.save();ctx.rotate(-.16+.08*sin(theta));
   ctx.lineWidth=.7;ctx.strokeStyle='#ffffff7d';
   for(const f of faces.sort((a,b)=>a.depth-b.depth)){
     ctx.beginPath();
     for(const [x,y] of f.verts)ctx.lineTo(x*r,y*r);
     ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();ctx.stroke();
   }
   ctx.restore();
 }
 function draw(now){
   const t=slow.matches?1:now/1000;
   const age=slow.matches?3:Math.max(0,(now-start)/1000);
   if(tally){
     const amount=slow.matches?1:Math.min(1,age/.72);
     tally.el.textContent='+'+Math.round(tally.total*(1-(1-amount)**3))+' points';
     if(amount===1)tally=null;
   }
   const accent=colours[level+1];
   const r=Math.min(height*.225,width*.139),pulse=Math.min(1,age/.84);
   ctx.clearRect(0,0,width,height);
   ctx.save();ctx.translate(width/2,height/2);
   const glow=ctx.createRadialGradient(0,0,0,0,0,r*2.5);
   glow.addColorStop(0,accent+'60');glow.addColorStop(.52,accent+'1e');glow.addColorStop(1,accent+'00');
   ctx.fillStyle=glow;ctx.fillRect(-width/2,-height/2,width,height);
   for(const [x,y,s,a] of particles){
     sparkle((x-.5)*width,(y-.5)*height*.77,1+s**6*5,(.52+.36*cos(a*t*3+x*25))*sin(y*Math.PI),s>.75?'#ffe8b7':'#c9dbff');
   }
   for(let i=0;i<2;i++){
     ctx.save();ctx.rotate(i?.25:-.28);
     const d=r*(i?2.05:2.75);
     ctx.strokeStyle=accent+(i?'42':'71');ctx.lineWidth=.85;
     ctx.beginPath();ctx.ellipse(0,0,d,.57*r,0,0,tau);ctx.stroke();
     const a=t*(i?-.66:.49)+(i?3.5:.1);
     ctx.fillStyle=i?'#fff6dc':accent;ctx.beginPath();ctx.arc(d*cos(a),.57*r*sin(a),i?3:4,0,tau);ctx.fill();
     ctx.restore();
   }
   if(burst&&pulse<1){
     ctx.strokeStyle=accent;ctx.globalAlpha=(1-pulse)**2;ctx.lineWidth=2;
     ctx.beginPath();ctx.arc(0,0,r*(.7+2.5*pulse),0,tau);ctx.stroke();ctx.globalAlpha=1;
     for(const [x,y,s] of particles.slice(0,15+level*11)){
       const a=tau*x,d=r*(.65+(1-(1-pulse)**3)*(1.2+2*y));
       sparkle(d*cos(a),d*sin(a)*.59+r*.38*pulse*pulse,(3+6*s)*(1-pulse),1-pulse,accent);
     }
   }
   ctx.translate(0,4*sin(t*1.75));
   const zoom=burst?1+.31*sin(pulse*Math.PI)*sin(pulse*Math.PI*1.9):1;
   gem(r*zoom,t*.46+(burst?tau*(1-(1-pulse)**3):0),.31+.12*sin(t),hues[level+1]);
   sparkle(-r*.6,-r*.55,6+5*Math.sin(t*2.5),'0.95','#fff');
   ctx.restore();
 }
 function tick(t){
   raf=0;
   if(document.hidden||!width||!height)return;
   if(t-previous>31||slow.matches){draw(t);previous=t;}
   if(!slow.matches)raf=requestAnimationFrame(tick);
 }
 function redraw(){
   if(raf)cancelAnimationFrame(raf);
   previous=-100;raf=requestAnimationFrame(tick);
 }
 new ResizeObserver(()=>{
   const ratio=Math.min(devicePixelRatio||1,2);
   width=canvas.clientWidth;height=canvas.clientHeight;
   canvas.width=width*ratio;canvas.height=height*ratio;
   ctx.setTransform(ratio,0,0,ratio,0,0);redraw();
 }).observe(canvas);
 slow.addEventListener('change',redraw);document.addEventListener('visibilitychange',redraw);
 return {
   paint(tier,reveal,phase){
     level=tier;burst=reveal&&level>=0;start=performance.now();
     document.documentElement.style.setProperty('--accent',colours[level+1]);
     document.documentElement.style.setProperty('--glow','hsl('+hues[level+1]+' 65% 43%)');
     const title=document.querySelector('main h2');
     tally=null;
     if(phase==='done'&&burst&&!slow.matches&&/^\+\d+ points$/.test(title?.textContent)){
       title.setAttribute('aria-label',title.textContent);
       const el=document.createElement('span');
       el.setAttribute('aria-hidden','true');
       tally={total:parseInt(title.textContent,10),el};
       el.textContent='+0 points';title.replaceChildren(el);
     }
     if(burst)notes([[0,4],[0,7,12],[0,4,9,16],[0,7,12,16,19,24]][tier]);
     else if(phase==='done')notes([-3,-8]);
     else if(phase==='pass')notes([2,5]);
     redraw();
   },
   miss(){
     notes([-8,-11]);
     if(!slow.matches)document.querySelector('#word').animate([0,-5,5,-3,3,0].map(x=>({transform:'translateX('+x+'px)'})),240);
   }
 };
})();
