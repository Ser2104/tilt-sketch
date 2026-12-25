/* ---------- How you draw: with a finger (the default, anyone can play) or by tilting the phone (the challenge, +50% XP) ---------- */
const TILT_BONUS=1.5;
function setInput(v){
  S.input=v;store.set("ts-input",v);
  document.querySelectorAll("#inputSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.in===v));
  $("#inputHint").textContent=v==="finger"?"Draw on the screen with your finger. Easy for everyone.":"Draw by moving your phone in the air. Harder, and every drawing earns +50% XP.";
  $("#devMode").textContent=v==="finger"?"Finger drawing on · switch to tilting the phone":"Draw with a finger or mouse instead of tilting";
  refreshStart()}
$("#inputSeg").onclick=async e=>{const v=e.target.closest("button")?.dataset.in;if(!v||v===S.input)return;
  if(v==="finger")return setInput("finger");
  /* Tilting needs the gyroscope and, the first time, the short tutorial: both happen here, not in the middle of a game */
  S.input="gyro";const ok=await readyToDraw();setInput(ok?"gyro":"finger");if(ok){renderChallengeCards();show("s-home")}};
$("#devMode").onclick=()=>setInput(S.input==="finger"?"gyro":"finger");

/* Hints on the "get ready" screens talk about holding the phone; with a finger there is nothing to hold */
const _handoff=handoff;
handoff=function(o){return _handoff(S.input==="finger"&&o.hint?{...o,hint:"Draw with your finger on the sheet. The AI guesses while you draw."}:o)};

/* Empty player names become "Player 1", "Player 2"… when the game starts, so nobody has to type to play */
const playerWord=()=>I18N.lang==="es"?"Jugador":"Player";
const _renderPlayers=renderPlayers;
renderPlayers=function(){_renderPlayers();S.players.forEach((p,i)=>{const el=$("#pl"+i);if(el)el.placeholder=`${playerWord()} ${i+1}`})};
$("#add").onclick=()=>{if(S.players.length<12){S.players.push("");renderPlayers();const el=$("#pl"+(S.players.length-1));if(el)el.focus()}};
/* Teams and Impostor need 4 players: add the empty places instead of blocking the Start button */
$("#modes").addEventListener("click",e=>{const b=e.target.closest(".mode");if(!b)return;while(S.players.length<MIN[S.mode])S.players.push("");renderPlayers()});
const _start=$("#start").onclick;
$("#start").onclick=e=>{S.players=S.players.map((p,i)=>String(p||"").trim()||`${playerWord()} ${i+1}`);renderPlayers();return _start(e)};

setInput(S.input);renderPlayers();
