
// ===== ULTRA ZIRO online extension (design-preserving add-on) =====
(function(){
'use strict';
const API='api.php';
const $id=id=>document.getElementById(id);
const store={get(k,d){try{return JSON.parse(localStorage.getItem('uz-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('uz-'+k,JSON.stringify(v))}catch{}}};
let profile=store.get('profile',{name:'',skin:'default',medals:{},ach:{},history:[],perfects:0,weeklyBadges:[]});
const saveProfile=()=>store.set('profile',profile);
const SKINS={default:{label:'기본 (1128)',desc:'초록 패턴 티 · 검은 캡',shirt:'#376f60',cap:'#182b34',scale:1,bib:1128},
 transjeju:{label:'트랜스제주 레이스킷',desc:'주황 레이스 티 · 흰 캡',shirt:'#e8641c',cap:'#f2f0d9',scale:1,bib:1128},
 night:{label:'나이트 트레일',desc:'네이비 킷 · 헤드램프 상시 점등',shirt:'#2b3566',cap:'#10131f',scale:1,bib:1128,acc:'headlamp'},
 winter:{label:'윈터 스노우',desc:'화이트 재킷 · 레드 캡과 머플러',shirt:'#dfe9ee',cap:'#b33a3a',scale:1,bib:1128,acc:'scarf',
  unlock:()=>Object.keys(profile.medals||{}).length>=1,unlockText:'아무 코스나 1회 완주하면 열려요'},
 deerrider:{label:'사슴 라이더',desc:'청록 킷 · 사슴오름 부스터 기념',shirt:'#2e8f86',cap:'#123c38',scale:1,bib:1128,
  unlock:()=>!!(profile.ach&&profile.ach.deer),unlockText:'사슴오름 부스터에 탑승하면 열려요'}};
const skinUnlocked=k=>!SKINS[k].unlock||SKINS[k].unlock();
// migration: dragon removed -> map old skin/achievement gracefully
if(profile.ach&&profile.ach.dragon){delete profile.ach.dragon;}
if(profile.skin==='dragon')profile.skin=(profile.ach&&profile.ach.deer)?'deerrider':'default';
// migration: removed/unknown/locked skin selection falls back to 기본
if(!SKINS[profile.skin]||!skinUnlocked(profile.skin)){profile.skin='default';saveProfile();}
const ACH={perfect50:'PERFECT/FLOW 보상 50회',nohit:'노피격 완주',allcourses:'전 코스 완주',weekly:'주간 챌린지 참가'};
let challenge=null,duel=null,ghostData=null,ghostName='',rec=[],recTimer=0,lastResult=null;
try{const q=new URLSearchParams(location.search);if(q.get('duel'))duel={course:q.get('course')||'20K',time:+q.get('duel'),name:q.get('name')||'상대'};}catch{}

// --- style (matches existing dark/lime identity) ---
const st=document.createElement('style');st.textContent=`
#uzBar{position:absolute;left:12px;bottom:12px;z-index:9;display:flex;gap:6px;flex-wrap:wrap;max-width:92vw}
#uzBar button,#uzPanel button,.uzBtn{background:#071924e6;color:#f6f8ec;border:1px solid #95c0bb55;border-radius:3px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer}
#uzBar button:hover,#uzPanel button:hover{border-color:#eaff57;color:#eaff57}
#uzBanner{position:absolute;top:52px;left:50%;transform:translateX(-50%);z-index:8;background:#081b27e8;border:1px solid #eaff5766;color:#f3ffce;padding:7px 14px;border-radius:3px;font-size:12px;font-weight:800;text-align:center;max-width:94vw}
#uzPanel{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:#06101bb8;padding:16px}
#uzPanel[hidden]{display:none}
#uzPanel .box{background:#091d28f5;border:1px solid #95c0bb44;border-radius:5px;max-width:560px;width:100%;max-height:88dvh;overflow:auto;padding:20px}
#uzPanel h2{margin:0 0 4px;color:#eaff57;font-size:20px}
#uzPanel .sub{color:#bcd6d0;font-size:12px;margin-bottom:12px}
#uzPanel table{width:100%;border-collapse:collapse;font-size:13px}
#uzPanel td,#uzPanel th{padding:6px 8px;border-bottom:1px solid #ffffff18;text-align:left}
#uzPanel .tabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
#uzPanel .tabs button.on{background:#eaff57;color:#102117}
#uzPanel input{background:#071421;color:#f6f8ec;border:1px solid #95c0bb55;border-radius:3px;padding:9px;font-size:14px;width:170px}
.uzRow{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;align-items:center}
.uzMedal{display:inline-block;margin:4px;padding:8px 10px;border:1px solid #eaff5755;border-radius:4px;font-size:12px;font-weight:800}
.uzMedal.off{opacity:.35}
#uzResult{margin-top:12px;border-top:1px solid #ffffff22;padding-top:10px;font-size:13px}
#uzResult .uzRow{justify-content:center}
#uzQr{width:132px;height:132px;background:#fff;padding:6px;border-radius:4px}
@media(max-height:520px){#uzBanner{top:44px;font-size:11px}}`;
document.head.appendChild(st);

// --- UI scaffolding ---
const banner=document.createElement('div');banner.id='uzBanner';banner.hidden=true;document.getElementById('app').appendChild(banner);
const bar=document.createElement('div');bar.id='uzBar';
bar.innerHTML='<button id="uzRankBtn">🏆 온라인 랭킹</button><button id="uzMeBtn">🎖 내 기록·메달</button><button id="uzSkinBtn">👕 스킨</button>';
document.getElementById('app').appendChild(bar);
const panel=document.createElement('div');panel.id='uzPanel';panel.hidden=true;
panel.innerHTML='<div class="box"><h2 id="uzTitle"></h2><div class="sub" id="uzSub"></div><div id="uzBody"></div><div class="uzRow"><button id="uzClose">닫기</button></div></div>';
document.getElementById('app').appendChild(panel);
$id('uzClose').onclick=()=>panel.hidden=true;
function showPanel(title,sub,html){$id('uzTitle').textContent=title;$id('uzSub').textContent=sub;$id('uzBody').innerHTML=html;panel.hidden=false;}
function syncBar(){bar.style.display=(state==='title'||state==='select')?'flex':'none';banner.hidden=!(banner.textContent&&(state==='title'||state==='select'));}
const _screen=screen;screen=function(s){_screen(s);syncBar();};

// --- API helpers ---
function apiUrl(p){const [path,qs]=p.split('?');return API+'?path='+encodeURIComponent(path)+(qs?'&'+qs:'');}
async function apiGet(p){const r=await fetch(apiUrl(p),{cache:'no-store'});if(!r.ok)throw new Error(r.status);return r.json();}
async function apiPost(p,obj){const r=await fetch(apiUrl(p),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||r.status);return j;}

// --- weekly challenge + duel banner ---
async function loadChallenge(){try{challenge=await apiGet('/challenge');
 banner.textContent='🔥 주간 챌린지: '+challenge.title+(challenge.leader?' · 현재 1위 '+challenge.leader.name+' '+fmt(challenge.leader.time):' · 첫 기록의 주인공이 되세요');
 }catch{banner.textContent='🔥 주간 챌린지 진행 중 (온라인 연결 시 랭킹 표시)';}
 if(duel)banner.textContent='⚔️ 1:1 대결: '+duel.name+'님의 '+duel.course+' 기록 '+fmt(duel.time)+'에 도전하세요!';
 syncBar();}
loadChallenge();

// --- ranking panel ---
let rankCourse='20K',rankPeriod='all';
async function renderRanking(){
 showPanel('🏆 온라인 랭킹','코스별 최단 기록 · 전체/주간/일간',
  '<div class="tabs">'+routes.map(r=>'<button data-c="'+r.id+'" class="'+(r.id===rankCourse?'on':'')+'">'+r.id+'</button>').join('')+'</div>'+
  '<div class="tabs">'+[['all','전체'],['weekly','주간'],['daily','일간']].map(p=>'<button data-p="'+p[0]+'" class="'+(p[0]===rankPeriod?'on':'')+'">'+p[1]+'</button>').join('')+'</div>'+
  '<div id="uzRankBody">불러오는 중…</div>');
 panel.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{rankCourse=b.dataset.c;renderRanking();});
 panel.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{rankPeriod=b.dataset.p;renderRanking();});
 try{const j=await apiGet('/rankings?course='+rankCourse+'&period='+rankPeriod);
  $id('uzRankBody').innerHTML=j.rows.length?'<table><tr><th>#</th><th>닉네임</th><th>기록</th><th>점수</th><th></th></tr>'+
   j.rows.map(r=>'<tr><td>'+r.rank+'</td><td>'+r.name+'</td><td>'+fmt(r.time)+'</td><td>'+r.score.toLocaleString()+'</td><td>'+(r.hasGhost?'👻':'')+'</td></tr>').join('')+'</table>'
   :'<p>아직 기록이 없어요. 첫 주인공이 되어보세요!</p>';
 }catch(e){$id('uzRankBody').innerHTML='<p>온라인 랭킹에 연결할 수 없어요. (NAS 외부 접속/한국 IP 확인)</p>';}
}
$id('uzRankBtn').onclick=renderRanking;

// --- my records / medals / achievements ---
$id('uzMeBtn').onclick=()=>{
 const medals=routes.map(r=>'<span class="uzMedal'+(profile.medals[r.id]?'':' off')+'">🏅 '+r.id+' 피니셔</span>').join('');
 const ach=Object.entries(ACH).map(([k,v])=>'<span class="uzMedal'+(profile.ach[k]?'':' off')+'">'+(profile.ach[k]?'✅':'🔒')+' '+v+'</span>').join('');
 const hist=profile.history.slice(-10).reverse().map(h=>'<tr><td>'+h.course+'</td><td>'+fmt(h.time)+'</td><td>'+h.score.toLocaleString()+'</td><td>'+new Date(h.at).toLocaleDateString('ko-KR')+'</td></tr>').join('');
 showPanel('🎖 내 기록 · 메달','닉네임: '+(profile.name||'미등록')+' · 주간 배지 '+profile.weeklyBadges.length+'개',
  '<h3>메달 컬렉션</h3>'+medals+'<h3>업적</h3>'+ach+
  '<h3>최근 기록 (PB는 코스 선택 화면 표시)</h3>'+(hist?'<table><tr><th>코스</th><th>기록</th><th>점수</th><th>날짜</th></tr>'+hist+'</table>':'<p>아직 완주 기록이 없어요.</p>'));
};

// --- skins ---
$id('uzSkinBtn').onclick=()=>{
 showPanel('👕 스킨','복장 조합 · 게임 중 주인공에게 적용돼요',
  '<div class="tabs">'+Object.entries(SKINS).map(([k,v])=>{const un=skinUnlocked(k);
   return '<button data-s="'+k+'" '+(un?'':'disabled style="opacity:.45"')+' class="'+(profile.skin===k?'on':'')+'">'+(un?'':'🔒 ')+v.label+'</button>';}).join('')+'</div>'+
  Object.entries(SKINS).map(([k,v])=>'<p class="sub" style="margin:2px 0"><b>'+v.label+'</b> — '+v.desc+(skinUnlocked(k)?'':' · 🔒 '+v.unlockText)+'</p>').join(''));
 panel.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{if(!skinUnlocked(b.dataset.s))return;profile.skin=b.dataset.s;saveProfile();$id('uzSkinBtn').click();});
};
const _runner=runner;
runner=function(x,y,t,mode,boost,night,kit){
 const skin=kit?null:(SKINS[profile.skin]||SKINS.default);
 const slide=mode==='slide';
 const hx=x+(slide?17:14),hy=y+(slide?-61:mode==='idle'?-122:-118);
 const r=_runner(x,y,t,mode,boost,night,kit||skin);
 if(skin&&skin.acc==='scarf'){ // red muffler trailing behind neck
  const wave=Math.sin(t*2.6)*4;
  ctx.save();
  path([[hx-8,hy+13],[hx-30,hy+16+wave],[hx-42,hy+22+wave],[hx-28,hy+24+wave],[hx-8,hy+20]],'#b33a3a','#7c2424',1.4);
  rr(hx-11,hy+10,20,8,3,'#c94545','#7c2424');
  ctx.restore();}
 if(skin&&skin.acc==='headlamp'){ // headlamp always on, soft beam ahead
  ctx.save();
  ctx.globalCompositeOperation='screen';
  const gr=ctx.createLinearGradient(hx+15,hy-13,hx+150,hy+4);
  gr.addColorStop(0,'rgba(255,246,190,.34)');gr.addColorStop(1,'rgba(255,246,190,0)');
  path([[hx+15,hy-13],[hx+150,hy-30],[hx+150,hy+38]],gr);
  ctx.restore();
  rr(hx+3,hy-17,11,8,2,'#f7e9a0','#172b32');ellipse(hx+12,hy-13,3.2,3.2,'#ffffde');}
 return r;
};

// --- ghost: record + draw ---
const _startRace=startRace;
startRace=function(r){_startRace(r);rec=[];recTimer=0;ghostData=null;ghostName='';
 const local=store.get('ghost-'+r.id,null);
 apiGet('/ghost?course='+r.id).then(j=>{if(j.ghost){ghostData=j.ghost;ghostName=j.name+' (1위 고스트)';}
   else if(local){ghostData=local.ghost;ghostName='내 PB 고스트';}}).catch(()=>{if(local){ghostData=local.ghost;ghostName='내 PB 고스트';}});
 if(ghostData||local)setTimeout(()=>toast('👻 고스트 레이스',ghostName||'고스트와 함께 달립니다'),600);
};
const _update=update;
update=function(dt){_update(dt);
 if(state==='playing'&&run){recTimer+=dt;if(recTimer>=0.1){recTimer=0;rec.push([+run.t.toFixed(2),Math.round(run.world),Math.round(run.y)]);}
 }};
const _reward=reward;
reward=function(n,label,x,y){_reward(n,label,x,y);profile.perfects=(profile.perfects||0)+1;
 if(profile.perfects>=50&&!profile.ach.perfect50){profile.ach.perfect50=true;toast('🏆 업적 달성','PERFECT/FLOW 보상 50회');}saveProfile();};
const _draw=draw;
draw=function(t){_draw(t);
 if(!run||!['playing','countdown','paused'].includes(state))return;
 ctx.setTransform(dpr*scale,0,0,dpr*scale,0,0);terrainWorld=run.world;
 if(ghostData&&state==='playing'){
  let g=null;for(const p of ghostData){if(p[0]<=run.t)g=p;else break;}
  if(g){const gx=px+(g[1]-run.world);
   if(gx>-80&&gx<W+80){ctx.save();ctx.globalAlpha=0.45;
    _runner(gx,trailY(gx)-g[2],run.step,'run',false,0,{shirt:'#9fd8ff',cap:'#dff4ff',scale:1,bib:0});
    ctx.globalAlpha=0.9;rr(gx-26,trailY(gx)-g[2]-138,52,15,3,'#0a2a3de0','#9fd8ff');
    text('GHOST',gx,trailY(gx)-g[2]-130,'#cfefff',9,'center',950);ctx.restore();}}}
};

// --- finish: medals/achievements/history/submit/card/duel/QR ---
function unlockAch(k){if(!profile.ach[k]){profile.ach[k]=true;}}
const _finish=finish;
finish=function(ok){_finish(ok);if(!run)return;
 lastResult={course:route.id,time:run.t,score:Math.floor(run.score),ok,hits:run.hits};
 if(!ok)return;
 profile.medals[route.id]=true;
 if(run.hits===0)unlockAch('nohit');
 if(routes.every(r=>profile.medals[r.id]))unlockAch('allcourses');
 let weeklyMsg='';
 if(challenge&&challenge.course===route.id){unlockAch('weekly');
  const wk=new Date().toISOString().slice(0,10); // badge per participation week marker
  if(!profile.weeklyBadges.includes(challenge.title)){profile.weeklyBadges.push(challenge.title);weeklyMsg=' · 🔥 주간 챌린지 배지 획득!';}}
 profile.history.push({course:route.id,time:+run.t.toFixed(2),score:lastResult.score,at:Date.now()});
 profile.history=profile.history.slice(-100);
 const prevGhost=store.get('ghost-'+route.id,null);
 if(!prevGhost||run.t<prevGhost.time)store.set('ghost-'+route.id,{time:run.t,ghost:rec});
 saveProfile();
 let duelMsg='';
 if(duel&&duel.course===route.id)duelMsg='<p>⚔️ 대결 결과: '+(run.t<duel.time?'승리! 🎉 '+duel.name+'님보다 '+fmt(duel.time-run.t)+' 빨랐어요':'아쉬워요, '+fmt(run.t-duel.time)+' 차이로 패배')+'</p>';
 const box=document.createElement('div');box.id='uzResult';
 box.innerHTML=duelMsg+'<p>🏅 '+route.id+' 메달 획득'+weeklyMsg+'</p>'+
  '<div class="uzRow"><input id="uzName" maxlength="16" placeholder="닉네임" value="'+(profile.name||'')+'">'+
  '<button class="uzBtn" id="uzSubmit">🏆 온라인 랭킹 등록</button></div>'+
  '<div class="uzRow"><button class="uzBtn" id="uzCard">🖼 완주 카드 저장/공유</button>'+
  '<button class="uzBtn" id="uzDuel">⚔️ 1:1 대결 링크</button>'+
  '<button class="uzBtn" id="uzQrBtn">📱 QR 초대</button></div><div id="uzMsg"></div>';
 document.querySelector('#result .glass').appendChild(box);
 $id('uzSubmit').onclick=async()=>{
  const name=$id('uzName').value.trim();if(!name){$id('uzMsg').textContent='닉네임을 입력해 주세요.';return;}
  profile.name=name;saveProfile();$id('uzSubmit').disabled=true;
  try{const j=await apiPost('/scores',{name,course:route.id,time:run.t,score:lastResult.score,ghost:rec});
   $id('uzMsg').textContent='등록 완료! '+route.id+' 전체 '+j.rank+'위예요 🎉';
  }catch(e){$id('uzMsg').textContent='등록 실패: '+e.message+' (온라인 연결 확인)';$id('uzSubmit').disabled=false;}};
 $id('uzDuel').onclick=async()=>{
  const url=location.origin+location.pathname+'?duel='+run.t.toFixed(2)+'&course='+route.id+'&name='+encodeURIComponent(profile.name||'ZIRO');
  try{await navigator.clipboard.writeText(url);$id('uzMsg').textContent='대결 링크 복사 완료! 친구에게 보내세요.';}
  catch{$id('uzMsg').textContent=url;}};
 $id('uzQrBtn').onclick=()=>{
  const url=location.origin+location.pathname;
  $id('uzMsg').innerHTML='<img id="uzQr" alt="QR 초대" src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&data='+encodeURIComponent(url)+'"><p>'+url+'</p>';};
 $id('uzCard').onclick=makeCard;
};
function makeCard(){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');
 const grad=g.createLinearGradient(0,0,0,1350);grad.addColorStop(0,'#071421');grad.addColorStop(0.6,'#0d2b33');grad.addColorStop(1,'#173d2a');
 g.fillStyle=grad;g.fillRect(0,0,1080,1350);
 g.strokeStyle='#eaff57';g.lineWidth=6;g.strokeRect(36,36,1008,1278);
 g.fillStyle='#eaff57';g.font='900 92px system-ui';g.textAlign='center';g.fillText('ULTRA ZIRO',540,190);
 g.fillStyle='#f6f8ec';g.font='700 44px system-ui';g.fillText(lastResult.course+' FINISHER 🏅',540,280);
 // mountain silhouette
 g.fillStyle='#1d4a3a';g.beginPath();g.moveTo(0,900);g.lineTo(260,560);g.lineTo(430,760);g.lineTo(620,500);g.lineTo(830,740);g.lineTo(1080,580);g.lineTo(1080,1350);g.lineTo(0,1350);g.closePath();g.fill();
 g.fillStyle='#f6f8ec';g.font='900 150px system-ui';g.fillText(fmt(lastResult.time),540,1080);
 g.font='700 52px system-ui';g.fillText(lastResult.score.toLocaleString()+' pts · '+(profile.name||'ZIRO')+' #1128',540,1170);
 g.fillStyle='#bcd6d0';g.font='600 36px system-ui';g.fillText(new Date().toLocaleDateString('ko-KR')+' · JEJU TRAIL',540,1250);
 c.toBlob(async blob=>{
  const file=new File([blob],'ultra-ziro-'+lastResult.course+'.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'ULTRA ZIRO 완주!'});return;}catch{}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();
 },'image/png');
}
// --- detail polish: recognizable birds, natural enter/exit, item glow ---
function drawBird(x,y,s,flap,kind,tilt){
 const crow=kind==='crow';
 const body=crow?'#232d38':'#f2f4ee', belly=crow?'#4a5a68':'#ffffff',
       wing=crow?'#141c26':'#b9c8cc', wingTip=crow?'#0d131c':'#7e969e',
       beak=crow?'#10161d':'#f59a3c', outline=crow?'#0a0f16':'#5d767e';
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt||0);ctx.scale(s,s);
 const w=Math.sin(flap);              // -1 wings up .. 1 wings down
 const wy=-14*w;                      // wingtip height
 // far wing (behind body, darker, offset phase)
 ctx.globalAlpha=.75;
 path([[-2,-2],[-16,-8+wy*.8],[-27,-4+wy],[-14,3],[0,3]],wingTip,outline,1);
 ctx.globalAlpha=1;
 // tail fan
 path([[-13,0],[-26,-5],[-28,1],[-25,6],[-13,4]],wing,outline,1);
 line([[-14,1],[-26,0]],outline,1);
 // body
 ctx.save();ctx.rotate(-.06);
 ctx.beginPath();ctx.ellipse(0,0,16,7.5,0,0,Math.PI*2);ctx.fillStyle=body;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.2;ctx.stroke();
 ctx.beginPath();ctx.ellipse(3,3,11,4.4,0,0,Math.PI*2);ctx.fillStyle=belly;ctx.fill();
 ctx.restore();
 // near wing with feather separations
 path([[1,-3],[-6,-16+wy],[-20,-13+wy*1.15],[-24,-6+wy],[-12,2],[2,3]],wing,outline,1.2);
 line([[0,-2],[-18,-9+wy]],outline,1);
 line([[-3,0],[-20,-4+wy]],outline,.8);
 // head + beak + eye
 ctx.beginPath();ctx.arc(14,-5,6.4,0,Math.PI*2);ctx.fillStyle=body;ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=1.2;ctx.stroke();
 path([[19,-7],[29,-4.6],[19,-2.4]],beak,outline,.8);
 ellipse(15.5,-6.5,1.5,1.5,crow?'#e8f2f2':'#14242c');
 if(crow)ellipse(15.9,-6.9,.55,.55,'#ffffff');
 ctx.restore();
}
skyLife=function(t,L){
 let rt=run&&['playing','paused','countdown','result'].includes(state)?run.t:t;
 let skyH=ground;ctx.save();
 // Bird flock: flies in from off-screen left, arcs gently, exits off-screen right. No fade/pop.
 if(L.night<.78){
  const period=26, fly=13, ph=((rt+4)%period);
  if(ph<fly){
   const u=ph/fly;                                   // 0..1 across whole flight
   const ease=u;                                     // constant cruise; bob gives life
   const x=-300+(W+600)*ease;
   const arc=Math.sin(u*Math.PI);                    // rise then settle
   const baseY=skyH*(portrait?.34:.16)-arc*skyH*.055;
   const kind=(Math.floor((rt+4)/period)%2===0)?'crow':'gull';
   const n=5;
   for(let j=0;j<n;j++){
    const side=j===0?0:(j%2?1:-1)*Math.ceil(j/2);
    const bx=x-Math.abs(side)*44-Math.abs(side)*6;
    const by=baseY+Math.abs(side)*17+Math.sin(rt*2.1+j*1.7)*3.5;
    const s=(j===0?1.25:1.05-Math.abs(side)*.07);
    const tilt=Math.cos(u*Math.PI)*-.10+Math.sin(rt*2.1+j)*0.03;
    ctx.globalAlpha=1-L.night*.55;
    drawBird(bx,by,s,rt*9+j*1.35,kind,tilt);
   }
   ctx.globalAlpha=1;
  }
 }
 // Plane: full off-screen to off-screen crossing (kept, slight banking bob)
 let plane=(rt+19)%38;
 if(L.night<.72&&plane<13){
  let x=W+150-(W+300)*plane/13,y=skyH*(portrait?.30:.09)+Math.sin(rt*.35)*5;
  ctx.globalAlpha=.5;line([[x+12,y+1],[x+88,y+1]],'#f8faf4',1);line([[x+12,y+4],[x+88,y+4]],'#f8faf4',1);ctx.globalAlpha=1;
  path([[x-20,y],[x-12,y-3.5],[x+14,y-3.5],[x+23,y-8],[x+25,y-6.5],[x+20,y],[x+14,y+3.5],[x-13,y+3.5]],'#f1f3e8','#879ca5',.7);
  path([[x-5,y],[x+7,y-14],[x+14,y-14],[x+5,y],[x+13,y+11],[x+6,y+11]],'#d8e4e3','#879ca5',.6);
  for(let i=0;i<5;i++)ellipse(x-12+i*6,y-1,1.5,1.1,'#345365');
  path([[x+18,y-6],[x+27,y-13],[x+29,y-12],[x+23,y-4]],'#c7d8d8','#879ca5',.6);
 }
 // Shooting star (night): natural streak fade is physical, kept
 let m=(rt+3)%13;
 if(L.night>.23&&m<1.15){let u=m/1.15,x=W*.81-u*W*.46,y=skyH*(portrait?.30:.045)+u*skyH*.25,gr=ctx.createLinearGradient(x,y,x+65,y-32);
  gr.addColorStop(0,'#fffbdc');gr.addColorStop(1,'#b7eaff00');
  ctx.globalAlpha=Math.sin(Math.PI*u)*Math.min(1,L.night*2.4);
  line([[x,y],[x+65,y-32]],gr,2.7);ellipse(x,y,2.7,2.7,'#fffde0');}
 ctx.restore();
};
// Item glow: pulsing halo + sparkle so pickups read clearly
const _item=item;
item=function(it,t){
 const x=it.x,y=ground-it.y+Math.sin(t*5+it.phase)*4;
 const c=it.type==='water'?'#88ecf7':it.type==='gel'?'#ffdc79':'#c7ffb1';
 const pulse=1+Math.sin(t*4+it.phase)*.14;
 ctx.save();
 let gr=ctx.createRadialGradient(x,y,2,x,y,30*pulse);
 gr.addColorStop(0,c+'55');gr.addColorStop(1,c+'00');
 ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,30*pulse,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=c+'aa';ctx.lineWidth=1.4;
 ctx.beginPath();ctx.arc(x,y,19*pulse,0,Math.PI*2);ctx.stroke();
 _item(it,t);
 const sa=t*2.4+it.phase;
 ellipse(x+Math.cos(sa)*17,y+Math.sin(sa)*15,1.8,1.8,'#ffffff');
 ellipse(x-Math.cos(sa)*15,y-Math.sin(sa)*13,1.3,1.3,c);
 ctx.restore();
};
// HUD readability
const st2=document.createElement('style');
st2.textContent='#hud{text-shadow:0 1px 3px #04141acc,0 0 10px #04141a66}#combo{text-shadow:0 1px 4px #04141ad9}';
document.head.appendChild(st2);

// --- terrain variety: stair uphills alternate with smooth dirt/rock slope uphills ---
// Deterministic alternating blocks: even blocks may become stairs (steep grade only),
// odd blocks are always smooth slope, so an uphill never shows stairs the whole way.
const _stepStrength=stepStrength;
stepStrength=function(w){
 if(w<2700)return 0;
 const block=Math.floor(w/1450);
 const shift=routes.indexOf(route);            // vary the pattern per course
 if((block+shift)%2===1)return 0;              // smooth-slope block: no stairs at all
 // stair block: guaranteed treads on steep grade (no extra chance roll),
 // with the same smooth entry/exit edges as the original to avoid teleports
 const u=w-block*1450;
 const edge=clamp(Math.min(u-100,1250-u)/100,0,1);
 return edge*clamp((gradeAt(w)-.19)/.15,0,1);
};
// Smooth-slope surface detail (warm dirt streaks + embedded stones + grass tufts),
// drawn over the trail so stair-free uphills read as dirt/rock slope, not bare ground.
function smoothSlopeDetail(world,L){
 const n=L.night;
 for(let j=Math.floor((world-px)/26)-2;j<Math.floor((world-px+W)/26)+2;j++){
  const w=j*26,x=px+w-world;
  if(w<2700)continue;
  const g=gradeAt(w+13);
  if(g<.15||stepStrength(w+13)>.4)continue;    // only smooth uphill segments
  const y=trailY(x),y2=trailY(x+26),v=hash(j+331);
  // warm dirt band following the slope surface
  path([[x,y+1],[x+26,y2+1],[x+26,y2+13],[x,y+13]],
       color([146,116,78],[70,62,52],n));
  line([[x,y+1],[x+26,y2+1]],color([196,164,110],[105,96,78],n),2);
  // dirt streaks running down-slope
  line([[x+4+v*8,y+4],[x+1+v*8,y+11]],color([110,86,58],[52,48,42],n),1.6);
  if(v>.45)line([[x+15+v*6,y2+4],[x+12+v*6,y2+11]],color([110,86,58],[52,48,42],n),1.4);
  // embedded flat stones (flush with surface, clearly not obstacles)
  if(v>.3){const sx=x+6+v*14,sy=trailY(sx);
   ellipse(sx,sy+5,5+v*4,2.2,color([128,124,112],[62,66,66],n));
   line([[sx-4,sy+4],[sx+3,sy+3.4]],color([172,166,148],[92,98,94],n),1.2);}
  // grass tufts gripping the slope
  if(v>.55){const gx=x+3+v*18,gy=trailY(gx),c=color([104,142,72],[40,74,62],n);
   line([[gx,gy],[gx-4,gy-8]],c,1.5);line([[gx,gy],[gx+1,gy-10]],c,1.5);line([[gx,gy],[gx+5,gy-7]],c,1.5);}
 }
}
const _background=background;
background=function(world,t,kind,L){
 _background(world,t,kind,L);
 smoothSlopeDetail(world,L);
};

// --- deer (노루/roebuck): detailed anatomy + rotary gallop animation ---
// Local coords: facing LEFT, feet y=0, body centre x=28, back y=-47, antler top y=-76.
// opt: {scale, flip(1=left,-1=right), cx, gy, phase, saddle, glow}
function drawDeerCode(o,opt){
 opt=opt||{};
 const t=run?run.t:0, sc=opt.scale||1, flip=opt.flip||1;
 const cx=opt.cx!==undefined?opt.cx:(o?o.x+28:0);
 const gy=opt.gy!==undefined?opt.gy:ground;
 const ph=t*11.6+(opt.phase||0), s=Math.sin(ph);
 const bob=-Math.pow(Math.abs(Math.sin(ph)),1.35)*4.2-0.6; // suspension phase
 const pitch=Math.sin(ph+.55)*.062; // spine flex
 const stretch=1+Math.sin(ph+.2)*.035;
 const coat='#ad7440',coatD='#7e5227',coatL='#d2a468',belly='#eed9b4',
       cream='#f7eed6',dark='#3f2a18',outline='#50371e',antler='#7d5c33';
 ctx.save();ctx.translate(cx,gy+bob*sc);ctx.scale(flip*sc,sc);ctx.translate(-28,0);
 ellipse(28,1.5-bob,30-Math.abs(bob)*1.7,5,'#12242c55');
 if(opt.glow!==false){
  const pulse=1+Math.sin(t*5)*.12;
  ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#eaff57';ctx.lineWidth=1.8;
  ctx.beginPath();ctx.ellipse(28,1,33*pulse,6.5*pulse,0,0,Math.PI*2);ctx.stroke();
  ctx.globalAlpha=.26;ctx.beginPath();ctx.ellipse(28,1,41*pulse,9*pulse,0,0,Math.PI*2);ctx.stroke();
  ctx.restore();
  for(let i=0;i<3;i++){const a=t*2.6+i*2.1;ellipse(28+Math.cos(a)*27,-36+Math.sin(a)*18,1.7,1.7,'#fff6b0');}
 }
 ctx.save();ctx.translate(28,-36);ctx.rotate(pitch);ctx.scale(stretch,2-stretch>1?1/Math.sqrt(stretch):1);ctx.translate(-28,36);
 // tapered leg: muscular upper, slim cannon, fetlock, split hoof
 const leg=(hx,hy,kx,ky,fx,fy,col,w)=>{
   path([[hx-w*.62,hy],[hx+w*.62,hy],[kx+w*.34,ky],[kx-w*.34,ky]],col,outline,.7);
   line([[kx,ky],[fx,fy]],col,w*.62);
   ellipse(kx,ky,w*.4,w*.4,col);
   ellipse(fx,fy-1.6,w*.3,w*.3,col);                       // fetlock
   path([[fx-3.6,fy+1],[fx+1.8,fy+1],[fx+.6,fy-2.2],[fx-2.4,fy-2.2]],dark); // hoof
 };
 // far legs (darker, offset phase) — rotary gallop
 leg(21,-30,15+8*Math.cos(ph+.5),-15,11+13*Math.cos(ph+.5),-1+Math.max(0,-Math.sin(ph+.5))*5,coatD,5);
 leg(45,-31,52-7*Math.cos(ph+2.9),-16,49-12*Math.cos(ph+2.9),-1+Math.max(0,Math.sin(ph+2.9))*5,coatD,5.6);
 // tail wagging, cream underside
 const wag=Math.sin(ph+1.2)*3.2;
 path([[51,-44],[59,-46+wag],[60,-38+wag],[52,-35]],cream,outline,1);
 path([[52,-43],[58,-44+wag],[57,-39.5+wag],[52,-37.5]],coatD);
 // torso: deep chest, tucked belly, rounded croup, gradient coat
 const bg=ctx.createLinearGradient(0,-49,0,-24);
 bg.addColorStop(0,coatL);bg.addColorStop(.42,coat);bg.addColorStop(1,coatD);
 path([[14,-39],[19,-46],[31,-48.2],[44,-47.6],[52,-43],[54,-35.5],[48,-28],[34,-25.8],[21,-27.4],[14.5,-32]],bg,outline,1.5);
 // shoulder & haunch muscle masses with crease lines
 path([[16,-43],[23,-44],[24,-33],[19,-28.6],[15,-33]],'#9c6836');
 path([[40,-45],[49,-42],[50,-32],[44,-27.8],[39,-34]],'#9c6836');
 line([[22,-42],[21,-31]],'#7c5026',1.5);line([[43,-43],[45,-31]],'#7c5026',1.5);
 path([[18,-30.4],[31,-27.6],[46,-29.4],[43,-25.8],[28,-25],[19,-27.2]],belly);
 ellipse(51,-37.6,4.1,5.6,cream);                          // white rump patch
 for(const [sx,sy] of [[27,-42],[34,-44],[41,-42],[30,-37],[38,-36],[45,-39],[24,-38],[36,-40]])
   ellipse(sx,sy,1.8,1.2,'#f0e0bc');                        // flank spots
 // fine fur strokes following body flow
 ctx.save();ctx.globalAlpha=.35;
 for(let i=0;i<14;i++){const fx=19+i*2.3,fy=-43+((i*7)%9);line([[fx,fy],[fx+3.2,fy+1.1]],i%2?'#8a5a30':'#e0b878',.8);}
 ctx.restore();
 line([[17,-44.4],[27,-47.4],[43,-47]],'#e6be84',2.4);     // back highlight
 // near legs
 leg(18,-30,12+9*s,-14,8+14*s,-.5+Math.max(0,s)*6,coat,5.8);
 leg(47,-31,54-8*Math.sin(ph+2.4),-15,51-13*Math.sin(ph+2.4),-.5+Math.max(0,-Math.sin(ph+2.4))*6,coat,6.4);
 // saddle: patterned blanket, padded seat, girth + stirrup strap, bell
 if(opt.saddle!==false){
  const fr=Math.sin(ph*1.3)*1.6;
  path([[20,-48.4],[43,-48.4],[45,-32.6],[19,-32.6]],'#b33a3a',outline,1.3);
  path([[20,-44.6],[44,-44.6],[44.6,-39.4],[19.4,-39.4]],'#2e8f86');
  path([[20,-37.6],[44.5,-37.6],[45,-32.6],[19,-32.6]],'#e8b64c');
 for(let i=0;i<5;i++){const dx=24+i*4.4;path([[dx,-42],[dx+1.8,-40.2],[dx,-38.4],[dx-1.8,-40.2]],'#f7eed6');}
  for(let i=0;i<6;i++)line([[22+i*4.2,-32.6],[21.4+i*4.2,-29+fr*(i%2?1:-1)]],'#e8b64c',1.6);
  line([[32,-48.4],[32,-25.4]],'#5d3f24',3.2);
  ellipse(32,-24.4,2.5,2.5,'#f2c94c');ellipse(32,-23.6,1,1,'#8a6a1c');
  path([[24,-51.6],[40,-51.6],[41.5,-47.6],[23,-47.6]],'#6e3b22',outline,1.2); // leather seat
  line([[26,-50.6],[38,-50.6]],'#96603a',1.6);
  line([[31,-47],[31,-36]],'#5d3f24',2.2);                  // stirrup strap
  path([[27.5,-36],[34.5,-36],[34,-32.6],[28,-32.6]],null,'#3a3a3a',1.6);
 }
 // neck: thick at base tapering to head, throatlatch + mane ridge
 const hb=Math.sin(ph+1.15)*1.8;
 path([[13,-45],[7.5,-54.5+hb],[12,-59+hb],[19,-52],[22,-44],[20,-36.5],[15,-35.5]],coat,outline,1.4);
 path([[11,-46],[8.6,-53.5+hb],[12,-55+hb],[15.6,-45]],belly);
 path([[15,-38],[19,-43],[20,-37.5],[16.5,-35.8]],'#9c6836'); // chest/shoulder blend
 for(let i=0;i<5;i++)line([[19.6-i*1.5,-46.5-i*2.4+hb*.7],[22.6-i*1.5,-45-i*2.4+hb*.7]],coatD,1.6);
 // far ear + far antler (behind head)
 const flick=Math.max(0,Math.sin(t*3.1))>.92?-.5:Math.sin(t*6)*.06;
 ctx.save();ctx.translate(15.5,-58+hb);ctx.rotate(flick);
 path([[0,0],[6.5,-5],[5,2.6]],coatD,outline,.9);
 path([[1.4,-1],[5,-3.6],[4.2,1]],'#d9b98c');ctx.restore();
 line([[14.5,-60+hb],[18,-69.5+hb],[21.5,-72+hb]],antler,2.2);
 line([[16.6,-66.5+hb],[21.5,-67.5+hb]],antler,1.7);
 line([[18.8,-70+hb],[22.5,-68.5+hb]],antler,1.5);
 // head: wedge skull, long face, muzzle, nostril, jaw, cheek
 path([[17,-62+hb],[10,-61.5+hb],[3.5,-56.5+hb],[1.2,-52.6+hb],[3.2,-49.6+hb],[9,-48.6+hb],[14.5,-50.4+hb],[17.8,-55+hb],[18.6,-59+hb]],coatL,outline,1.4);
 path([[10,-61],[5,-57.5+hb],[4,-53+hb],[8,-50.6+hb],[13,-52+hb]],'#c08d52'); // face shading
 ellipse(2.9,-53.4+hb,2.1,1.8,'#2b1c12');
 ellipse(2.4,-53.9+hb,.85,.65,'#6b4a34');
 line([[2.2,-51+hb],[7,-50.2+hb]],dark,1.2);
 path([[7,-50+hb],[13,-50.4+hb],[11,-47.8+hb],[7.5,-48.2+hb]],belly); // jaw
 const blink=Math.sin(t*.85)>.965?.25:1;
 ellipse(10.6,-57.2+hb,1.55,1.8*blink,'#1c120a');
 if(blink>.5){ellipse(11.2,-57.9+hb,.6,.6,'#ffffff');line([[8.6,-58.6+hb],[12.6,-58.9+hb]],dark,1.4);}
 line([[6.2,-55.2+hb],[9,-54.4+hb]],'#8a5a30',1);
 if(Math.sin(ph+.4)>.72){ctx.save();ctx.globalAlpha=.28;ellipse(-1.5,-52+hb,3.2,1.7,'#ffffff');ctx.restore();}
 // near ear: tall, pale inner, flick
 ctx.save();ctx.translate(14.5,-59.5+hb);ctx.rotate(-flick*.8+Math.sin(ph)*.05);
 path([[-1.2,-.5],[3,-9],[6,.5],[1,3]],coat,outline,1.1);
 path([[.6,-1.6],[3.2,-6.8],[4.8,-.6]],'#f0d3ac');
 line([[1.8,-2],[3.4,-6]],'#c49a68',1);ctx.restore();
 // near antler: roebuck three-point, brow tine, pearling
 line([[12.5,-61.5+hb],[11.5,-71+hb],[13.5,-76+hb]],antler,2.7);
 line([[11.8,-68+hb],[6.8,-71.5+hb]],antler,2);
 line([[12.6,-73+hb],[17.5,-75+hb]],antler,2);
 line([[12.2,-64.5+hb],[13,-73.5+hb]],'#a9854f',1.1);
 for(const [ax,ay] of [[12,-66],[11.9,-69],[12.4,-72]])ellipse(ax,ay+hb,.8,.8,'#96713f');
 ctx.restore(); // pitch
 ctx.restore();
}
// Code-drawn deer only (no illustration sprite): same art style obstacle + riding.
function drawDeer(o,opt){
 opt=opt||{};
 drawDeerCode(o,opt);
 const t=run?run.t:performance.now()/1000, sc=opt.scale||1, flip=opt.flip||1;
 const cx=opt.cx!==undefined?opt.cx:(o?o.x+39:0);
 const gy=opt.gy!==undefined?opt.gy:ground;
 if(Math.random()<.35)burst(cx+(flip>0?1:-1)*34*sc,gy-3,'#e8d9a8',1); // hoof dust behind
}
const _obstacle=obstacle;
obstacle=function(o){ if(o.type==='deer'){drawDeer(o,{cx:o.x+39,scale:1.38});return;} _obstacle(o); };

// --- 사슴오름 부스터 (rideable deer) + easier sliding ---
ACH.deer='사슴오름 부스터 탑승';
if(profile.deerRides===undefined)profile.deerRides=0;
let ride=null,exitDeer=null,deerCount=0,nextDeerAt=20; // deer is a rare treat, not a regular obstacle
let slidePhys=false,slideMinUntil=0,slideBufferUntil=0,lastSlideT=-9;
const _startRace2=startRace;
startRace=function(r){_startRace2(r);ride=null;exitDeer=null;slidePhys=false;slideMinUntil=0;slideBufferUntil=0;lastSlideT=-9;deerCount=0;nextDeerAt=16+Math.random()*10;};
const _finish2=finish;
finish=function(ok){if(ride){exitDeer={cx:px-10,t:0};ride=null;} _finish2(ok);};
const _spawnObstacle=spawnObstacle;
spawnObstacle=function(){const before=run&&run.ob?run.ob.length:0;_spawnObstacle();
 // Base spawn may return without pushing (gap guard). Never reprocess an existing
 // on-screen obstacle: doing so converted a visible deer into a log mid-screen.
 if(!run||!run.ob||run.ob.length<=before)return;const o=run.ob[run.ob.length-1];if(!o||o._uzSpawnProcessed)return;o._uzSpawnProcessed=true;
 if(o.type==='branch'){o.x+=12;o.w=56;}                    // narrower branch hitbox
 if(o.type==='deer'){
  // occasional only: first after ~16-26s, then every ~50-70s, max 4 per run, never while riding
  if(ride||run.t<nextDeerAt||deerCount>=4){o.type='log';o.w=74;o.h=30;}
  else{deerCount++;nextDeerAt=run.t+50+Math.random()*20;o.w=78;o.h=80;} // bigger deer
 }};
function dismount(hop){
 if(!ride)return;exitDeer={cx:px-10,t:0};ride=null;
 run.vy=hop?500:445;run.y=Math.max(run.y,62);run.jumps=1;
 run.boost=0;run.inv=Math.max(run.inv,1.1);run.slide=false;
 run.float={label:'🦌 착지!',t:1,x:px,y:trailY(px)-165};
 beep(520,.14,'triangle',.05,240);burst(px,trailY(px)-60,'#ffe9a8',10);
}
function mountDeer(o){
 run.ob=run.ob.filter(x=>x!==o);
 ride={t:5,total:5,timer:0,turn:0};
 run.boost=Math.max(run.boost,5.15);run.inv=Math.max(run.inv,.4);
 run.slide=false;run.jumps=0;run.vy=0;
 profile.deerRides=(profile.deerRides||0)+1;profile.ach.deer=true;saveProfile();
 toast('🦌 사슴오름 부스터!','5초간 질주 · 장애물 무효 · 점수 배율 UP');
 chime();burst(px,trailY(px)-70,'#eaff57',16);
}
const _jump=jump;
jump=function(){if(ride&&state==='playing'){dismount(true);return;} _jump();};
const _slide=slide;
slide=function(){if(ride)return;slidePhys=true;
 if(run&&state==='playing'){slideBufferUntil=run.t+.5;slideMinUntil=Math.max(slideMinUntil,run.t+.6);}
 _slide();};
const _releaseSlide=releaseSlide;
releaseSlide=function(){slidePhys=false;
 if(state==='playing'&&run&&run.t<slideMinUntil)return;   // minimum slide duration (tap-friendly)
 _releaseSlide();};
const _update2=update;
update=function(dt){
 // ---- pre-update: mount / bump / branch grace (before base collision) ----
 if(state==='playing'&&run){
  const r=run,sp=r.speed||route.speed;
  if(ride){r.boost=Math.max(r.boost,ride.t+.15);r.inv=Math.max(r.inv,.2);r.slide=false;}
  for(const o of [...r.ob]){
   const ox=o.x-sp*dt;                                     // predicted position
   if(o.type==='deer'&&!o.hit&&!ride){
    const dcx=ox+39, py=r.y+r.vy*dt;
    const mountable=Math.abs(dcx-px)<58&&py>34&&py<118&&r.vy<385;
    if(mountable||(r.boost>.3&&Math.abs(dcx-px)<48&&py<112)){mountDeer(o);continue;}
    if(Math.abs(dcx-px)<70&&py<=36&&(py<=18||r.vy<=60)){                        // missed landing: light bump only
     o.hit=true;o.bumped=true;r.inv=Math.max(r.inv,.6);
     r.float={label:'아쉽! 등에 타보세요 🦌',t:1,x:px,y:trailY(px)-120};
     beep(300,.12,'triangle',.035,-80);burst(px,trailY(px)-34,'#d9c9a8',6);}
   }
   if(o.type==='branch'&&!o.hit){
    const overlapX=ox+o.w>px-34&&ox<px+34;
    const sliding=r.slide||slideDown||slidePhys||r.t-lastSlideT<.35||r.t<=slideBufferUntil;
    if(overlapX&&sliding&&r.y<46){o.hit=true;o.grace=true;} // slide grace window
   }
  }
 }
 _update2(dt);
 // ---- post-update ----
 if(state!=='playing'||!run)return;
 const r=run;
 if(r.slide)lastSlideT=r.t;
 // buffered slide: tapped slightly early / in the air -> slide on landing near a branch
 if(!ride&&r.y===0&&!r.slide&&r.t<=slideBufferUntil&&
    r.ob.some(o=>o.type==='branch'&&o.x>px-30&&o.x<px+320)){
  slideDown=true;r.slide=true;slideMinUntil=Math.max(slideMinUntil,r.t+.5);lastSlideT=r.t;
  $('slide').classList.add('active');beep(150,.10,'triangle',.025,-55);
 }
 // extend slide while a branch is overhead; release after minimum duration
 if(r.slide&&r.ob.some(o=>o.type==='branch'&&o.x<px+30&&o.x+o.w>px-40))
  slideMinUntil=Math.max(slideMinUntil,r.t+.18);
 if(!slidePhys&&slideDown&&r.t>=slideMinUntil)_releaseSlide();
 // branch grace reward once passed
 for(const o of r.ob)if(o.grace&&!o.graceRewarded&&o.x+o.w<px){
  o.graceRewarded=true;r.cleared++;reward(30,'CLEAN',px,trailY(px)-100);beep(540,.07,'triangle',.022,100);}
 if(ride){
  ride.t-=dt;ride.turn=Math.min(1,ride.turn+dt/.38);
  r.score+=dt*38*multiplier();                              // score multiplier stream
  ride.timer+=dt;
  if(ride.timer>=1){ride.timer=0;reward(60,'DEER BOOST',px,trailY(px)-205);}
  const targetY=84+Math.abs(Math.sin(r.t*13))*3;
  r.y+=(targetY-r.y)*Math.min(1,dt*11);r.vy=0;r.jumps=0;r.slide=false;
  if(Math.random()<dt*16)burst(px-46,trailY(px)-6,'#e8d9a8',1);
  if(ride.t<=0)dismount(false);
 }
 if(exitDeer){exitDeer.t+=dt;exitDeer.cx+=dt*300;          // gallops ahead, off-screen
  if(exitDeer.cx>W+130)exitDeer=null;}
};
// seated rider (facing right), drawn over the deer; base runner suppressed while riding
function drawRider(cx,seatY,t){
 const skin=SKINS[profile.skin]||SKINS.default;
 const ph=(typeof run!=='undefined'&&run?run.t:t)*11.6, bob=-Math.pow(Math.abs(Math.sin(ph)),1.35)*8+Math.sin(ph+.55)*1.6, lean=Math.sin(ph+.55)*2.2, hip=[cx,seatY+bob], sh=[cx+13+lean,seatY-44+bob];
 ctx.save();
 // far leg draped on deer's far side
 line([hip,[cx+16,seatY-12+bob],[cx+13,seatY+22+bob]],'#1d303a',11);
 line([[cx+13,seatY+22+bob],[cx+24,seatY+24+bob]],'#f2f2e5',7);
 line([[cx+13,seatY+26+bob],[cx+25,seatY+27+bob]],'#ff7941',4);
 // torso leaning forward, vest + flasks + bib
 path([[sh[0]-13,sh[1]-4],[sh[0]+12,sh[1]-2],[hip[0]+12,hip[1]+4],[hip[0]-12,hip[1]+4]],skin.shirt,'#10252d',2);
 path([[sh[0]-12,sh[1]-4],[sh[0]-4,sh[1]-3],[hip[0]-1,hip[1]-6],[hip[0]-10,hip[1]-7]],'#192b36');
 for(const i of [-7,7]){rr(sh[0]+i-3,sh[1]+3,7,15,3,'#b6cfca','#243c42');rr(sh[0]+i-1,sh[1]-2,3,6,1,'#f7faf0');}
 rr(hip[0]-11,hip[1]-9,23,13,2,'#f2f0d9','#567067');
 text('1128',hip[0]+1,hip[1]-2,'#263e3b',8,'center',950);
 // arms forward holding reins toward deer head
 const hand=[cx+34,seatY-32+bob];
 line([sh,[cx+30,seatY-34+bob],hand],'#142a31',11);
 line([sh,[cx+30,seatY-34+bob],hand],'#e8ac82',8);
 line([sh,[cx+22,seatY-26+bob]],skin.shirt,10);
 ellipse(hand[0],hand[1],5,4.2,'#edb58b');
 line([hand,[cx+41,seatY-34+bob]],'#5d3f24',2);            // rein to deer head
 // near leg: thigh forward, shin down deer's side, shoe
 line([hip,[cx+20,seatY-8+bob]],'#273c45',13);
 line([hip,[cx+15,seatY-9+bob]],'#182b34',14); // shorts
 line([[cx+20,seatY-8+bob],[cx+16,seatY+24+bob]],'#e8ad83',9);
 line([[cx+16,seatY+14+bob],[cx+16,seatY+24+bob]],'#22353d',9); // compression sock
 path([[cx+9,seatY+24+bob],[cx+24,seatY+23+bob],[cx+29,seatY+28+bob],[cx+10,seatY+29+bob]],'#f2f2e5','#10252d',1.4);
 line([[cx+10,seatY+28.4+bob],[cx+28,seatY+27.6+bob]],'#ff7941',3.4);
 // head: cap, sunglasses, smile
 const hx=sh[0]+7,hy=sh[1]-15;
 path([[hx-11,hy-10],[hx+6,hy-13],[hx+12,hy-6],[hx+13,hy],[hx+16,hy+3],[hx+12,hy+5],[hx+10,hy+11],[hx+3,hy+14],[hx-6,hy+11],[hx-10,hy+4]],'#edb58a','#1a2e33',1.5);
 path([[hx-13,hy-6],[hx-12,hy-16],[hx-5,hy-21],[hx+6,hy-21],[hx+12,hy-15],[hx+13,hy-10],[hx+23,hy-7],[hx+24,hy-4],[hx+7,hy-7]],skin.cap,'#0e2028',1.5);
 path([[hx-6,hy-4],[hx+14,hy-5],[hx+13,hy+1],[hx+3,hy+2]],'#182c37','#081a23',1);
 line([[hx+2,hy-3],[hx+10,hy-3]],'#96d3d4',1.2);
 ellipse(hx-2,hy+2,2.4,3,'#e2a276');                       // ear
 line([[hx+12,hy+3],[hx+15,hy+5],[hx+12,hy+6]],'#c98a5e',1.2); // nose
 line([[hx+7,hy+8],[hx+12,hy+7]],'#965d4e',1.4);           // smile
 ctx.restore();
}
const _runner2=runner;
runner=function(x,y,t,mode,boost,night,kit){
 if(ride&&!kit&&Math.abs(x-px)<2&&['playing','paused'].includes(state))return; // seated rider drawn in overlay
 return _runner2(x,y,t,mode,boost,night,kit);
};
const _draw2=draw;
draw=function(t){
 _draw2(t);
 if(!run||!['playing','paused','countdown'].includes(state))return;
 ctx.setTransform(dpr*scale,0,0,dpr*scale,0,0);terrainWorld=run.world;
 // branch advance warning: pulsing sign from first sight, bigger as it nears
 for(const o of run.ob){
  if(o.type==='branch'&&!o.hit&&o.x>px-30&&o.x<W+40){
   const oy=trailY(o.x+28),near=clamp(1-(o.x-px)/560,0,1);
   const bounce=Math.abs(Math.sin(t*6))*5*near;
   ctx.save();ctx.globalAlpha=.55+.45*near;
   rr(o.x-16,oy-152-bounce,88,26,5,'#081b29e6','#57f4df');
   text('↓ 슬라이드',o.x+28,oy-139-bounce,'#57f4df',14,'center',950);
   ctx.setLineDash([5,5]);ctx.strokeStyle='#57f4df88';ctx.lineWidth=1.6;
   ctx.beginPath();ctx.moveTo(o.x+28,oy-124-bounce);ctx.lineTo(o.x+28,oy-92);ctx.stroke();
   ctx.restore();
  }
  if(o.type==='deer'&&!o.hit&&o.x>40&&o.x<W-60){
   const oy=trailY(o.x+39),bounce=Math.abs(Math.sin(t*5))*4;
   ctx.save();
   if((profile.deerRides||0)<2){
    rr(o.x-51,oy-152-bounce,180,27,6,'#081b29e6','#eaff57');
    text('🦌 점프해서 등에 타세요!',o.x+39,oy-138-bounce,'#eaff57',13.5,'center',950);
   }else{
    rr(o.x-5,oy-146-bounce,88,24,5,'#081b29d9','#eaff57');
    text('🦌 부스터',o.x+39,oy-134-bounce,'#eaff57',13,'center',950);
   }
   ctx.restore();
  }
 }
 // riding deer + seated rider (deer turns around on mount, then gallops right)
 if(ride){
  const gy=trailY(px),cx=px-10;
  const flip=ride.turn<.5?1:-1, sq=Math.max(.18,Math.abs(Math.cos(ride.turn*Math.PI)));
  // speed lines
  ctx.save();for(let j=0;j<6;j++){ctx.globalAlpha=.12+j*.03;
   line([[cx-70-j*13,gy-26-j*13],[cx-128-j*16,gy-26-j*13]],'#ffe57c',3+j*.5);}ctx.restore();
  ctx.save();ctx.translate(cx,0);ctx.scale(sq,1);ctx.translate(-cx,0);
  drawDeer(null,{cx,gy,scale:1.92,flip,saddle:true,glow:true});
  // rider drawn facing right; mirror ONLY while deer still faces left (flip>0) so rider always faces travel direction
  ctx.save();ctx.translate(cx,0);ctx.scale(flip>0?-1:1,1);ctx.translate(-cx,0);
  drawRider(cx-6,gy-90,t);
  ctx.restore();
  ctx.restore();
  // remaining-time bar
  ctx.save();rr(px-42,gy-228,84,9,4,'#081b29cc','#eaff5766');
  rr(px-40,gy-226,80*clamp(ride.t/ride.total,0,1),5,2,'#eaff57');ctx.restore();
 }
 if(exitDeer){
  drawDeer(null,{cx:exitDeer.cx,gy:trailY(exitDeer.cx),scale:1.92,flip:-1,saddle:true,glow:false,phase:2});
 }
};


syncBar();
})();
