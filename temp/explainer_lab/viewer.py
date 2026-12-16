"""Builds out/viewer.html from whatever stage outputs exist. Run: python3 viewer.py"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
STAGES = ["decompose", "lens", "lens_pick", "skeleton", "argument", "critique", "narrate", "skeptic", "revise"]


def load(p):
    return json.loads(p.read_text()) if p.exists() else None


data = {s: load(OUT / f"{s}.json") for s in STAGES}
data["input"] = (HERE / "input" / "problem.md").read_text()
data["prod"] = load(HERE / "input" / "prod_dialogues.json")
payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")

HTML = r"""<!doctype html>
<html><head><meta charset="utf-8"><title>Explainer lab</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<style>
:root{--bg:#faf9f6;--ink:#1d1d1b;--mute:#6b6b66;--line:#e2e0d8;--card:#fff;--crux:#b4362b;--leap:#b7791f;--ok:#2f7a3e;--bad:#b4362b;--acc:#2b5fb4}
*{box-sizing:border-box}body{margin:0;font:15px/1.6 -apple-system,Segoe UI,sans-serif;background:var(--bg);color:var(--ink)}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 24px;display:flex;gap:18px;align-items:center;z-index:5}
header b{font-size:16px}nav button{border:0;background:none;padding:6px 10px;border-radius:6px;cursor:pointer;color:var(--mute);font:inherit}
nav button.on{background:var(--ink);color:#fff}
main{padding:20px 24px;max-width:1400px;margin:0 auto}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px 20px;margin-bottom:14px}
.muted{color:var(--mute)}.small{font-size:13px}
.chip{display:inline-block;border:1px solid var(--line);border-radius:20px;padding:1px 9px;margin:2px 4px 2px 0;font-size:12px;cursor:pointer;background:#fff}
.chip.crux{border-color:var(--crux);color:var(--crux)}.chip.leap{border-color:var(--leap);color:var(--leap)}
.badge{display:inline-block;padding:0 8px;border-radius:4px;font-size:12px;font-weight:600;color:#fff}
.b-ok{background:var(--ok)}.b-bad{background:var(--bad)}.b-mid{background:var(--leap)}.b-n{background:#888}
.board{background:#f3f1ea;border-left:3px solid var(--ink);padding:8px 12px;font-size:13px;margin-top:10px}
.split{display:grid;grid-template-columns:1fr 380px;gap:18px;align-items:start}
.side{position:sticky;top:70px;max-height:calc(100vh - 90px);overflow:auto}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
pre{background:#f3f1ea;padding:10px;border-radius:6px;overflow:auto;font-size:12px;white-space:pre-wrap}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid var(--line);padding:6px 8px;vertical-align:top;text-align:left;font-size:13px}
#graph{position:relative;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;height:calc(100vh - 120px)}
.gnode{position:absolute;width:250px;border:1.5px solid #bbb;border-radius:8px;background:#fff;padding:6px 8px;font-size:12px;line-height:1.35;cursor:pointer}
.gnode.crux{border-color:var(--crux);box-shadow:0 0 0 2px #b4362b22}.gnode.leap{border-style:dashed;border-color:var(--leap)}
.gnode.hidden{border-style:dashed}.gnode.sel{outline:3px solid var(--acc)}
.gnode .id{font-weight:700;margin-right:4px}
.k{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--mute);margin-top:10px}
h2{margin:6px 0 10px;font-size:18px}h3{margin:4px 0 6px;font-size:16px}
.stepq{font-size:13px;color:var(--mute)}
.md p{margin:.5em 0}.md code{background:#f3f1ea;padding:0 3px;border-radius:3px}
.issue{border-left:3px solid var(--leap);padding:4px 10px;margin:6px 0;font-size:13px}
</style></head><body>
<header><b>Explainer lab</b><nav id="tabs"></nav></header>
<main id="main"></main>
<script>
const D = __DATA__;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function md(text){
  const math=[]; let t=String(text??"");
  t=t.replace(/\$\$([\s\S]+?)\$\$/g,(m,x)=>{math.push([x,true]);return `@@M${math.length-1}@@`});
  t=t.replace(/(^|[^\\])\$([^\$\n]+?)\$/g,(m,p,x)=>{math.push([x,false]);return `${p}@@M${math.length-1}@@`});
  let h=marked.parse(t);
  h=h.replace(/@@M(\d+)@@/g,(m,i)=>{const [x,d]=math[i];try{return katex.renderToString(x,{displayMode:d,throwOnError:false})}catch(e){return esc(x)}});
  return `<div class="md">${h}</div>`;
}
let round = null; // null = final graph
const rounds = () => D.critique?.rounds || [];
const nodes = () => round===null ? (D.critique?.final || D.argument?.nodes || []) : rounds()[round].nodes;
const nodeById = id => nodes().find(n=>n.id===id);
const steps = () => D.revise?.steps || D.narrate?.steps || [];
const stepOf = id => steps().findIndex(s=>s.node===id);
const tag = n => n?.is_crux?"crux":n?.is_leap?"leap":"";
function chip(id){const n=nodeById(id);return `<span class="chip ${tag(n)}" onclick="showNode('${id}')">${esc(id)}${n?.is_crux?" · crux":n?.is_leap?" · leap":""}</span>`}
function trig(n){const f=n.trigger?.from;return f&&f!=="problem"?`from ${chip(f)}`:`<span class="small muted">from the problem</span>`}
function five(n){
  return `<div class="k">Trigger ${trig(n)}</div>${md(n.trigger?.question)}
  <div class="k">Claim</div>${md(n.claim)}
  <div class="k">Argument</div>${md(n.argument)}
  <div class="k">Necessity</div>${md(n.necessity)}
  <div class="k">Payoff</div>${md(n.payoff)}
  ${n.is_leap?`<div class="k">Leap hook</div>${md(n.leap_hook)}`:""}`;
}
function nodeDetail(n){
  if(!n) return `<p class="muted">Click a node.</p>`;
  const raises=nodes().filter(m=>m.trigger?.from===n.id).map(m=>chip(m.id)).join("")||"<span class='muted small'>no later node</span>";
  const st=stepOf(n.id);
  return `<h3>${n.id} ${n.is_crux?'<span class="badge b-bad">crux</span>':''} ${n.is_leap?'<span class="badge b-mid">leap</span>':''}</h3>${five(n)}
  <div class="k">Payoff raises</div>${raises}
  <div class="k">Uses</div>${(n.uses||[]).map(chip).join("")||"<span class='muted small'>nothing</span>"}
  <div class="k">Claims covered</div><span class="small">${(n.source_claims||[]).join(", ")}</span>
  <div class="k">Taught in</div>${st>=0?`<span class="chip" onclick="go('explanation',${st})">step ${st}</span>`:"<span class='muted small'>no step</span>"}`;
}
let selNode=null;
function showNode(id){selNode=id;const el=$("#side");if(el)el.innerHTML=`<div class="card">${nodeDetail(nodeById(id))}</div>`;
  document.querySelectorAll(".gnode").forEach(g=>g.classList.toggle("sel",g.dataset.id===id));
  if(!el)go("map",id);}
function roundPicker(tab){if(!rounds().length)return"";
  return `<span class="small muted">graph version: </span>${rounds().map((r,i)=>`<button class="chip" style="${round===i?'background:#1d1d1b;color:#fff':''}" onclick="round=${i};go('${tab}')">round ${i+1} (${r.review.issues.length} issues)</button>`).join("")}
  <button class="chip" style="${round===null?'background:#1d1d1b;color:#fff':''}" onclick="round=null;go('${tab}')">final</button>`}
const side=()=>`<div class="side" id="side"><div class="card">${nodeDetail(nodeById(selNode))}</div></div>`;

const TABS={
 explanation(){round=null;const ch=steps();if(!ch.length)return none("narrate");
  const c=D.critique;
  return `<div class="split"><div>
  <div class="card"><h2>${esc(D.lens_pick?.chosen||"")}</h2><div class="muted small">${ch.length} steps · ${nodes().length} nodes ·
   argument ${c?.passed?'<span class="badge b-ok">passed review</span>':'<span class="badge b-bad">did not pass review</span>'} after ${c?.rounds.length} round(s) ·
   ${D.revise?`${ch.filter(s=>s.revised).length} steps revised after skeptic`:"not revised yet"}</div></div>
  ${ch.map((s,i)=>`<div class="card" id="step-${i}">
   <div class="stepq">Step ${i} · ${chip(s.node)}</div><h3>${esc(s.title)}</h3>
   ${md(s.dialogue)}<div class="board"><b>Board:</b> ${esc(s.board)}</div>
   ${s.revised?`<details style="margin-top:8px"><summary class="small muted">Revised for ${s.issues.length} skeptic issue(s). Show the original.</summary>
     ${s.issues.map(x=>`<div class="issue"><b>${esc(x.type)}</b>: “${esc(x.quote)}”<br>${esc(x.question)}</div>`).join("")}
     <div class="card" style="background:#fbfaf7">${md(s.original.dialogue)}</div></details>`:""}
  </div>`).join("")}</div>${side()}</div>`},

 map(){if(!nodes().length)return none("argument");
  return `<div class="split"><div><div class="small" style="margin-bottom:6px">${roundPicker("map")}</div>
  <div class="small muted" style="margin-bottom:6px"><span style="color:var(--acc)">━ blue</span>: payoff raises the next trigger · <span>┄ grey</span>: argument uses · red border = crux · dashed amber = leap</div>
  <div id="graph"></div></div>${side()}</div>`},

 argument(){if(!nodes().length)return none("argument");
  return `<div class="small" style="margin-bottom:10px">${roundPicker("argument")}</div>`+
  nodes().map(n=>`<div class="card ${tag(n)}" style="${n.is_crux?'border-color:var(--crux)':n.is_leap?'border:1.5px dashed var(--leap)':''}">
   <h3>${chip(n.id)} ${esc(n.claim)}</h3><div class="two"><div>
   <div class="k">Trigger ${trig(n)}</div>${md(n.trigger?.question)}<div class="k">Argument</div>${md(n.argument)}</div>
   <div><div class="k">Necessity</div>${md(n.necessity)}<div class="k">Payoff</div>${md(n.payoff)}
   ${n.is_leap?`<div class="k">Leap hook</div>${md(n.leap_hook)}`:""}<div class="k">Uses / claims</div><span class="small">${(n.uses||[]).join(", ")||"—"} / ${(n.source_claims||[]).join(", ")}</span></div></div></div>`).join("")},

 review(){const r=rounds();if(!r.length)return none("critique");
  return r.map((x,i)=>`<div class="card"><h3>Round ${i+1} <span class="badge ${x.review.pass?'b-ok':'b-bad'}">${x.review.pass?'pass':'fail'}</span>
   <span class="small muted">${x.review.issues.length} issues · ${x.review.issues.filter(y=>y.severity==="major").length} major · reviewed ${x.nodes.length} nodes${x.action?` · then ${esc(x.action)}`:''}</span></h3>
   <table><tr><th>node</th><th>type</th><th>sev</th><th>problem</th><th>fix</th></tr>${x.review.issues.map(y=>`<tr><td>${esc(y.node)}</td><td>${esc(y.type)}</td>
   <td><span class="badge ${y.severity==='major'?'b-bad':'b-n'}">${esc(y.severity)}</span></td><td>${esc(y.problem)}</td><td class="muted">${esc(y.fix)}</td></tr>`).join("")}</table>
   ${(x.ignored||[]).length?`<div class="k">Ignored by the fixer</div>${x.ignored.map(g=>`<div class="issue">${esc(g.issue)}<br><span class="muted">${esc(g.why)}</span></div>`).join("")}`:""}</div>`).join("")},

 stories(){const l=D.lens;if(!l)return none("lens");const pick=D.lens_pick;
  return (pick?`<div class="card"><h3>Picked: ${esc(pick.chosen)}</h3>${md(pick.why)}${(pick.others||[]).map(o=>`<div class="small"><b>${esc(o.name)}</b>: ${esc(o.weakness)}</div>`).join("")}</div>`:"")+
  l.lenses.map(x=>`<div class="card" style="${x.name===pick?.chosen?'border:2px solid var(--ink)':''}"><h3>${esc(x.name)}</h3><div class="muted">${esc(x.view)}</div>${md(x.story)}
   <div class="k">Each part of the method in this story</div><table>${x.cases.map(c=>`<tr><td style="width:35%">${md(c.part)}</td><td>${md(c.meaning)}</td></tr>`).join("")}</table>
   <div class="k">Must take back later</div>${(x.retractions||[]).map(r=>`<div class="small">• ${esc(r)}</div>`).join("")||"<span class='small muted'>nothing</span>"}
   <div class="k">Ideas to hold</div>${(x.new_ideas||[]).map(r=>`<div class="small">• ${esc(r)}</div>`).join("")}</div>`).join("")},

 claims(){const d=D.decompose;if(!d)return none("decompose");
  const fin=D.critique?.final||D.argument?.nodes||[];
  return `<div class="card"><h3>Problem in plain words</h3>${md(d.problem_in_plain_words)}<h3>Solution in plain words</h3>${md(d.solution_in_plain_words)}</div>
  <div class="card"><table><tr><th>id</th><th>claim</th><th>kind</th><th>in editorial?</th><th>depends on</th><th>covered by</th></tr>
  ${d.claims.map(c=>{const by=fin.filter(n=>(n.source_claims||[]).includes(c.id));return `<tr><td>${c.id}</td><td>${md(c.text)}</td><td>${c.kind}</td><td>${c.stated?"stated":"<b>hidden</b>"}</td>
   <td>${(c.depends_on||[]).join(", ")}</td><td>${by.map(n=>`<span class="chip" onclick="round=null;showNode('${n.id}')">${n.id}</span>`).join("")||'<span class="badge b-bad">not covered</span>'}</td></tr>`}).join("")}</table></div>`},

 skeptic(){const s=D.skeptic;if(!s)return none("skeptic");
  const by={};s.issues.forEach(i=>(by[i.step]??=[]).push(i));
  return `<div class="card"><h3>Skeptic (before revision)</h3>${md(s.overall)}<div class="small muted">${s.issues.length} issues</div></div>
  ${Object.entries(by).map(([k,v])=>`<div class="card"><div class="stepq">Step ${k}: ${esc((D.narrate?.steps||[])[k]?.title||"")}</div>${v.map(x=>`<div class="issue"><b>${esc(x.type)}</b>: “${esc(x.quote)}”<br>${esc(x.question)}</div>`).join("")}</div>`).join("")}`},

 compare(){const ch=steps();const p=D.prod||[];
  return `<div class="two"><div><h2>Prod (explanation #4)</h2>${p.map(c=>`<div class="card"><div class="stepq">Step ${c.step}</div><h3>${esc(c.title)}</h3>${md(c.dialogue)}</div>`).join("")}</div>
  <div><h2>Lab</h2>${ch.map((c,i)=>`<div class="card"><div class="stepq">Step ${i}</div><h3>${esc(c.title)}</h3>${md(c.dialogue)}</div>`).join("")||none("narrate")}</div></div>`},

 input(){return `<div class="card">${md(D.input)}</div>`},
};
function none(s){return `<div class="card muted">Stage “${s}” has no output yet.</div>`}

function drawGraph(){
  const g=$("#graph");if(!g)return;const ns=nodes();
  const ids=new Set(ns.map(n=>n.id)),idx=Object.fromEntries(ns.map((n,i)=>[n.id,i]));
  const parents=n=>[...new Set([...(n.uses||[]),n.trigger?.from])].filter(x=>ids.has(x)&&idx[x]<idx[n.id]);
  const depth={};ns.forEach(n=>{const p=parents(n);depth[n.id]=p.length?1+Math.max(...p.map(x=>depth[x])):0});
  const cols={};ns.forEach(n=>(cols[depth[n.id]]??=[]).push(n));
  const W=250,H=100,GX=80,GY=20,pos={};
  Object.entries(cols).forEach(([d,list])=>list.forEach((n,k)=>pos[n.id]={x:20+d*(W+GX),y:20+k*(H+GY)}));
  const mx=Math.max(...Object.values(pos).map(p=>p.x))+W+40,my=Math.max(...Object.values(pos).map(p=>p.y))+H+40;
  const edge=(a,b,trigger)=>{const p=pos[a],q=pos[b];const x1=p.x+W,y1=p.y+H/2,x2=q.x,y2=q.y+H/2,m=(x1+x2)/2;
    return `<path d="M${x1},${y1} C${m},${y1} ${m},${y2} ${x2-2},${y2}" fill="none" stroke="${trigger?'#2b5fb4':'#bbb'}" stroke-width="${trigger?2:1.2}" ${trigger?'':'stroke-dasharray="4 3"'} marker-end="url(#${trigger?'ab':'ag'})"/>`};
  let svg=`<svg width="${mx}" height="${my}" style="position:absolute;left:0;top:0"><defs>
   <marker id="ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#bbb"/></marker>
   <marker id="ab" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#2b5fb4"/></marker></defs>`;
  ns.forEach(n=>{const f=n.trigger?.from;(n.uses||[]).filter(u=>ids.has(u)&&u!==f&&pos[u]).forEach(u=>svg+=edge(u,n.id,false));if(ids.has(f))svg+=edge(f,n.id,true)});
  svg+="</svg>";
  const t=s=>{s=String(s);return s.length>140?s.slice(0,137)+"…":s};
  g.innerHTML=svg+ns.map(n=>`<div class="gnode ${tag(n)}" data-id="${n.id}" style="left:${pos[n.id].x}px;top:${pos[n.id].y}px;height:${H}px;overflow:hidden"
    onclick="showNode('${n.id}')"><span class="id">${n.id}</span>${esc(t(n.claim))}</div>`).join("");
}

function go(tab,arg){document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.t===tab));
  $("#main").innerHTML=TABS[tab]();
  if(tab==="map"){drawGraph();if(typeof arg==="string")showNode(arg)}
  if(tab==="explanation"&&typeof arg==="number")$("#step-"+arg)?.scrollIntoView({behavior:"smooth"});
  else window.scrollTo(0,0);}
const names={explanation:"Explanation",map:"Map",argument:"Argument",review:"Review",stories:"Stories",claims:"Claims",skeptic:"Skeptic",compare:"Prod vs lab",input:"Input"};
$("#tabs").innerHTML=Object.entries(names).map(([k,v])=>`<button data-t="${k}" onclick="go('${k}')">${v}</button>`).join("");
go("explanation");
</script></body></html>"""

(OUT / "viewer.html").write_text(HTML.replace("__DATA__", payload))
print(f"wrote {OUT / 'viewer.html'}")
