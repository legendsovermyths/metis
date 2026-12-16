"""Journey probe: textbook chapter -> lessons (one motivating question each) -> a discovery graph per lesson.

  ../explainer_lab/.venv/bin/python journey.py plan     [chapter ...]   chapter -> out/<chapter>/plan.json
  ../explainer_lab/.venv/bin/python journey.py discover [chapter ...]   each lesson -> out/<chapter>/L*.json
  ../explainer_lab/.venv/bin/python journey.py view     [chapter ...]   out/<chapter>/index.html + L*.html
  ../explainer_lab/.venv/bin/python journey.py all      [chapter ...]

Chapters are matched by substring against books/*/chapters/*; no argument means every parsed chapter.
The discovery stage uses service/src/prompts/markdowns/explanation_discovery.md verbatim.
"""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LAB = ROOT / "temp" / "explainer_lab"
sys.path.insert(0, str(LAB))

import llm  # noqa: E402
import tree_viewer  # noqa: E402
from discover import ALLOWED, validate  # noqa: E402

OUT = HERE / "out"
llm.CALLS_DIR = OUT / "calls"
PLANNER = (HERE / "prompts" / "planner.md").read_text()
DISCOVERY = (ROOT / "service" / "src" / "prompts" / "markdowns" / "explanation_discovery.md").read_text()


def chapters(filters):
    all_ = sorted(ROOT.glob("books/*/chapters/*/content.md"))
    picked = [p for p in all_ if not filters or any(f.lower() in str(p).lower() for f in filters)]
    return [(p.parents[2].name, p.parent.name, p) for p in picked]


def slug(book, chapter):
    return f"{book.split('__')[0]}__{chapter}"


def pages(md):
    parts = re.split(r"<!-- PAGE (\d+) -->", md)
    return {int(parts[i]): parts[i + 1] for i in range(1, len(parts) - 1, 2)}


def excerpt(md, rng):
    p = pages(md)
    start, end = rng
    return "".join(f"<!-- PAGE {i} -->{p[i]}" for i in range(start, end + 1) if i in p).strip()


def check_plan(plan, n_pages):
    problems, seen = [], set()
    for lesson in plan["lessons"]:
        lid = lesson["id"]
        s, e = lesson.get("pages", [0, 0])
        if not (1 <= s <= e <= n_pages):
            problems.append(f"{lid}: pages {s}-{e} outside 1-{n_pages}")
        seen.add(lid)
    return problems


def plan(book, chapter, path):
    md = path.read_text()
    out = OUT / slug(book, chapter)
    out.mkdir(parents=True, exist_ok=True)
    user = f"## Book\n\n{book.replace('_', ' ')}\n\n## Chapter\n\n{chapter.replace('_', ' ')}\n\n## Content\n\n{md}"
    result = llm.ask_json(PLANNER, user, f"{slug(book, chapter)}__plan")
    result["plan_problems"] = check_plan(result, len(pages(md)))
    (out / "plan.json").write_text(json.dumps(result, indent=1, ensure_ascii=False))
    print(f"[plan] {chapter}: {len(result['lessons'])} lessons; problems: {result['plan_problems'] or 'none'}")


def discovery_input(lesson, earlier, md):
    known = "\n".join(
        f"- {e['id']} {e['title']}: " + "; ".join(e["lands_on"]) for e in earlier
    ) or "- Only the ordinary prerequisites of this chapter."
    given = "\n".join(f"- {g}" for g in lesson.get("given", [])) or "- Nothing."
    lands = "\n".join(f"- {x}" for x in lesson["lands_on"])
    return (
        f"## Problem\n\n{lesson['question']}\n\n"
        f"## What the student already knows\n\n{known}\n\n"
        f"## What the student is told before starting\n\n{given}\n\n"
        f"## Solution\n\nThe solution arrives at:\n\n{lands}\n\n"
        f"The textbook's treatment, for reference:\n\n{excerpt(md, lesson['pages'])}\n"
    )


def discover_lesson(out, name, lesson, earlier, md):
    tree = llm.ask_json(DISCOVERY, discovery_input(lesson, earlier, md), f"{out.name}__{name}")
    tree["prompt"] = name
    tree["shape_problems"] = validate(tree["nodes"], ALLOWED["discovery_v2"])
    (out / f"{name}.json").write_text(json.dumps(tree, indent=1, ensure_ascii=False))
    print(f"[discover] {out.name} {name}: {len(tree['nodes'])} nodes; shape: {tree['shape_problems'] or 'ok'}")


def discover_jobs(book, chapter, path):
    out = OUT / slug(book, chapter)
    md = path.read_text()
    lessons = json.loads((out / "plan.json").read_text())["lessons"]
    return [(out, l["id"], l, lessons[:i], md) for i, l in enumerate(lessons)
            if not (out / f"{l['id']}.json").exists()]


INDEX = r"""<!doctype html><html><head><meta charset="utf-8"><title>__TITLE__</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<style>body{margin:0;font:15px/1.6 -apple-system,Segoe UI,sans-serif;background:#faf9f6;color:#1d1d1b}
.read{max-width:880px;margin:24px auto;padding:0 20px}.card{background:#fff;border:1px solid #e2e0d8;border-radius:10px;padding:14px 20px;margin-bottom:14px}
.k{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#8a877c;margin-top:12px}.q{font-size:16px}
.meta{font-size:13px;color:#6b6b66}a{color:#2b5fb4}.bad{background:#fdecea;border-color:#f3b8b1;color:#8a2a20}</style></head>
<body><div class="read" id="main"></div><script>
const P=__DATA__;const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function md(text){const m=[];let t=String(text??"");
 t=t.replace(/\$\$([\s\S]+?)\$\$/g,(a,x)=>{m.push([x,1]);return`@@M${m.length-1}@@`});
 t=t.replace(/(^|[^\\])\$([^\$\n]+?)\$/g,(a,p,x)=>{m.push([x,0]);return`${p}@@M${m.length-1}@@`});
 return marked.parse(t).replace(/@@M(\d+)@@/g,(a,i)=>{try{return katex.renderToString(m[i][0],{displayMode:!!m[i][1],throwOnError:false})}catch(e){return esc(m[i][0])}})}
document.getElementById("main").innerHTML=`<h1 style="font-weight:500">${esc(P.title)}</h1><div class="meta">${esc(P.chapter)} · ${P.lessons.length} lessons</div>`
+(P.plan_problems?.length?`<div class="card bad">${P.plan_problems.map(esc).join("<br>")}</div>`:"")
+P.lessons.map(l=>`<div class="card"><div class="meta">${l.id} · pages ${l.pages.join("–")}${l.graph?` · <a href="${l.id}.html">${l.graph.nodes} nodes</a> ${esc(l.graph.kinds)}${l.graph.shape?` · <b style="color:#8a2a20">${esc(l.graph.shape)}</b>`:""}`:" · no graph yet"}</div>
<h2 style="margin:4px 0 6px;font-weight:500">${esc(l.title)}</h2><div class="k">Question</div><div class="q">${md(l.question)}</div>
<div class="k">Why this question</div>${md(l.why)}<div class="k">Lands on</div><ul>${l.lands_on.map(x=>`<li>${md(x)}</li>`).join("")}</ul>
${l.given?.length?`<div class="k">Told before starting</div><ul>${l.given.map(x=>`<li>${md(x)}</li>`).join("")}</ul>`:""}</div>`).join("");
</script></body></html>"""


def view(book, chapter, _path):
    out = OUT / slug(book, chapter)
    plan_ = json.loads((out / "plan.json").read_text())
    plan_["chapter"] = f"{book.replace('_', ' ')} · {chapter.replace('_', ' ')}"
    for l in plan_["lessons"]:
        f = out / f"{l['id']}.json"
        if not f.exists():
            continue
        tree = json.loads(f.read_text())
        kinds = {}
        for n in tree["nodes"]:
            kinds[n["kind"]] = kinds.get(n["kind"], 0) + 1
        l["graph"] = {"nodes": len(tree["nodes"]), "kinds": ", ".join(f"{v} {k}" for k, v in kinds.items()),
                      "shape": "; ".join(tree["shape_problems"])}
        tree["prod"] = [{"step": "question", "title": l["title"], "dialogue": l["question"]}]
        narrated = out / f"{l['id']}.lesson.json"
        if narrated.exists():
            tree["lesson"] = json.loads(narrated.read_text())
        data = json.dumps(tree, ensure_ascii=False).replace("</", "<\\/")
        (out / f"{l['id']}.html").write_text(tree_viewer.HTML.replace("__DATA__", data))
    data = json.dumps(plan_, ensure_ascii=False).replace("</", "<\\/")
    (out / "index.html").write_text(INDEX.replace("__DATA__", data).replace("__TITLE__", plan_["title"]))
    print(f"[view] {out / 'index.html'}")


def run(fn, items, workers):
    with ThreadPoolExecutor(workers) as pool:
        for f in [pool.submit(fn, *it) for it in items]:
            try:
                f.result()
            except Exception as e:  # keep the other chapters going
                print(f"[error] {e}")


if __name__ == "__main__":
    stage, filters = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("all", [])
    chs = chapters(filters)
    if stage in ("plan", "all"):
        run(plan, [c for c in chs if stage == "plan" or not (OUT / slug(*c[:2]) / "plan.json").exists()], 5)
    if stage in ("discover", "all"):
        jobs = [j for c in chs if (OUT / slug(*c[:2]) / "plan.json").exists() for j in discover_jobs(*c)]
        run(discover_lesson, jobs, 8)
    if stage in ("view", "discover", "all"):
        for c in chs:
            if (OUT / slug(*c[:2]) / "plan.json").exists():
                view(*c)
