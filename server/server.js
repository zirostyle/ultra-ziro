'use strict';
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=3925,DATA=process.env.DATA_FILE||'/data/scores.json';
const COURSES={'20K':{secs:75,maxScore:30000},'60K':{secs:155,maxScore:60000},'100K':{secs:205,maxScore:80000},'100M':{secs:300,maxScore:120000}};
let db={scores:[]};try{db=JSON.parse(fs.readFileSync(DATA,'utf8'))}catch{}
if(!Array.isArray(db.scores))db.scores=[];
function save(){fs.mkdirSync(path.dirname(DATA),{recursive:true});const t=DATA+'.tmp';fs.writeFileSync(t,JSON.stringify(db));fs.renameSync(t,DATA)}
const hits=new Map();
function rate(ip){const now=Date.now(),a=(hits.get(ip)||[]).filter(x=>now-x<60000);a.push(now);hits.set(ip,a);return a.length<=20}
function send(res,code,obj){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'});res.end(b)}
function periodStart(p){const d=new Date();if(p==='daily'){d.setHours(0,0,0,0);return d.getTime()}if(p==='weekly'){const day=(d.getDay()+6)%7;d.setHours(0,0,0,0);return d.getTime()-day*864e5}return 0}
function cleanName(s){return String(s||'').replace(/[<>&"']/g,'').trim().slice(0,16)}
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x'),ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
  if(req.method==='OPTIONS')return send(res,204,{});
  if(u.pathname==='/api/health')return send(res,200,{ok:true,scores:db.scores.length});
  if(req.method==='GET'&&u.pathname==='/api/rankings'){
    const course=u.searchParams.get('course')||'20K',period=u.searchParams.get('period')||'all';
    if(!COURSES[course])return send(res,400,{error:'bad course'});
    const from=periodStart(period);
    const rows=db.scores.filter(s=>s.course===course&&s.at>=from).sort((a,b)=>a.time-b.time||b.score-a.score).slice(0,50)
      .map((s,i)=>({rank:i+1,name:s.name,course:s.course,time:s.time,score:s.score,at:s.at,hasGhost:!!(s.ghost&&s.ghost.length)}));
    return send(res,200,{course,period,rows});
  }
  if(req.method==='GET'&&u.pathname==='/api/ghost'){
    const course=u.searchParams.get('course')||'20K';
    const best=db.scores.filter(s=>s.course===course&&s.ghost&&s.ghost.length>10).sort((a,b)=>a.time-b.time)[0];
    return send(res,200,best?{name:best.name,time:best.time,ghost:best.ghost}:{ghost:null});
  }
  if(req.method==='GET'&&u.pathname==='/api/challenge'){
    const now=new Date(),week=Math.floor((now-new Date(now.getFullYear(),0,1))/6048e5);
    const courses=Object.keys(COURSES),course=courses[week%courses.length];
    const from=periodStart('weekly');
    const top=db.scores.filter(s=>s.course===course&&s.at>=from).sort((a,b)=>a.time-b.time)[0];
    return send(res,200,{course,title:'이번 주 '+course+' 최단 기록 도전',leader:top?{name:top.name,time:top.time}:null,endsAt:from+7*864e5});
  }
  if(req.method==='POST'&&u.pathname==='/api/scores'){
    if(!rate(ip))return send(res,429,{error:'rate limit'});
    let body='';req.on('data',c=>{body+=c;if(body.length>300000)req.destroy()});
    req.on('end',()=>{
      let j;try{j=JSON.parse(body)}catch{return send(res,400,{error:'bad json'})}
      const c=COURSES[j.course],name=cleanName(j.name),time=+j.time,score=Math.floor(+j.score);
      if(!c||!name)return send(res,400,{error:'bad course/name'});
      // sanity: finish time within plausible band of nominal course seconds, score bounded
      if(!Number.isFinite(time)||time<c.secs*0.45||time>c.secs*2.2)return send(res,400,{error:'time out of range'});
      if(!Number.isFinite(score)||score<0||score>c.maxScore)return send(res,400,{error:'score out of range'});
      let ghost=null;
      if(Array.isArray(j.ghost)&&j.ghost.length<=4000&&j.ghost.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))
        ghost=j.ghost.map(p=>[+p[0].toFixed(2),Math.round(p[1]),Math.round(p[2])]);
      const entry={name,course:j.course,time:+time.toFixed(2),score,at:Date.now(),ghost};
      db.scores.push(entry);if(db.scores.length>5000)db.scores=db.scores.slice(-5000);save();
      const from=0,rank=db.scores.filter(s=>s.course===j.course).sort((a,b)=>a.time-b.time).indexOf(entry)+1;
      send(res,201,{ok:true,rank});
    });
    return;
  }
  send(res,404,{error:'not found'});
});
server.listen(PORT,'0.0.0.0',()=>console.log('ultra-ziro api on',PORT));
