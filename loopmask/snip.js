// The circuit-snipping game: needs engine.js and data/, and the #snip markup in blog_post.md.
{
const $=(i)=>document.getElementById(i), NS="http://www.w3.org/2000/svg", esc=(s)=>String(s).replace(/[&<>"']/g,(c)=>`&#${c.charCodeAt(0)};`);
const seq=(n)=>[...Array(n).keys()], range8=seq(8);
const B={
  simple:{N:[36,1519],best:.8543,bestText:"the line marks the best agent score, 0.854",
    edges:[...range8.flatMap((h)=>[`input->a0.h${h}<v>`,`a0.h${h}->m3`,`a0.h${h}->logits`]),"input->m3","input->logits","m3->logits"],
    nodes:[...range8.map((h)=>`a0.h${h}`),"m3"],
    task:"On these inputs the model has one job: <b>copy ten digits</b>. Each of the eight heads (circles) looks back at a digit and passes it along. The MLP (square) mixes what they bring. The model's other 27 parts are already switched off. How many more can you remove?"},
  agent:{N:[64,5633],best:null,bestText:"the line marks Fable 5.2's final score, 0.850",edges:[],nodes:range8.flatMap((l)=>range8.map((h)=>`a${l}.h${h}`)),
    task:"A harder problem: <b>the first digit picks a number, and that number gets added to every digit</b> (0 adds 1, 4 adds 3, 8 adds 5, keeping the last digit). This model is bigger and has attention heads only, no MLPs. The agent starts with all 64 heads and 5,633 wires switched on. <b>Fable 5.2</b> (max effort, 3-hour budget) found the final circuit: 9 heads and 59 wires, with a score of 0.850."}};
const INTRO={agent:"Replay how an agent pruned a much bigger model, step by step.",simple:"Click a node or an edge to switch it off. Objective: keep the model right more than 90% of the time with as few nodes and edges as possible."};
for(const k in B){B[k].on=new Set(B[k].edges);B[k].undo=[];B[k].cache={};B[k].moves=0}
let FINAL=new Set,cur="simple",replay=null,steps=[],at=0,timer=0,jobs=0,res=null,pools={};

/* ---------- circuit rules ---------- */
const ends=(e)=>{const [s,r]=e.split("->");return [s,r.replace(/<.>$/,"")]};
const parts=(on)=>{const s=new Set;for(const e of on)for(const n of ends(e))if(n!=="input"&&n!=="logits")s.add(n);return s};
function tidy(on){ // a part needs something coming in and something going out
  for(;;){const i=new Set,o=new Set;for(const e of on){const [s,r]=ends(e);o.add(s);i.add(r)}
    const bad=[...on].filter((e)=>{const [s,r]=ends(e);return (s!=="input"&&!i.has(s))||(r!=="logits"&&!o.has(r))});
    if(!bad.length)return on;bad.forEach((e)=>on.delete(e))}}
const name=(n)=>n==="input"?"the input":n==="logits"?"the output":n[0]==="m"?"the MLP":cur==="simple"?`head ${+n.slice(4)+1}`:`head ${+n[1]+1}.${+n.slice(4)+1}`;
const PORT={q:"what to look for",k:"what can be found",v:"what gets passed on"};
const wireName=(e)=>{const [s,r]=ends(e),p=e.match(/<(.)>$/);return `Wire from ${name(s)} to ${name(r)}`+(p&&cur==="agent"?` (${PORT[p[1]]})`:"")};
const spars=(b,n,e)=>(1-n/b.N[0])*(1-e/b.N[1]);
function change(next,cut){const b=B[cur];if(++b.moves>=8&&cur==="simple")$("nudge").hidden=false;b.undo.push(new Set(b.on));const before=b.on;b.on=tidy(next);draw([...before].filter((e)=>!b.on.has(e)),cut);grade()}
function toggleNode(n){const b=B[cur],on=new Set(b.on);
  if(parts(on).has(n)){for(const e of b.on)if(ends(e).includes(n))on.delete(e)}else wake(on,n);change(on,n)}
function wake(on,n){const live=parts(on);for(const e of B[cur].edges){const [s,r]=ends(e);
  if((s===n&&(r==="logits"||live.has(r)))||(r===n&&(s==="input"||live.has(s))))on.add(e)}}
function toggleEdge(e){const on=new Set(B[cur].on);if(on.has(e))on.delete(e);else{for(const n of ends(e))if(n!=="input"&&n!=="logits"&&!parts(on).has(n))wake(on,n);on.add(e)}change(on)}

/* ---------- drawing ---------- */
let W=0,H=0,pos={};
function layout(){
  W=$("board").clientWidth;pos={};
  if(cur==="simple"){H=500;const hx=W*.34;range8.forEach((h)=>pos[`a0.h${h}`]=[hx,60+h*48,19]);
    pos.m3=[W*.66,104,27];pos.input=[38,228,24];pos.logits=[W-38,292,24]}
  else{const x0=W<600?58:84,dx=(W-x0*2)/7,r=Math.min(17,dx*.38);H=440;
    B.agent.nodes.forEach((n)=>pos[n]=[x0+n[1]*dx,44+n.slice(4)*46,r]);
    pos.input=[W<600?19:30,205,W<600?15:22];pos.logits=[W-(W<600?19:30),205,W<600?15:22]}
  $("svg").setAttribute("viewBox",`0 0 ${W} ${H}`);$("svg").style.height=H+"px"}
function curve(e){const [s,r]=ends(e),p=e.match(/<(.)>$/)?.[1],[x1,y1,r1]=pos[s],[x2,y2,r2]=pos[r];
  const dy=p&&cur==="agent"?{q:-.55,k:0,v:.55}[p]*r2:0,a=x1+r1,b=x2-r2*(dy?.83:1),y=y2+dy,g=Math.max(14,(b-a)*.45);
  if(cur==="simple"&&s==="input"&&r==="m3")return `M${x1} ${y1-r1}C${x1} 8 ${x2-W*.12} -6 ${x2} ${y2-r2}`;
  if(cur==="simple"&&s==="input"&&r==="logits")return `M${x1} ${y1+r1}C${x1} ${H+8} ${x2} ${H+8} ${x2} ${y2+r2}`;
  return `M${a.toFixed(1)} ${y1}C${(a+g).toFixed(1)} ${y1} ${(b-g).toFixed(1)} ${y.toFixed(1)} ${b.toFixed(1)} ${y.toFixed(1)}`}
function sprite(n,on,still){const [x,y,r]=pos[n],m=n[0]==="m",k=r/19*(cur==="agent"&&!on?.66:1),lab=m?"MLP":cur==="simple"?`H${+n.slice(4)+1}`:"";
  const body=m?`<rect class="body" x="-19" y="-19" width="38" height="38" rx="3"/>`:`<circle class="body" r="19"/>`;
  return `<g class="n${m?" mlp":""}${on?"":" off"}" data-n="${n}" transform="translate(${x.toFixed(1)} ${y}) scale(${k.toFixed(3)})" ${still?"":`tabindex="0" role="button" aria-pressed="${on}" aria-label="${esc(name(n))}"`}><g class="face">${body}${lab?`<text class="lab" y="4">${lab}</text>`:""}</g></g>`}
const io=()=>["input","logits"].map((n)=>{const [x,y,r]=pos[n],small=r<20;return `<g class="io" transform="translate(${x} ${y})"><rect x="${-r}" y="${small?-30:-r}" width="${2*r}" height="${small?60:2*r}" rx="3"/><text y="5"${small?' transform="rotate(-90)"':""} style="font-size:${small?12:13}px">${n==="input"?"In":"Out"}</text></g>`}).join("");
const layers=()=>cur==="agent"?range8.map((l)=>`<text x="${pos[`a${l}.h0`][0]}" y="18" text-anchor="middle">${W<600?"L"+(l+1):"Layer "+(l+1)}</text>`).join(""):"";
function draw(cut=[],pop){layout();const b=B[cur],live=parts(b.on);$("svg").classList.remove("still");
  $("svg").innerHTML=layers()+b.edges.map((e)=>{const d=curve(e);return `<path class="hit" d="${d}" data-e="${esc(e)}" tabindex="0" role="button" aria-pressed="${b.on.has(e)}" aria-label="${esc(wireName(e))}"/><path class="w${b.on.has(e)?"":" off"}" d="${d}"/>`}).join("")
    +cut.map((e)=>`<path class="cut" d="${curve(e)}" pathLength="100" stroke-dasharray="50 100"/>`).join("")+io()+b.nodes.map((n)=>sprite(n,live.has(n),cur==="agent"&&!FINAL.has(n))).join("");
  if(pop)$("svg").querySelector(`[data-n="${pop}"]`)?.classList.add("pop");
  $("undo").disabled=!b.undo.length;$("reset").disabled=b.on.size===b.edges.length;$("tip").textContent=""}

/* ---------- grading: a few workers share the test inputs ---------- */
function workerMain(){let run={},engines={},id=0;
  onmessage=({data:m})=>{if(m.data){engines[m.board]=makeEngine(m.data);return}id=m.id;const E=engines[m.board],f=E.compile(m.edges);let r=m.w,ok=0,done=0,wrong=[];
    const go=()=>{if(id!==m.id)return;const t=performance.now();
      while(r<E.N&&performance.now()-t<60){const a=f(r);if(a===E.y(r))ok++;else if(wrong.length<2)wrong.push([r,E.x(r),a,E.y(r)]);done++;r+=m.of}
      postMessage({id:m.id,w:m.w,ok,done,wrong,end:r>=E.N});if(r<E.N)setTimeout(go)};go()}}
const CREW=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||4)-1));
async function pool(k){return pools[k]||(pools[k]=(async()=>{
  const data=await(await fetch(`data/${k}.json`)).json(),url=URL.createObjectURL(new Blob([makeEngine.toString()+"\n("+workerMain+")()"],{type:"text/javascript"}));
  const ws=seq(CREW).map(()=>{const w=new Worker(url);w.postMessage({board:k,data});return w});
  return {ws,data}})().catch((e)=>{delete pools[k];throw e}))}
async function grade(){const k=cur,b=B[k],id=++jobs,edges=[...b.on].sort(),key=edges.join();res=null;show(null);
  if(b.cache[key]){res=b.cache[key];show(res);return}
  let p;try{p=await pool(k)}catch{$("say").textContent="The model didn't load. Reload the page to try again.";return}
  if(id!==jobs)return;const got=[];
  p.ws.forEach((w,i)=>{w.onmessage=({data:m})=>{if(m.id!==jobs||replay)return;got[m.w]=m;const g=got.filter(Boolean),sum=(f)=>g.reduce((a,x)=>a+f(x),0);
    const r={ok:sum((x)=>x.ok),n:sum((x)=>x.done),end:g.length===CREW&&g.every((x)=>x.end),wrong:g.flatMap((x)=>x.wrong).sort((a,c)=>a[0]-c[0]).slice(0,2)};
    if(r.end)b.cache[key]=r;show(r)};w.postMessage({id,board:k,edges,w:i,of:CREW})})}

/* ---------- numbers ---------- */
const pct=(v)=>(v>=.99995?"100":(Math.floor(v*1000)/10).toFixed(1))+"%";
function stats(b,n,e,acc,sub){const sp=spars(b,n,e),pass=acc==null||acc>.9,none=acc==null;
  $("acc").textContent=none?"…":pct(acc);$("accbar").style.width=(none?0:acc*100)+"%";$("s-acc").className=none||pass?"":"fail";$("accsub").textContent=sub;
  $("sp").textContent=sp.toFixed(3);$("spbar").style.width=sp*100+"%";$("spsub").textContent=`${n} of ${b.N[0]} parts and ${e.toLocaleString("en-US")} of ${b.N[1].toLocaleString("en-US")} wires on`;
  const sc=pass?sp:0;$("sc").textContent=none?"…":sc.toFixed(3);$("scbar").style.width=(none?0:sc*100)+"%";$("s-sc").className=none||pass?"":"fail";
  $("best").style.left=(b.best||.8504)*100+"%";$("scsub").textContent=b.bestText;return {sp,sc,pass}}
function show(r){const b=B[cur],n=parts(b.on).size,e=b.on.size,acc=r&&r.n?r.ok/r.n:null,say=$("say");
  const {sc}=stats(b,n,e,acc,!r?"checking…":r.end?`of ${r.n} test inputs right, needs over 90%`:`checked ${r.n} so far`);
  misses(r);say.className="";
  if(!r){if(!say.textContent)say.textContent=" ";return}
  if(!r.end)return;
  if(acc<=.9){say.className="lose";say.textContent="Accuracy is at or below 90%, so the score is 0. Undo, or switch something back on.";return}
  if(cur==="agent"){say.textContent=b.on.size===b.edges.length?"This is the circuit Fable 5.2 handed in. Can you cut one more wire?":sc>.8504?"Still above 90%, and smaller than the circuit Fable 5.2 handed in.":"Still above 90%.";return}
  const top=Math.max(b.mine||0,r.end?sc:0),better=r.end&&b.mine&&sc>b.mine+1e-9;if(r.end)b.mine=top;
  if(sc>=b.best-.0001){say.className="win";say.textContent="This matches the best score any agent got on this problem."}
  else if(e===b.edges.length)say.textContent="It passes, but nothing is switched off yet.";
  else if(better){say.className="win";say.textContent=`New best: ${sc.toFixed(3)}.`}
  else if(say.textContent.indexOf("New best"))say.textContent=`Still above 90%. Your best so far is ${(b.mine||sc).toFixed(3)}.`}
function misses(r){const box=$("miss");$("misses").hidden=false;
  if(!r)return;
  if(!r.wrong.length){box.innerHTML=`<p>${r.end?`Nothing. All ${r.n} are right.`:"No mistakes so far…"}</p>`;return}
  const line=(s,f)=>[...s].map((c,i)=>`<span class="${f?f(i):""}">${esc(c)}</span>`).join("");
  box.innerHTML=r.wrong.map(([,x,a,y])=>`<dl><dt>Input</dt><dd>${line(x)}</dd><dt>It said</dt><dd>${line(a,(i)=>a[i]!==y[i]?"x":"")}</dd><dt>Right</dt><dd>${line(y,(i)=>a[i]!==y[i]?"v":"")}</dd></dl>`).join("")}

/* ---------- replay ---------- */
const pairs=(heads)=>{const a=["input",...heads],o=[];for(const s of a)for(const r of [...heads,"logits"])if(s==="input"||r==="logits"||+s[1]<+r[1])if(!(s==="input"&&r==="logits"))o.push(`${s}->${r}`);return o};
function drawStep(i,flash){layout();const s=steps[i],prev=steps[i-1],live=new Set(s.heads),tries=s.tries||[];
  const kind=(q)=>Array.isArray(q.edges)?q.edges:null,es=kind(s);$("svg").classList.add("still");
  const many=es?es.length:0,list=es||pairs(s.heads),wid=es?(many>150?1:1.6):1,op=es?(many>150?.4:.8):Math.max(.06,Math.min(.5,14/s.heads.length**1.4));
  let html=layers()+`<path class="bulk" d="${list.map(curve).join("")}" stroke-width="${wid}" opacity="${op}"/>`;
  if(flash&&prev){const a=kind(prev);if(a&&es){const now=new Set(es),was=new Set(a),out=a.filter((e)=>!now.has(e)),inn=es.filter((e)=>!was.has(e));
      html+=`<path class="gone" d="${out.map(curve).join("")}"/><path class="gone back" d="${inn.map(curve).join("")}"/>`}
    else{const gone=prev.heads.filter((h)=>!live.has(h)).slice(0,6);html+=`<path class="gone" d="${pairs(prev.heads).filter((e)=>ends(e).some((n)=>gone.includes(n))).map(curve).join("")}"/>`}}
  html+=io()+B.agent.nodes.map((n)=>sprite(n,live.has(n),true)).join("");
  for(const f of s.focus||[])if(pos[f])html+=`<circle class="ring" cx="${pos[f][0]}" cy="${pos[f][1]}" r="${pos[f][2]+5}"/>`;
  html+=tries.filter((t)=>pos[t.head]).map((t)=>{const [x,y,r]=pos[t.head],ok=t.acc>.9;return `<g class="badge${ok?"":" no"}" transform="translate(${x} ${y+r+3})"><rect x="-17" y="-8" width="34" height="16" rx="3"/><text y="4">${Math.round(t.acc*100)}%</text></g>`}).join("");
  // the previous step's picture stays on top and fades out, so heads and wires change smoothly (faster on quick steps)
  const old=flash&&prev?[...$("svg").children].filter((e)=>!e.matches(".xfade,.gone")).map((e)=>e.outerHTML.replace(/ pop(?=")/g,"")).join(""):"";
  $("svg").innerHTML=html+(old?`<g class="xfade" style="animation-duration:${Math.min(SLOW*700,hold(prev))}ms">${old}</g>`:"");
  if(flash&&prev)for(const h of s.heads)if(!prev.heads.includes(h))$("svg").querySelector(`[data-n="${h}"]`).classList.add("pop");
  stats(B.agent,s.heads.length,s.n_edges,s.acc,s.acc_note||(s.acc==null?"not measured at this step":"measured by the agent"));
  const say=(t)=>(t||"").replace(/a(\d)\.h(\d)/g,(m)=>name(m));$("cap").textContent=say(s.title);$("note").textContent=say(s.note).replace(/^h/,"H");$("tip").textContent=`${s.clock} into the run`+(tries.length?" · labels show accuracy without that head":"")+(tries.length?"":s.edges?s.edges_source==="rerun"?" · wires from rerunning the agent's script":"":" · its log kept only the wire count here, so every possible link is drawn faintly");$("scrub").value=i;trace(i)}
function trace(i){const t=$("trace"),w=t.clientWidth,h=84,top=64,X=(k)=>6+k/(steps.length-1)*(w-12),lg=(n)=>Math.log(n-7),Y=(n)=>8+(lg(top)-lg(n))/(lg(top)-lg(9))*(h-20);
  t.setAttribute("viewBox",`0 0 ${w} ${h}`);let d=`M${X(0)} ${Y(steps[0].heads.length)}`,up="";
  steps.forEach((s,k)=>{if(!k)return;const a=Y(steps[k-1].heads.length),b=Y(s.heads.length);d+=`H${X(k)}V${b}`;if(b<a)up+=`M${X(k)} ${a}V${b}`});
  t.innerHTML=`<path d="${d}"/><path class="up" d="${up}"/><circle cx="${X(i)}" cy="${Y(steps[i].heads.length)}" r="5"/><text x="${w-6}" y="12" text-anchor="end">heads left: ${steps[i].heads.length}</text>`}
const SLOW=1.5;   // replay pace: 1.5x the original
const hold=(s)=>SLOW*(s.ms||(s.kind==="drop"&&s.heads.length>=20?260:s.kind==="try"||s.kind==="reject"||s.kind==="back"?3400:2300));
function tick(){clearTimeout(timer);if(!replay?.on)return;timer=setTimeout(()=>{if(at>=steps.length-1){setPlay(false);return}drawStep(++at,true);tick()},hold(steps[at]))}
function setPlay(on){replay.on=on;const end=at>=steps.length-1;$("play").textContent=on?"Pause":end?"Play again":"Play";$("big").hidden=on||at>0;$("done").textContent=end?"Try snipping it yourself":"Skip to the end";tick()}
const panel=(on)=>{for(const i of ["tools","misses","say"])$(i).hidden=on;$("replay").hidden=!on;if(!on)$("big").hidden=true};
function openReplay(go){jobs++;replay={on:go};at=0;panel(true);$("scrub").max=steps.length-1;drawStep(0);setPlay(go)}
function leaveReplay(){clearTimeout(timer);replay=null;panel(false)}
async function finish(){leaveReplay();$("say").textContent="";$("miss").textContent="";$("watch").hidden=!steps.length;draw();show(null);const id=++jobs;let p; // the finished circuit, yours to snip
  try{p=await pool("agent")}catch{$("say").textContent="The model didn't load. Reload the page to try again.";return}
  if(id!==jobs)return;const b=B.agent;if(!b.edges.length){b.edges=p.data.edges;b.on=new Set(b.edges);FINAL=parts(b.on)}if(b.on.size<b.edges.length){b.undo.push(b.on);b.on=new Set(b.edges)}draw();grade()}
const jump=(i)=>{at=Math.max(0,Math.min(steps.length-1,i));drawStep(at,true);setPlay(false)};

/* ---------- controls ---------- */
const story=fetch("data/replay.json").then((r)=>r.json()).then((d)=>{steps=d.steps}).catch(()=>{}); // without it the agent's board opens on the finished circuit
async function open(k){leaveReplay();jobs++;cur=k;for(const j in B)$("tab-"+j).setAttribute("aria-selected",j===k);
  $("intro").textContent=INTRO[k];$("task").innerHTML=B[k].task;$("nudge").hidden=k!=="simple"||B.simple.moves<8;$("say").textContent="";$("miss").textContent="";$("watch").hidden=true;
  if(k==="simple"){draw();grade();return}
  await story;if(cur!==k)return;steps.length?openReplay(false):finish()}
$("tab-simple").onclick=()=>open("simple");$("tab-agent").onclick=()=>open("agent");
const act=(t)=>{const n=t.closest?.("[data-n]"),e=t.closest?.("[data-e]"),k=n?.dataset.n||e?.dataset.e;if(replay||!k)return;if(n&&!n.hasAttribute("tabindex"))return;n?toggleNode(k):toggleEdge(k);
  return [...$("svg").querySelectorAll("[data-n],[data-e]")].find((x)=>(x.dataset.n||x.dataset.e)===k)};
$("svg").addEventListener("click",(v)=>act(v.target));
$("svg").addEventListener("keydown",(v)=>{if(v.key==="Enter"||v.key===" "){v.preventDefault();act(v.target)?.focus()}});
const tip=(v)=>{if(replay)return;const t=v.target,n=t.closest?.("[data-n]"),e=t.dataset?.e;$("tip").textContent=n?name(n.dataset.n).replace(/^./,(c)=>c.toUpperCase())+(n.classList.contains("off")?n.hasAttribute("tabindex")?": off. Click to switch it back on":": off":": click to switch it off"):e?wireName(e):""};
$("svg").addEventListener("pointerover",tip);$("svg").addEventListener("focusin",tip);
$("undo").onclick=()=>{const b=B[cur];if(!b.undo.length)return;b.on=b.undo.pop();draw();grade()};
$("reset").onclick=()=>{const b=B[cur];b.undo.push(new Set(b.on));b.on=new Set(b.edges);draw();grade()};
$("watch").onclick=()=>openReplay(true);$("big").onclick=()=>{setPlay(true);$("play").focus({preventScroll:true})};$("go").onclick=()=>open("agent");$("done").onclick=finish;$("prev").onclick=()=>jump(at-1);$("next").onclick=()=>jump(at+1);$("scrub").oninput=(v)=>jump(+v.target.value);
$("play").onclick=()=>{if(!replay.on&&at>=steps.length-1){at=0;drawStep(0)}setPlay(!replay.on)};
let lastW=0;const ro=new ResizeObserver(()=>{const w=$("board").clientWidth;if(w===lastW)return;lastW=w;replay?drawStep(at):draw()});ro.observe($("board"));
open("simple");
}
