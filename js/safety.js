/* ---------- Community rules, reports and blocked players (Google Play user-content policy) ---------- */
const Safety=(()=>{
  const LABEL="Blocked player",KEEP=/^(t|id|word|strokes|mark|code|by|mode)$/;
  let asking=null,declined=false,shown=null;
  const norm=n=>String(n||"").trim().toLowerCase();
  const list=()=>store.get("ts-blocked",[]);
  const blocked=n=>list().includes(norm(n));
  const me=()=>{const id=NET.isHost?"host":NET.peer&&NET.peer.id,p=((NET.view&&NET.view.players)||[]).find(x=>x.id===id);return p?p.name:NET.name};
  const page=()=>(IS_APP?PUBLIC_URL.replace("index.html",""):"")+(I18N.lang==="es"?"terms-es.html":"terms.html");
  function dialog(html,done){
    const d=document.createElement("dialog");d.className="sheet";d.innerHTML=html;document.body.append(d);let r=null;
    d.onclick=e=>{const b=e.target.closest("[data-r]");if(b){r=b.dataset.r;d.close()}};
    d.onclose=()=>{d.remove();done(r)};d.showModal();return d}

  /* Asked once, before a name or drawing can reach other players */
  function terms(){
    if(store.get("ts-terms",0)===1)return Promise.resolve(true);
    if(asking)return asking;
    asking=new Promise(res=>dialog(`<h2>Play nice</h2><p>Other players can see your name and the drawings you make in rooms.</p>
      <ul><li>No insults, hate, threats or sexual content.</li><li>No personal data, yours or anyone else's.</li><li>You can report or block any player with the ⚑ button.</li></ul>
      <p><a href="${page()}" target="_blank" rel="noopener">Read the terms of use</a></p>
      <button class="btn primary big" data-r="yes">I agree</button><button class="btn" data-r="no">Not now</button>`,
      r=>{asking=null;if(r==="yes"){store.set("ts-terms",1);declined=false}else declined=true;res(r==="yes")}));
    return asking}
  const quiet=()=>declined?Promise.resolve(false):terms();

  function block(name){
    if(!blocked(name))store.set("ts-blocked",[...list(),norm(name)].slice(-200));
    if(NET.isHost){const p=NET.players.find(x=>x.name===name&&x.id!=="host");if(p){sendTo(p.id,{t:"kicked"});dropPlayer(p.id)}}
    if(shown&&NET.code)clientRecv(shown);renderBlocked()}
  function report(name,kind,img){return Rank.rpc("report_content",{p_kind:kind,p_player:String(name).slice(0,24),p_image:kind==="drawing"&&img?img:null,p_device:Rank.device})}

  function open(names,img){
    names=names.filter(n=>n&&n!==me()&&!blocked(n));if(!names.length)return;
    dialog(`<h2>Report or block</h2>${names.map((n,i)=>`<div class="stack"><b data-noi18n>${esc(n)}</b>
      ${img?`<button class="btn" data-r="drawing:${i}">Report the drawing</button>`:""}<button class="btn" data-r="name:${i}">Report the name</button><button class="btn" data-r="block:${i}">Block this player</button></div>`).join("")}
      <p class="hint">Reports are anonymous. A blocked player's name and drawings are hidden on this phone.</p><button class="linkbtn" data-r="">Cancel</button>`,
      async r=>{if(!r)return;const[k,i]=r.split(":"),n=names[+i];
        if(k==="block"){block(n);toast("<i>🚫</i><b>Player blocked</b><span>You can undo this in Settings.</span>");return}
        const ok=(await report(n,k,img)).ok;
        toast(ok?"<i>⚑</i><b>Report sent</b><span>Thanks. We will review it.</span>":"<i>⚑</i><b>Could not send the report</b><span>Check your connection and try again.</span>")})}
  const flag=(names,img)=>(names=(names||[]).filter(n=>n&&n!==me()&&!blocked(n))).length?`<button class="flag" data-names="${esc(JSON.stringify(names))}"${img?' data-img="1"':""} aria-label="Report or block">⚑</button>`:"";
  document.addEventListener("click",e=>{const b=e.target.closest(".flag");if(!b)return;e.stopPropagation();
    const im=b.dataset.img&&b.closest(".card,figure").querySelector("img");open(JSON.parse(b.dataset.names),im?im.src:null)});

  /* Every room message passes here, so a blocked name or drawing never reaches the screen */
  function filter(d){
    if(!d||typeof d!=="object")return d;if(d.t!=="wait"&&d.t!=="draw")shown=d;
    const names=[...new Set([...((NET.view&&NET.view.players)||[]),...(d.players||[])].map(p=>p.name).filter(blocked))];if(!names.length)return d;
    const rx=new RegExp("(?<![\\p{L}\\p{N}])(?:"+names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![\\p{L}\\p{N}])","gu");
    const walk=(v,k)=>{if(typeof v==="string")return k==="img"||KEEP.test(k)?v:v.replace(rx,I18N.t(LABEL));
      if(Array.isArray(v))return KEEP.test(k)?v:v.map(x=>walk(x,""));
      if(v&&typeof v==="object"){const o={};for(const q in v)o[q]=walk(v[q],q);if((v.by||[]).some(blocked)||(v.img&&blocked(v.name)))o.img="";return o}return v};
    return walk(d,"")}

  function renderBlocked(){const b=$("#unblock"),n=list().length;b.hidden=!n;b.textContent=`Unblock all players (${n})`}
  $("#unblock").onclick=()=>{store.set("ts-blocked",[]);renderBlocked()};
  $("#termsLink").href=page();renderBlocked();
  return{terms,quiet,blocked,flag,filter}
})();
