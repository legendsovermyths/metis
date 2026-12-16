"""Renders out_discovery/tree.json as a self-contained out_discovery/tree.html."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out_discovery"

HTML = r"""<!doctype html><html><head><meta charset="utf-8"><title>Discovery tree</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<style>
:root{--rough:#6b6b66;--observation:#2b5fb4;--conclusion:#2f7a3e;--idea:#b7791f;--line:#e2e0d8}
*{box-sizing:border-box}body{margin:0;font:15px/1.55 -apple-system,Segoe UI,sans-serif;background:#faf9f6;color:#1d1d1b}
header{padding:10px 20px;border-bottom:1px solid var(--line);display:flex;gap:16px;align-items:center;position:sticky;top:0;background:#faf9f6;z-index:3}
header button{border:0;background:none;padding:5px 10px;border-radius:6px;cursor:pointer;font:inherit;color:#6b6b66}header button.on{background:#1d1d1b;color:#fff}
.legend span{display:inline-block;margin-right:12px;font-size:13px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:middle}
.wrap{display:grid;grid-template-columns:1fr 420px;gap:16px;padding:16px 20px}
#graph{position:relative;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;height:calc(100vh - 90px)}
.n{position:absolute;width:210px;height:74px;overflow:hidden;border:1.5px solid;border-left-width:6px;border-radius:7px;background:#fff;padding:5px 8px;font-size:12px;line-height:1.3;cursor:pointer}
.n b{margin-right:4px}.n.sel{outline:3px solid #1d1d1b}
.side{position:sticky;top:70px;max-height:calc(100vh - 90px);overflow:auto}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 18px;margin-bottom:12px}
.k{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#6b6b66;margin-top:10px}
.chip{display:inline-block;border:1px solid var(--line);border-radius:20px;padding:0 8px;margin:2px;font-size:12px;cursor:pointer}
.read{max-width:820px;margin:16px auto;padding:0 20px}.read .card{border-left:6px solid}
.bad{background:#fdecea;border:1px solid #f3b8b1;color:#8a2a20}
</style></head><body>
<header><b>Discovery tree</b><span><button id="b-tree" class="on" onclick="view('tree')">Tree</button><button id="b-read" onclick="view('read')">Read in order</button><button id="b-lesson" onclick="view('lesson')">Lesson</button><button id="b-prod" onclick="view('prod')">Prod</button></span>
<span class="legend"><span><i style="background:var(--rough)"></i>rough</span><span><i style="background:var(--observation)"></i>observation</span><span><i style="background:var(--conclusion)"></i>conclusion</span><span><i style="background:var(--idea)"></i>idea</span></span>
<span id="stats" class="legend"></span></header>
<div id="main"></div>
<script>
const T=__DATA__;const N=T.nodes;const by=Object.fromEntries(N.map(n=>[n.id,n]));
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function md(text){const m=[];let t=String(text??"");
 t=t.replace(/\$\$([\s\S]+?)\$\$/g,(a,x)=>{m.push([x,1]);return`@@M${m.length-1}@@`});
 t=t.replace(/(^|[^\\])\$([^\$\n]+?)\$/g,(a,p,x)=>{m.push([x,0]);return`${p}@@M${m.length-1}@@`});
 return marked.parse(t).replace(/@@M(\d+)@@/g,(a,i)=>{try{return katex.renderToString(m[i][0],{displayMode:!!m[i][1],throwOnError:false})}catch(e){return esc(m[i][0])}})}
const srcs=n=>[].concat(n.from||[]).filter(x=>x!=="problem");
const META=new Set(["id","kind","from"]);
const fields=n=>Object.entries(n).filter(([k,v])=>!META.has(k)&&typeof v==="string"&&v.trim());
const head=n=>{const f=fields(n);const w=f.find(([k])=>k!=="work"&&k!=="why");return (w||f[0]||["",""])[1]};
const col=k=>`var(--${k})`;
const chip=id=>`<span class="chip" style="border-color:${col(by[id]?.kind)}" onclick="pick('${id}')">${esc(id)}</span>`;
function detail(n){if(!n)return`<div class="card">Click a node.</div>`;
 const kids=N.filter(m=>srcs(m).includes(n.id));
 const f=fields(n);
 return`<div class="card" style="border-left:6px solid ${col(n.kind)}"><h3 style="margin:0">${n.id} <span style="color:${col(n.kind)};font-size:13px">${n.kind}</span></h3>
 ${f.map(([k,v])=>`<div class="k">${k}</div>${md(v)}`).join("")}
 <div class="k">From</div>${[].concat(n.from||[]).map(x=>x==="problem"?"the problem":chip(x)).join(" ")}
 <div class="k">Leads to</div>${kids.map(m=>chip(m.id)).join("")||"<span style='color:#999'>nothing</span>"}</div>`}
let sel=null;
function pick(id){sel=id;document.querySelector(".side")&&(document.querySelector(".side").innerHTML=detail(by[id]));document.querySelectorAll(".n").forEach(e=>e.classList.toggle("sel",e.dataset.id===id))}
function tree(){
 const depth={};N.forEach(n=>{const s=srcs(n).filter(x=>depth[x]!==undefined);depth[n.id]=s.length?1+Math.max(...s.map(x=>depth[x])):0});
 const rows={};N.forEach(n=>(rows[depth[n.id]]??=[]).push(n));
 const W=210,H=74,GX=26,GY=60,pos={};
 Object.entries(rows).forEach(([d,l])=>l.forEach((n,k)=>pos[n.id]={x:20+k*(W+GX),y:20+d*(H+GY)}));
 const mx=Math.max(...Object.values(pos).map(p=>p.x))+W+40,my=Math.max(...Object.values(pos).map(p=>p.y))+H+40;
 let svg=`<svg width="${mx}" height="${my}" style="position:absolute;left:0;top:0">`;
 N.forEach(n=>srcs(n).filter(s=>pos[s]).forEach(s=>{const a=pos[s],b=pos[n.id];const x1=a.x+W/2,y1=a.y+H,x2=b.x+W/2,y2=b.y,m=(y1+y2)/2;
  svg+=`<path d="M${x1},${y1} C${x1},${m} ${x2},${m} ${x2},${y2}" fill="none" stroke="#bbb" stroke-width="1.3"/>`}));
 N.filter(n=>[].concat(n.from||[]).includes("problem")).forEach(n=>{const b=pos[n.id];svg+=`<text x="${b.x+4}" y="${b.y-6}" font-size="11" fill="#999">from problem</text>`});
 svg+="</svg>";
 return`<div class="wrap"><div id="graph">${svg}${N.map(n=>`<div class="n" data-id="${n.id}" onclick="pick('${n.id}')" style="left:${pos[n.id].x}px;top:${pos[n.id].y}px;border-color:${col(n.kind)}"><b>${n.id}</b>${esc(head(n).slice(0,130))}</div>`).join("")}</div><div class="side">${detail(by[sel])}</div></div>`}
function read(){return`<div class="read">${N.map(n=>detail(n)).join("")}</div>`}
function lesson(){const L=T.lesson;if(!L)return`<div class="read"><div class="card">No lesson yet. Run narrate_discovery.py.</div></div>`;
 return`<div class="read"><div class="card small">Order: ${L.order.map(chip).join(" → ")}</div>${L.steps.map((s,i)=>{const n=by[s.node];return`<div class="card" style="border-left:6px solid ${col(n?.kind)}">
 <div style="font-size:13px;color:#6b6b66">${i} · ${chip(s.node)} ${esc(n?.kind)}</div><h3 style="margin:4px 0">${esc(s.title)}</h3>${md(s.delivery)}
 <div style="background:#f3f1ea;border-left:3px solid #1d1d1b;padding:6px 10px;font-size:13px;margin-top:8px"><b>Board:</b> ${esc(s.board)}</div></div>`}).join("")}</div>`}
function prod(){const P=T.prod||[];return`<div class="read">${P.map(c=>`<div class="card" style="border-left:6px solid #ccc"><div style="font-size:13px;color:#6b6b66">Prod step ${c.step}</div><h3 style="margin:4px 0">${esc(c.title)}</h3>${md(c.dialogue)}</div>`).join("")}</div>`}
function view(v){["tree","read","lesson","prod"].forEach(k=>document.getElementById("b-"+k).classList.toggle("on",v===k));
 document.getElementById("main").innerHTML=(T.shape_problems?.length?`<div class="card bad" style="margin:16px 20px 0"><b>Shape problems:</b> ${T.shape_problems.map(esc).join(" · ")}</div>`:"")+({tree,read,lesson,prod}[v])();if(sel&&v==="tree")pick(sel)}
const c={};N.forEach(n=>c[n.kind]=(c[n.kind]||0)+1);
document.getElementById("stats").innerHTML=`<span>${N.length} nodes: ${Object.entries(c).map(([k,v])=>`${v} ${k}`).join(", ")}</span>`;
view("tree");
</script></body></html>"""


def build(name="discovery"):
    tree = json.loads((OUT / f"{name}.json").read_text())
    lesson = OUT / f"{name}.lesson.json"
    if lesson.exists():
        tree["lesson"] = json.loads(lesson.read_text())
    prod = HERE / "input" / "prod_dialogues.json"
    if prod.exists():
        tree["prod"] = json.loads(prod.read_text())
    data = json.dumps(tree, ensure_ascii=False).replace("</", "<\\/")
    (OUT / f"{name}.html").write_text(HTML.replace("__DATA__", data))
    print(f"wrote {OUT / f'{name}.html'}")


if __name__ == "__main__":
    import sys
    build(sys.argv[1] if len(sys.argv) > 1 else "discovery")
