/* ---------- Daily challenge and Levels ---------- */
const WORLDS=[
  {name:"First lines",time:25,pass:35,items:["house", "smiley face", "snowman", "rainbow", "umbrella", "ice cream", "sailboat", "ladder"]},
  {name:"Around the house",time:20,pass:40,items:["hourglass", "eyeglasses", "crown", "hamburger", "camera", "scissors", "headphones", "television"]},
  {name:"Animals",time:20,pass:45,items:["fish", "snail", "cat", "octopus", "giraffe", "rabbit", "bee", "spider"]},
  {name:"Adventure",time:20,pass:50,items:["castle", "skull", "lighthouse", "diamond", "helicopter", "snowflake", "guitar", "train"]},
  {name:"Masters",time:20,pass:55,items:["cactus", "bicycle", "car", "Eiffel Tower", "pineapple", "angel", "butterfly", "penguin"]}
];
const PASS_OVERRIDE={"crown":70,"snowflake":70,"smiley face":45,"scissors":50,"diamond":40};
const LEVEL_LIST=WORLDS.flatMap((w,wi)=>w.items.map((word,i)=>({word,world:wi,index:i,time:w.time,pass:PASS_OVERRIDE[word]||w.pass})));
let DAILY_TIME=25;
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(_){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}}};
function todayUTC(){return new Date().toISOString().slice(0,10)}
function dailyWord(date=todayUTC()){let h=2166136261;for(const c of"tilt-"+date)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;const L=LEVEL_LIST.map(l=>l.word);return L[h%L.length]}
function starsFor(score,pass){return score>=Math.min(90,pass+30)?3:score>=Math.min(80,pass+18)?2:score>=pass?1:0}
function levelState(){const s=store.get("ts-levels",null);return{unlocked:Math.max(0,Math.min(LEVEL_LIST.length,+(s&&s.unlocked)||0)),best:s&&typeof s.best==="object"&&s.best?s.best:{}}}
function totalStars(st){return LEVEL_LIST.reduce((s,l,i)=>s+starsFor(st.best[i]||0,l.pass),0)}
function playerName(){return store.get("ts-rank-name","")||($("#myName")&&$("#myName").value.trim())||Profiles.cur()?.name||""}
function stars(n){return"★".repeat(n)+"☆".repeat(3-n)}

function renderChallengeCards(){
  const d=store.get("ts-daily-"+todayUTC(),null),st=levelState(),lv=Math.min(st.unlocked,LEVEL_LIST.length-1),L=LEVEL_LIST[lv];
  $("#cDaily").innerHTML=`<b>Daily challenge</b><span>${d?`Best today: ${d.score}% on ${esc(d.word)} · ${d.tries||1} ${(d.tries||1)===1?"try":"tries"}`:`Today's object is the same for everyone. Your best try counts.`}</span>`;
  const gs=guidedState();
  $("#cGuided").innerHTML=`<b>Guided drawings</b><span>Trace heroes, rockets, animals… No time limit · ${GUIDED.reduce((s,_,i)=>s+gStars(gs.best[i]||0),0)} ★</span>`;
  $("#cLevels").innerHTML=`<b>Levels</b><span>${st.unlocked>=LEVEL_LIST.length?"All levels complete":`${esc(WORLDS[L.world].name)} · level ${L.world*8+L.index+1} of ${LEVEL_LIST.length}`} · ${totalStars(st)} ★</span>`;
}
async function judgeOne(word,strokes){
  while(AI.state==="wait")await new Promise(r=>setTimeout(r,200));
  for(let i=0;i<20&&!Object.keys(EXAMPLES).length;i++)await new Promise(r=>setTimeout(r,200));
  if(AI.state!=="ok")return{acc:0,guess:"AI unavailable"};
  const[r]=await aiJudge(word,[{strokes}]);return r}
function playChallenge({word,time,label,onScore}){
  handoff({label,who:up(word),ref:refFor(word),info:`You have ${time} seconds. Draw it so the AI can recognize it. Only the shape counts, not the colors.`,hint:S.ctrl==="look"?"Hold the phone up like a camera before you tap.":"Hold the phone comfortably before you tap.",go:"Start drawing",
    onGo:()=>startDraw({who:label,word,strokes:[],dur:time,ref:refFor(word)?.emoji,live:true,onEnd:async()=>{const strokes=D.strokes.slice();showWait({title:"The AI is looking at your drawing",sub:"",chips:[]});
      const run=D.run,r=await judgeOne(word,strokes);if(D.run!==run)return;CR_OFFER={word,strokes,r};CR_TOP=r;onScore(r,snapshot(strokes,480,"dataURL",true))},onError:()=>show("s-home")})});
}
let CR_OFFER=null,CR_TOP=null;
function showChallengeResult({label,title,score,img,info,starsN,actions}){
  $("#crLabel").textContent=label;$("#crTitle").textContent=title;$("#crScore").textContent=score+"%";$("#crImg").src=img;$("#crInfo").textContent=info;
  $("#crStars").textContent=starsN==null?"":stars(starsN);$("#crStars").hidden=starsN==null;
  const f=$("#crActions");f.innerHTML="";const links=document.createElement("div");links.className="row homelinks";
  actions.forEach((a,i)=>{const b=document.createElement("button");b.className=i===0?"btn primary big":i===1?"btn":"linkbtn";b.textContent=a.text;b.onclick=a.fn;(i<2?f:links).append(b)});
  if(links.children.length)f.append(links);
  $("#crTop").innerHTML=CR_TOP?explainHTML(CR_TOP):"";CR_TOP=null;
  const o=CR_OFFER;CR_OFFER=null;$("#crDonate").hidden=true;if(o&&typeof Donate!=="undefined")Donate.offer(o.word,o.strokes,o.r);
  show("s-cres");say(`${score} percent`)}

async function startDaily(){
  if(!(await readyToDraw()))return;
  const date=todayUTC(),word=dailyWord(date),prev=store.get("ts-daily-"+date,null),tries=(prev&&prev.tries||1)+(prev?1:0);
  /* A brand-new player gets 10 extra seconds on their very first drawing */
  playChallenge({word,time:DAILY_TIME+(typeof Game!=="undefined"&&!Game.state().draws?10:0),label:`Daily challenge · try ${tries}`,onScore:async(r,img)=>{const run=D.run;
    const best=Math.max(prev?prev.score:0,r.acc),better=!prev||r.acc>prev.score;
    store.set("ts-daily-"+date,{word,score:best,tries,date});
    let info=prev?(better?`New best today: ${best}%.`:`Your best today is still ${best}%. Keep trying!`):"";const n=playerName();
    if(better){if(Rank.on()&&n){const ok=await Rank.submit("daily-"+date,n,best);info+=ok?" Your best score is on today's ranking.":" Could not reach the ranking. Your score is saved on this phone."}
      else info+=Rank.on()?" Add your name in Settings to appear on it.":" Saved on this phone. Shared ranking is not connected yet."}
    if(D.run!==run)return;
    showChallengeResult({label:"Daily challenge · "+date,title:`The AI sees: ${r.guess}`,score:r.acc,img,info:info.trim(),starsN:null,actions:[
      {text:"Try again",fn:()=>startDaily()},{text:"See today's ranking",fn:()=>openRanking("daily")},{text:"Back to home",fn:()=>{renderChallengeCards();show("s-home")}}]})}});
}
async function shareText(t){t=I18N.t(t);try{const P=IS_APP&&window.Capacitor&&Capacitor.Plugins;if(P&&P.Share){await P.Share.share({text:t});return}if(navigator.share){await navigator.share({text:t});return}}catch(_){return}try{await navigator.clipboard.writeText(t);alertMsg("Copied to clipboard")}catch(_){alertMsg(t)}}
function alertMsg(t){$("#crInfo").textContent=t}

function openLevels(){
  const st=levelState();
  $("#lvStars").textContent=`${totalStars(st)} of ${LEVEL_LIST.length*3} ★ · level ${Math.min(st.unlocked+1,LEVEL_LIST.length)} of ${LEVEL_LIST.length}`;
  const N=LEVEL_LIST.length,gap=140,pad=90,room=26,foot=116,H=pad+foot+(N-1)*gap+(WORLDS.length-1)*room;
  const P=LEVEL_LIST.map((l,k)=>({x:50+28*Math.sin(k*1.1),y:H-foot-k*gap-l.world*room}));
  const seg=(a,b)=>`C${a.x} ${a.y-gap/2} ${b.x} ${b.y+gap/2} ${b.x} ${b.y}`;
  const path=to=>P.slice(0,to+1).map((p,i)=>i?seg(P[i-1],p):`M${p.x} ${p.y}`).join("");
  const reached=Math.min(st.unlocked,N-1);
  const nodes=LEVEL_LIST.map((l,k)=>{const w=WORLDS[l.world],open=k<=st.unlocked,b=st.best[k],cls=["lv",open?"":"locked",b!=null&&starsFor(b,l.pass)?"done":"",k===st.unlocked?"cur":""].join(" ");
    return`<button class="${cls}" data-k="${k}" data-w="${l.world}" ${open?"":"disabled"} style="left:${P[k].x}%;top:${P[k].y}px" aria-label="Level ${k+1}: ${open?esc(l.word):"locked"}"><b>${open?k+1:"🔒"}</b><span>${open?esc(l.word):""}</span><i>${b!=null?stars(starsFor(b,l.pass)):""}</i></button>`}).join("");
  const banners=WORLDS.map((w,wi)=>`<div class="lvworld" style="top:${P[wi*8].y+102}px"><b>World ${wi+1} · ${esc(w.name)}</b><span>${w.time} s · pass ${w.pass}%</span></div>`).join("");
  const edge=wi=>wi<WORLDS.length?P[wi*8].y+102:0;
  const bands=WORLDS.map((w,wi)=>{const top=edge(wi+1),bottom=wi?edge(wi):H;return`<div class="lvband${wi?"":" last"}" data-w="${wi}" style="top:${top}px;height:${bottom-top}px"></div>`}).reverse().join("");
  const art=LEVEL_LIST.map((l,k)=>{const on=k<=st.unlocked;return`<div class="lvart${on?" on":""}" style="left:${P[k].x>50?17:83}%;top:${P[k].y+8}px;--r:${k*47%360}deg" aria-hidden="true">${on&&FIG.HINTS[l.word]?FIG.HINTS[l.word][0]:""}</div>`}).join("");
  $("#lvWorlds").innerHTML=`<div class="lvmap" style="height:${H}px">${bands}${art}<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path(N-1)}" class="lvroad"/><path d="${path(reached)}" class="lvdone"/></svg><div class="lvgoal" style="top:${pad/2-20}px">🏆</div>${banners}${nodes}</div>`;
  show("s-levels");
  const cur=$("#lvWorlds .lv.cur")||(st.unlocked>=N?$("#lvWorlds .lvgoal"):$("#lvWorlds .lv[data-k='0']"));if(cur)cur.scrollIntoView({block:"center"});
  const nx=Math.min(st.unlocked,N-1),pb=$("#lvPlay");pb.textContent=st.unlocked>=N?`Play again: level 1`:`Play level ${nx+1}: ${LEVEL_LIST[nx].word}`;
  pb.onclick=async()=>{if(!(await readyToDraw()))return;playLevel(st.unlocked>=N?0:nx)};
}
$("#lvWorlds").onclick=async e=>{const b=e.target.closest(".lv");if(!b||b.disabled)return;if(!(await readyToDraw()))return;playLevel(+b.dataset.k)};
function playLevel(k){
  const L=LEVEL_LIST[k];
  playChallenge({word:L.word,time:L.time,label:`Level ${k+1} · need ${L.pass}%`,onScore:async(r,img)=>{const run=D.run;
    const st=levelState(),prevBest=st.best[k]||0;st.best[k]=Math.max(prevBest,r.acc);
    const passed=r.acc>=L.pass;if(passed&&st.unlocked===k)st.unlocked=Math.min(LEVEL_LIST.length,k+1);store.set("ts-levels",st);
    const n=playerName();let sync="";
    if(passed&&Rank.on()&&n)sync=(await Rank.submit("levels",n,0,st.unlocked,totalStars(st)))?" Ranking updated.":"";
    const s=starsFor(r.acc,L.pass);
    const actions=[];if(passed&&k+1<LEVEL_LIST.length)actions.push({text:`Next level: ${LEVEL_LIST[k+1].word}`,fn:()=>playLevel(k+1)});
    const again={text:passed?"Try for more stars":"Try again",fn:()=>playLevel(k)},all={text:"All levels",fn:openLevels};
    actions.push(...(passed&&k+1<LEVEL_LIST.length?[all,again]:[again,all]),{text:"Levels ranking",fn:()=>openRanking("levels")});
    if(D.run!==run)return;
    showChallengeResult({label:`Level ${k+1} · ${L.word}`,title:passed?(k+1===LEVEL_LIST.length?"You finished every level!":"Level passed"):prevBest>=L.pass?"Not your best this time":`Need ${L.pass}% to pass`,score:r.acc,img,
      info:(passed?"":"Compare with the example drawings and add the main parts."+" ")+sync.trim(),starsN:s,actions})}});
}

let rankTab="daily";
async function openRanking(tab=rankTab){
  rankTab=tab;document.querySelectorAll("#rkTabs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===tab));
  $("#rkName").value=playerName();show("s-rank");
  const list=$("#rkList"),me=playerName();
  const local=tab==="daily"?(()=>{const d=store.get("ts-daily-"+todayUTC(),null);return d?[{player:me||"You",score:d.score}]:[]})():tab==="guided"?(()=>{const st=guidedState();return st.unlocked||Object.keys(st.best).length?[{player:me||"You",level:st.unlocked,stars:guidedStars(st)}]:[]})():(()=>{const st=levelState();return st.unlocked||Object.keys(st.best).length?[{player:me||"You",level:st.unlocked,stars:totalStars(st)}]:[]})();
  $("#rkTitle").textContent=tab==="daily"?`Today · ${dailyWord()} · ${todayUTC()}`:tab==="guided"?"Most figures traced":"Highest level reached";
  if(!Rank.on()){$("#rkStatus").textContent="Shared ranking is not connected yet, so this shows only your own result on this phone.";render(local);return}
  $("#rkStatus").textContent="Loading…";list.innerHTML="";
  const rows=await Rank.top(tab==="daily"?"daily-"+todayUTC():tab);
  if(!rows){$("#rkStatus").textContent="Could not reach the ranking. Showing your result on this phone.";render(local);return}
  $("#rkStatus").textContent=rows.length?"":"No one is on the board yet. Be the first!";render(rows);
  function render(rows){const hid=store.get("ts-reported",[]);rows=rows.filter(r=>!hid.includes(r.player)&&!Safety.blocked(r.player));
    list.innerHTML=rows.map((r,i)=>`<li class="${r.player===(me||"You")?"me":""}"><span class="pos">${i+1}</span><span class="who">${esc(r.player)}</span><span class="val">${tab==="daily"?pct(r.score)+"%":tab==="guided"?`${+r.level||0} figures · ${+r.stars||0} ★`:`Level ${+r.level||0} · ${+r.stars||0} ★`}</span>${r.player!==(me||"You")&&Rank.on()?`<button class="rkreport" data-p="${esc(r.player)}" aria-label="Report this name">⚑</button>`:""}</li>`).join("")}
}
$("#rkTabs").onclick=e=>{const t=e.target.dataset.tab;if(t)openRanking(t)};
$("#rkList").onclick=async e=>{const b=e.target.closest(".rkreport");if(!b)return;
  if(b.dataset.confirm!=="1"){b.dataset.confirm="1";b.textContent=I18N.t("Report?");setTimeout(()=>{if(b.isConnected){b.dataset.confirm="";b.textContent="⚑"}},4000);return}
  const p=b.dataset.p,board=rankTab==="daily"?"daily-"+todayUTC():rankTab;await Rank.rpc("report_name",{p_board:board,p_player:p,p_device:Rank.device});
  const hid=store.get("ts-reported",[]);if(!hid.includes(p))store.set("ts-reported",[...hid,p].slice(-200));b.closest("li").remove();
  $("#rkStatus").textContent=I18N.t("Thanks. We hid that name for you and will review it.")};
$("#rkSave").onclick=async()=>{const n=$("#rkName").value.trim().slice(0,24);if(!n){$("#rkName").focus();return}if(!nameOk(n)){$("#rkStatus").textContent=I18N.t("Please choose another name.");return}if(!(await Safety.terms()))return;store.set("ts-rank-name",n);if($("#myName")&&!$("#myName").value)$("#myName").value=n;
  const d=store.get("ts-daily-"+todayUTC(),null),st=levelState();
  const gst=guidedState();
  if(Rank.on()){if(d)await Rank.submit("daily-"+todayUTC(),n,d.score);if(st.unlocked)await Rank.submit("levels",n,0,st.unlocked,totalStars(st));if(gst.unlocked)await Rank.submit("guided",n,0,gst.unlocked,guidedStars(gst))}
  openRanking()};
$("#rkBack").onclick=()=>{renderChallengeCards();show("s-home")};
$("#cDaily").onclick=()=>startDaily();
$("#cLevels").onclick=()=>openLevels();
$("#cRank").onclick=()=>openRanking("daily");
$("#lvBack").onclick=()=>{renderChallengeCards();show("s-home")};
$("#lvRank").onclick=()=>openRanking("levels");
