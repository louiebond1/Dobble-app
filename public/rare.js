'use strict';
const $ = s=>document.querySelector(s);
const labels=['Familiar','Unusual','Rare','Treasure'], points=[10,25,50,100];
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const names=['Louie','Ariel'];
const scale='<div class="bar">'+labels.map((label,i)=>'<span class="t'+i+'">'+label+'<b>'+points[i]+'</b></span>').join('')+'</div>';
let decks,mode=0,game;
function fresh(){return {bag:[],round:0,total:[0,0],wins:[0,0],best:0,streak:0};}
const games=[fresh(),fresh()];
function next(){
  const last=game.deck;
  if(!game.bag.length){
    game.bag=decks.slice();
    for(let i=decks.length-1;i>0;i--){
      const k=Math.floor(Math.random()*(i+1));
      [game.bag[i],game.bag[k]]=[game.bag[k],game.bag[i]];
    }
    if(last===game.bag.at(-1)) game.bag.unshift(game.bag.pop());
  }
  Object.assign(game,{deck:game.bag.pop(),round:game.round+1,plays:[],picks:[],seat:mode?game.round%2:0,phase:'type'});
  render();
}
function change(m){
  if(!decks)return;
  mode=m;game=games[m];
  $('#solo').setAttribute('aria-pressed',!mode);
  $('#duo').setAttribute('aria-pressed',!!mode);
  if(!game.round)next();else render();
}
$('#rules').onclick=()=>$('dialog').showModal();
$('#solo').onclick=()=>change(0);
$('#duo').onclick=()=>change(1);
function score(){
  const stats=mode?names.map((n,i)=>n+' <b>'+game.total[i]+'</b>'):['Score <b>'+game.total[0]+'</b>','Best turn <b>'+game.best+'</b>'];
  return '<div class="stats"><span>'+stats[0]+'</span><span>Round '+game.round+'</span><span>'+stats[1]+'</span></div>';
}
function frame(body,extra=''){
  document.body.dataset.phase=game.phase;
 $('#scores').innerHTML=score();
 $('main').innerHTML='<section class="card">'+body+'</section>'+extra;
  window.scrollTo(0,0);
 const reveal=game.phase==='offer'||game.phase==='done';
 const picks=game.phase==='done'?game.plays.filter(p=>p.value>0).flatMap(p=>p.picks):game.picks;
 const tier=picks.length?Math.max(...picks.map(w=>w.tier)):-1;
 RareSky.paint(tier,reveal,game.phase);
}
function card(w){
 return '<div class="pick t'+w.tier+'"><div class="small">'+labels[w.tier]+'</div><div class="row"><strong>'+esc(w.name)+'</strong><b>'+points[w.tier]+' pts</b></div></div>';
}
function finish(){
 const {picks,seat,plays}=game;
 const lost=picks.length>1 && picks[1].tier<=picks[0].tier;
 const value=lost?0:picks.reduce((n,w)=>n+points[w.tier],0);
 plays[seat]={picks,value,lost};
 game.picks=[];
 if(mode && !plays[1-seat]){
   game.seat=1-seat;
   game.phase='pass';
 }else{
   plays.forEach((p,i)=>game.total[i]+=p.value);
   if(mode&&plays[0].value!==plays[1].value) game.wins[Number(plays[1].value>plays[0].value)]++;
   game.best=Math.max(game.best,value);
   game.streak=value>=50?game.streak+1:0;
   game.phase='done';
 }
 render();
}
function lock(word){
 if(game.picks.includes(word)){ $('#message').textContent='Try a different answer.';return; }
 game.picks.push(word);
 if(game.picks.length===2||word.tier===3)return finish();
 game.phase='offer';render();
}
function near(a,b){
 if(a.length<4 || Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)[a,b]=[b,a];
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+Number(a.length===b.length))===b.slice(i+1)||
 (a.length===b.length&&a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
function guess(e){
 e.preventDefault();
 const typed=clean($('#word').value);
 const msg=$('#message');
 if(!typed){msg.textContent='Enter a name or word.';return;}
 const words=game.deck.words;
 const options=w=>[w.name,...(w.aliases||[])].map(clean);
 const hit=words.find(w=>clean(w.name)===typed)||words.find(w=>options(w).includes(typed))||
   words.find(w=>typed.length>3&&options(w).some(key=>key+'s'===typed||key===typed+'s'));
 if(hit)return lock(hit);
 const close=words.find(w=>options(w).some(key=>near(typed,key)));
 RareSky.miss();
 msg.textContent='That’s outside this deck. Try another for free.';
 if(close){
   const b=document.createElement('button');b.type='button';b.textContent='Did you mean '+close.name+'?';
   b.onclick=()=>lock(close);msg.append(b);
 }
 $('#word').select();
}
function result(){
 const {plays,deck,wins}=game;
 const winner=mode&&plays[0].value!==plays[1].value?names[Number(plays[1].value>plays[0].value)]:'';
 const title=mode?(winner?winner+' wins!':'A tie!'):plays[0].lost?'Risk missed':plays[0].value===100?'Treasure found!':'+'+plays[0].value+' points';
 const recap=plays.map((p,i)=>'<div class="row"><b>'+(mode?names[i]:'This turn')+'</b><b>+'+p.value+'</b></div>'+p.picks.map(card).join('')+(p.lost?'<p>The second answer needed a higher tier. No points this turn.</p>':'')).join('');
 const list=labels.map((label,i)=>{const pool=deck.words.filter(w=>w.tier===i).map(w=>esc(w.name));return pool.length?'<p><b>'+label+' · '+points[i]+'</b><br>'+pool.join(' · ')+'</p>':'';}).reverse().join('');
 const missed=deck.words.filter(w=>w.tier===3&&!plays.some(p=>p.picks.includes(w)));
 frame('<div class="small">'+esc(deck.title)+'</div><h2>'+title+'</h2>'+recap+
  (mode?'<p>Rounds won · Louie '+wins[0]+' · Ariel '+wins[1]+'</p>':'')+
  (missed.length?'<p>One 100-point answer · <b>'+esc(missed[game.round%missed.length].name)+'</b></p>':'')+
  '<button class="primary" id="next">Next round →</button><details><summary>See all '+deck.words.length+' answers</summary>'+list+'</details>',
  '<div class="row"><button class="text" id="reset">Reset scores</button><span class="fine">Unlimited rounds</span></div>');
 $('#next').onclick=next;
 $('#reset').onclick=()=>{if(confirm('Start over and clear these scores?')){games[mode]=fresh();change(mode);}};
}
function render(){
 const {deck,seat,phase,picks}=game;
 const who=mode?names[seat]+'’s turn':'Solo · Unlimited';
 const heading='<div class="small">'+who+'</div><h2>'+esc(deck.title)+'</h2>';
 if(phase==='done')return result();
 if(phase==='pass'){
  frame('<div class="small">Picks hidden</div><h2>Pass to '+names[seat]+'</h2><p>Same question. See who can go rarer.</p><button class="primary" id="start">I’m '+names[seat]+' · Play</button>');
  $('#start').onclick=()=>{game.phase='type';render();};return;
 }
 if(phase==='offer'){
  frame(heading+card(picks[0])+'<p>Bank your points or try for a higher tier. Beat it to keep both scores. Miss and this turn scores zero.</p><button id="bank" class="primary">Bank '+points[picks[0].tier]+' points</button><button id="risk" class="sub">Risk it · Go rarer</button>'+scale);
  $('#bank').onclick=finish;$('#risk').onclick=()=>{game.phase='type';render();$('#word').focus();};return;
 }
 frame(heading+(picks.length?card(picks[0])+'<p>Find a higher tier to keep both scores.</p>':'<p>Think of a rare answer · '+deck.words.length+' in this deck</p>')+
 '<form><input id="word" aria-label="Answer" placeholder="Type your answer" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="80"><div role="status" id="message"></div><button class="primary">Check answer →</button></form>'+scale,
 '<div class="row"><small class="fine">Hand-rated rarity</small><button class="text" id="skip">'+(picks.length?'Forfeit turn':mode?'Pass this turn':'Skip & reveal')+' ›</button></div>');
 $('main form').onsubmit=guess;
 $('#skip').onclick=()=>{game.picks=[];finish();};
}
async function boot(){
 try{
   const [groups,countries]=await Promise.all(['/api/jinx-deck','/api/countries'].map(async path=>(await fetch(path)).json()));
   decks=makeDecks(groups,countries);
   change(0);
 }catch{
   $('main').innerHTML='<p class="fine">Connect once to load the decks.</p><button id="retry">Try again</button>';
   $('#retry').onclick=boot;
 }
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
boot();
