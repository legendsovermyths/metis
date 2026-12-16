"""Narrate lesson graphs exactly as prod narrates explanations (narrator.rs::narrate_explanation).

  ../explainer_lab/.venv/bin/python narrate.py <chapter-substring> L2 L3

Sequential per lesson (each step sees what was said just before), lessons in parallel.
Writes out/<chapter>/<L>.lesson.json and rebuilds the viewer.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

import journey
from journey import OUT, ROOT, chapters, discovery_input, slug, llm
from narrate_discovery import teaching_order

MD = ROOT / "service" / "src" / "prompts" / "markdowns"
DISC = (MD / "explanation_discovery.md").read_text()
STYLE = (MD / "explanation_style.md").read_text()
cut = DISC.find("## Rules")
SYSTEM = (DISC[:cut] if cut != -1 else DISC) + "\n" + (MD / "narrate_discovery.md").read_text().replace("{style}", STYLE)


def narrate(out, lesson, earlier, md):
    tree = json.loads((out / f"{lesson['id']}.json").read_text())
    nodes = {n["id"]: n for n in tree["nodes"]}
    order = teaching_order(tree["nodes"])
    material = discovery_input(lesson, earlier, md)
    graph = json.dumps(tree["nodes"], indent=1, ensure_ascii=False)
    steps, last = [], None
    for i, nid in enumerate(order):
        prev = order[i - 1] if i else "nothing yet (this is the start)"
        nxt = order[i + 1] if i + 1 < len(order) else "nothing (this is the end)"
        user = (f"{material}\n\n## Your graph\n\n{graph}\n\n## Teaching order\n\n{' -> '.join(order)}\n\n"
                f"## Explain this node now\n\n{json.dumps(nodes[nid], indent=1, ensure_ascii=False)}\n\n"
                f"Just before it: {prev}. Just after it: {nxt}.\n")
        if last:
            user += f"\n## What you said just before\n\n{last}\n"
        o = llm.ask_json(SYSTEM, user, f"{out.name}__{lesson['id']}__narrate_{i:02d}_{nid}")
        last = o["delivery"]
        steps.append({"node": nid, **o})
        print(f"[narrate] {lesson['id']} {i + 1}/{len(order)} {nid}: {o.get('title')}", flush=True)
    (out / f"{lesson['id']}.lesson.json").write_text(
        json.dumps({"order": order, "steps": steps}, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    book, chapter, path = chapters([sys.argv[1]])[0]
    out = OUT / slug(book, chapter)
    md = path.read_text()
    lessons = json.loads((out / "plan.json").read_text())["lessons"]
    idx = {l["id"]: i for i, l in enumerate(lessons)}
    with ThreadPoolExecutor(4) as pool:
        for f in [pool.submit(narrate, out, lessons[idx[l]], lessons[:idx[l]], md) for l in sys.argv[2:]]:
            f.result()
    journey.view(book, chapter, path)
