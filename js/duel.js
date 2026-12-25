/* ---------- Challenge a friend with a link, and the endless mode ---------- */
const Duel=(()=>{
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",MAX=150;
  const words=Object.keys(TARGETS);
  /* Link: version, word number, score, name and the drawing, all inside the address, so nothing is stored on a server */
  function encode({word,score,name,strokes}){
    const ink=fitStrokes(strokes.filter(s=>s.c!=="#FFFFFF"&&s.pts.length>1).slice(0,40)),n=ink.reduce((a,s)=>a+s.pts.length,0),k=Math.max(1,Math.ceil(n/MAX));
    const c=v=>{const x=Math.max(0,Math.min(4095,Math.round(v*4095)));return A[x>>6]+A[x&63]};
    const draw=ink.map(s=>s.pts.filter((_,i)=>i%k===0||i===s.pts.length-1).map(p=>c(p[0])+c(p[1])).join("")).join(".");
    return["1",words.indexOf(word),score,encodeURIComponent(name).replace(/~/g,"%7E"),draw].join("~")}
  function decode(t){
    const[v,w,s,n,d]=String(t||"").slice(0,4000).split("~");if(v!=="1"||!words[+w])return null;
    let name="";try{name=decodeURIComponent(n||"").trim().slice(0,14)}catch(_){}
    const at=(q,i)=>(A.indexOf(q[i])*64+A.indexOf(q[i+1]))/4095;
    const strokes=safeStrokes((d||"").split(".").filter(q=>/^[\w-]+$/.test(q)).slice(0,40).map(q=>({c:"#8B3DFF",w:.02,pts:(q.match(/.{4}/g)||[]).map(z=>[at(z,0),at(z,2)])})));
    return{word:words[+w],score:pct(s),name:name&&nameOk(name)&&!Safety.blocked(name)?name:I18N.t("A friend"),strokes}}
  const say2=(en,es)=>I18N.lang==="es"?es:en;

  async function send(word,score,strokes){
    if(!(await Safety.terms()))return;
    const w=I18N.t(word),url=PUBLIC_URL+"#reto="+encode({word,score,name:playerName(),strokes});
    const tilt=S.input==="gyro",text=(tilt?say2(`I drew "${w}" by moving my phone and the AI gave me ${score}%. Beat me: `,`Dibujé "${w}" moviendo mi celular y la IA me dio ${score}%. Supérame: `):say2(`I drew "${w}" and the AI gave me ${score}%. Beat me: `,`Dibujé "${w}" y la IA me dio ${score}%. Supérame: `))+url;
    try{const P=IS_APP&&window.Capacitor&&Capacitor.Plugins;if(P&&P.Share){await P.Share.share({text});return}if(navigator.share){await navigator.share({text});return}}catch(_){return}
    try{await navigator.clipboard.writeText(text);toast("<i>🔗</i><b>Link copied</b><span>Paste it in a chat with your friend.</span>")}catch(_){alertMsg(text)}}

  let cur=null;
  function open(c){cur=c;
    $("#duWho").textContent=c.name;$("#duWord").textContent=up(I18N.t(c.word));$("#duEmoji").textContent=(FIG.HINTS[c.word]||["✏️"])[0];$("#duScore").textContent=c.score+"%";show("s-duel")}
  $("#duGo").onclick=async()=>{if(!(await readyToDraw()))return;play(cur)};
  $("#duHome").onclick=()=>{renderChallengeCards();show("s-home")};
  function play(c){
    playChallenge({word:c.word,time:25,label:`Beat ${c.score}%`,onScore:(r,img)=>{
      const win=r.acc>c.score,tie=r.acc===c.score;
      showChallengeResult({label:"Friend challenge",title:win?"You won the challenge!":tie?"It's a tie!":"So close. Try again!",score:r.acc,img,info:"",starsN:null,
        actions:[{text:win?"Play more":"Try again",fn:win?()=>{renderChallengeCards();show("s-home")}:()=>play(c)},{text:"Back to home",fn:()=>{renderChallengeCards();show("s-home")}}]});
      $("#crVs").innerHTML=`<figure><img src="${img}" alt=""><figcaption>${esc(I18N.t("You"))} · ${r.acc}%</figcaption></figure><figure><img src="${snapshot(c.strokes,240)}" alt=""><figcaption data-noi18n>${esc(c.name)} · ${c.score}%${Safety.flag([c.name],true)}</figcaption></figure>`;
      $("#crVs").hidden=false;$("#crImg").hidden=true}})}

  /* Endless: three lives; each hit asks for a little more */
  let run=null;
  const best=()=>store.get("ts-endless",0);
  function endless(){run={hits:0,lives:3,bag:[],start:best()};next()}
  function next(){
    if(!run.bag.length)run.bag=shuffle(gameWords());
    const word=run.bag.pop(),pass=Math.min(60,40+run.hits*2),time=Math.max(14,22-Math.floor(run.hits/2)),hearts="❤️".repeat(run.lives);
    playChallenge({word,time,label:`Endless ${run.hits+1} · need ${pass}% · ${hearts}`,onScore:(r,img)=>{
      const hit=r.acc>=pass;if(hit)run.hits++;else run.lives--;const over=run.lives<=0,record=run.hits>best();if(record)store.set("ts-endless",run.hits);
      showChallengeResult({label:`Endless · ${"❤️".repeat(run.lives)||"💔"}`,title:over?`Game over: ${run.hits} in a run`:hit?`${run.hits} in a run!`:"You lost a life",score:r.acc,img,
        info:over?(run.hits>run.start?"New record!":`Your record is ${best()}.`):hit?"":`You needed ${pass}%.`,starsN:null,
        actions:over?[{text:"Play again",fn:endless},{text:"Back to home",fn:()=>{renderChallengeCards();show("s-home")}}]:[{text:"Next drawing",fn:next},{text:"Back to home",fn:()=>{renderChallengeCards();show("s-home")}}]})}})}
  $("#cEndless").onclick=async()=>{if(await readyToDraw())endless()};

  const _cards=renderChallengeCards;
  renderChallengeCards=function(){_cards();$("#cEndless").innerHTML=`<b>Endless</b><span>3 lives. How many can you draw?</span>${best()?`<span>Record: ${best()}</span>`:""}`};
  const _result=showChallengeResult;
  showChallengeResult=function(o){
    const c=CR_OFFER;$("#crVs").hidden=true;$("#crImg").hidden=false;_result(o);
    if(!c||o.score<1||!TARGETS[c.word])return;
    const f=$("#crActions"),row=document.createElement("div"),b=document.createElement("button");
    row.className="row duelrow";b.className="btn duelbtn";b.textContent="Challenge a friend";b.onclick=()=>send(c.word,o.score,c.strokes);
    const second=f.children[1];f.insertBefore(row,second||null);row.append(b);if(second&&second.classList.contains("btn"))row.append(second)};

  function fromLink(){const m=location.hash.match(/^#reto=(.+)$/);if(!m)return;const c=decode(m[1]);history.replaceState(history.state,"",location.pathname+location.search);if(c)open(c)}
  addEventListener("hashchange",fromLink);renderChallengeCards();
  return{encode,decode,fromLink,endless}
})();
