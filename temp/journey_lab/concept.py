"""Concept experiment: topic (+ optional document) -> material -> lessons -> discovery graphs -> narration.

  ../explainer_lab/.venv/bin/python concept.py fft_ai  all     no document: the AI writes the article
  ../explainer_lab/.venv/bin/python concept.py fft_doc all     with concept/fft_doc/source.md
  stages: write | plan | discover | narrate | view | all
"""
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import journey
import narrate as narrator
from journey import HERE, ROOT, llm
from discover import ALLOWED, validate

TOPIC = "The Fast Fourier Transform (FFT)"
NOTES = (
    "Anirudh is a Codeforces Candidate Master who has used FFT as a black box for multiplying "
    "polynomials and big numbers, but never understood why it works. He wants to see why roots of "
    "unity are the trick, how the divide and conquer falls out, and how inversion works, well enough "
    "to implement FFT (and NTT) himself and recognise when a problem is secretly a convolution."
)
PROFILE = (ROOT / "temp" / "explainer_lab" / "input" / "profile.md").read_text()
PROMPTS = HERE / "prompts"

_ask = llm.ask_json


def cached_ask(system, user, name, model=None):
    f = llm.CALLS_DIR / f"{name}.json"
    if f.exists():
        call = json.loads(f.read_text())
        if call.get("system") == system and call.get("user") == user:
            try:
                return llm._parse(call["raw"])
            except json.JSONDecodeError:
                pass
    return _ask(system, user, name, model)


llm.ask_json = cached_ask


def prompt(name):
    return (PROMPTS / f"{name}.md").read_text()


def reader():
    return f"## Topic\n\n{TOPIC}\n\n## The reader\n\n{PROFILE}\n\n## Notes\n\n{NOTES}\n"


def write_article(out):
    outline = llm.ask_json(prompt("concept_outline"), reader(), f"{out.name}__outline")
    (out / "outline.json").write_text(json.dumps(outline, indent=1, ensure_ascii=False))
    subs = [(t["title"], s) for t in outline["topics"] for s in t["subtopics"]]
    print(f"[outline] {len(outline['topics'])} topics, {len(subs)} subtopics")
    parts, prev = [], "Nothing yet: this is the first subtopic."
    for i, (topic, sub) in enumerate(subs, 1):
        user = (f"{reader()}\n## The outline\n\n{json.dumps(outline, indent=1, ensure_ascii=False)}\n\n"
                f"## The previous subtopic\n\n{prev}\n\n"
                f"## Write this subtopic now\n\nTopic: {topic}\n\n{json.dumps(sub, indent=1, ensure_ascii=False)}\n")
        content = llm.ask_json(prompt(os.environ.get("WRITER", "concept_writer")), user, f"{out.name}__write_{i:02d}")["content"]
        heading = f"## {topic}\n\n" if i == 1 or subs[i - 2][0] != topic else ""
        parts.append(f"<!-- PAGE {i} -->\n\n{heading}{content.strip()}\n")
        prev = content
        print(f"[write] {i}/{len(subs)} {sub['title']} ({len(content.split())} words)", flush=True)
    (out / "material.md").write_text(f"# {outline['title']}\n\n" + "\n".join(parts))


def paginate_document(out):
    src = (out / "source.md").read_text()
    sections = re.split(r"\n(?=#{2,3} )", src)
    md = "\n".join(f"<!-- PAGE {i} -->\n\n{s.strip()}\n" for i, s in enumerate(sections, 1))
    (out / "material.md").write_text(md)
    print(f"[document] {len(sections)} pages")


def plan(out):
    md = (out / "material.md").read_text()
    user = f"{reader()}\n## Material\n\n{md}"
    result = llm.ask_json(prompt("concept_planner"), user, f"{out.name}__plan")
    result["plan_problems"] = journey.check_plan(result, len(journey.pages(md)))
    (out / "plan.json").write_text(json.dumps(result, indent=1, ensure_ascii=False))
    print(f"[plan] {len(result['lessons'])} lessons; problems: {result['plan_problems'] or 'none'}")


def discovery_input(lesson, earlier, md):
    known = "\n".join(f"- {e['id']} {e['title']}: " + "; ".join(e["lands_on"]) for e in earlier) \
        or "- Only the ordinary prerequisites of this topic."
    lands = "\n".join(f"- {x}" for x in lesson["lands_on"])
    return (
        f"## Problem\n\n{lesson['question']}\n\n"
        f"## What the student already knows\n\n{known}\n\n"
        f"## Solution\n\nThe solution arrives at:\n\n{lands}\n\n"
        f"The material's treatment, for reference:\n\n{journey.excerpt(md, lesson['pages'])}\n"
    )


def lessons(out):
    return json.loads((out / "plan.json").read_text())["lessons"]


def discover(out):
    md = (out / "material.md").read_text()
    ls = lessons(out)

    def one(i):
        l = ls[i]
        if (out / f"{l['id']}.json").exists():
            return
        tree = llm.ask_json(journey.DISCOVERY, discovery_input(l, ls[:i], md), f"{out.name}__{l['id']}")
        tree["shape_problems"] = validate(tree["nodes"], ALLOWED["discovery_v2"])
        (out / f"{l['id']}.json").write_text(json.dumps(tree, indent=1, ensure_ascii=False))
        print(f"[discover] {l['id']}: {len(tree['nodes'])} nodes; shape: {tree['shape_problems'] or 'ok'}", flush=True)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(one, range(len(ls))))


def narrate_all(out):
    md = (out / "material.md").read_text()
    ls = lessons(out)
    narrator.discovery_input = discovery_input
    todo = [i for i, l in enumerate(ls) if not (out / f"{l['id']}.lesson.json").exists()]
    with ThreadPoolExecutor(8) as pool:
        for f in [pool.submit(narrator.narrate, out, ls[i], ls[:i], md) for i in todo]:
            f.result()


ARTICLE = r"""<!doctype html><html><head><meta charset="utf-8"><title>Material</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<style>body{margin:0;font:16px/1.65 -apple-system,Segoe UI,sans-serif;background:#faf9f6;color:#1d1d1b}
main{max-width:780px;margin:32px auto;padding:0 24px}pre{background:#f1efe8;padding:12px;border-radius:8px;overflow:auto;font-size:13px}
code{font-size:.9em}a{color:#2b5fb4}</style></head><body><main id="m"></main><script>
const T=__DATA__;function md(text){const m=[];let t=String(text??"");
 t=t.replace(/\$\$([\s\S]+?)\$\$/g,(a,x)=>{m.push([x,1]);return`@@M${m.length-1}@@`});
 t=t.replace(/(^|[^\\])\$([^\$\n]+?)\$/g,(a,p,x)=>{m.push([x,0]);return`${p}@@M${m.length-1}@@`});
 return marked.parse(t).replace(/@@M(\d+)@@/g,(a,i)=>{try{return katex.renderToString(m[i][0],{displayMode:!!m[i][1],throwOnError:false})}catch(e){return m[i][0]}})}
document.getElementById("m").innerHTML='<p><a href="index.html">← Lessons</a></p>'+md(T.replace(/<!-- PAGE (\d+) -->/g,'<p style="color:#aaa;font-size:12px">page $1</p>'));
</script></body></html>"""


def view(out):
    import tree_viewer
    plan_ = json.loads((out / "plan.json").read_text())
    plan_["chapter"] = f"{out.name} · {TOPIC}"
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
        lesson = out / f"{l['id']}.lesson.json"
        if lesson.exists():
            tree["lesson"] = json.loads(lesson.read_text())
        (out / f"{l['id']}.html").write_text(
            tree_viewer.HTML.replace("__DATA__", json.dumps(tree, ensure_ascii=False).replace("</", "<\\/")))
    data = json.dumps(plan_, ensure_ascii=False).replace("</", "<\\/")
    index = journey.INDEX.replace("__DATA__", data).replace("__TITLE__", plan_["title"]).replace(
        '<div class="meta">${esc(P.chapter)}', '<div class="meta"><a href="article.html">Read the material</a> · ${esc(P.chapter)}')
    (out / "index.html").write_text(index)
    material = json.dumps((out / "material.md").read_text(), ensure_ascii=False).replace("</", "<\\/")
    (out / "article.html").write_text(ARTICLE.replace("__DATA__", material))
    print(f"[view] {out / 'index.html'}")


if __name__ == "__main__":
    name, stage = sys.argv[1], sys.argv[2]
    out = HERE / "concept" / name
    out.mkdir(parents=True, exist_ok=True)
    llm.CALLS_DIR = out / "calls"
    if stage in ("write", "all") and not (out / "material.md").exists():
        paginate_document(out) if (out / "source.md").exists() else write_article(out)
    if stage in ("plan", "all") and not (out / "plan.json").exists():
        plan(out)
    if stage in ("discover", "all"):
        discover(out)
    if stage in ("narrate", "all"):
        narrate_all(out)
    if stage in ("view", "discover", "narrate", "all"):
        view(out)
