"""Narrate a discovery graph, one node per call, in parallel.

  .venv/bin/python narrate_discovery.py discovery_v2

Reads out_discovery/<name>.json and writes out_discovery/<name>.lesson.json, then rebuilds the viewer.
The system prompt is the discovery prompt's Profile/System/Flow, followed by prompts/narrate_discovery.md.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from discover import MODEL, OUT, PROBLEM, SOLUTION, STYLE, sources
from llm import ask_json

HERE = Path(__file__).resolve().parent


def teaching_order(nodes):
    """Depth-first: after a node, go to its children; explain a child's missing parents first."""
    by_id = {n["id"]: n for n in nodes}
    children = {n["id"]: [] for n in nodes}
    for n in nodes:
        for s in sources(n):
            if s in children:
                children[s].append(n["id"])
    order, done, active = [], set(), set()

    def visit(nid):
        if nid in done or nid in active:
            return
        active.add(nid)
        for s in sources(by_id[nid]):
            if s in by_id:
                visit(s)
        active.discard(nid)
        done.add(nid)
        order.append(nid)
        for c in children[nid]:
            visit(c)

    for n in nodes:
        visit(n["id"])
    return order


def system_prompt(name):
    discovery = (HERE / "prompts" / f"{name}.md").read_text()
    cut = discovery.find("## Rules")
    teacher = discovery[:cut] if cut != -1 else discovery
    return teacher + "\n" + (HERE / "prompts" / "narrate_discovery.md").read_text().replace("{style}", STYLE)


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "discovery_v2"
    tree = json.loads((OUT / f"{name}.json").read_text())
    nodes = {n["id"]: n for n in tree["nodes"]}
    order = teaching_order(tree["nodes"])
    print("order:", " -> ".join(order))
    if "--order" in sys.argv:
        raise SystemExit
    system = system_prompt(name)
    graph = json.dumps(tree["nodes"], indent=1, ensure_ascii=False)

    def one(i):
        nid = order[i]
        prev = order[i - 1] if i > 0 else "nothing yet (this is the start)"
        nxt = order[i + 1] if i + 1 < len(order) else "nothing (this is the end)"
        user = (f"## Problem\n\n{PROBLEM}\n\n## Solution\n\n{SOLUTION}\n\n## Your graph\n\n{graph}\n\n"
                f"## Teaching order\n\n{' -> '.join(order)}\n\n"
                f"## Explain this node now\n\n{json.dumps(nodes[nid], indent=1, ensure_ascii=False)}\n\n"
                f"Just before it: {prev}. Just after it: {nxt}.\n")
        out = ask_json(system, user, f"narrate_{name}_{i:02d}_{nid}", model=MODEL)
        print(f"  {i:02d} {nid}: {out.get('title')}", flush=True)
        return {"node": nid, **out}

    with ThreadPoolExecutor(8) as ex:
        lesson = list(ex.map(one, range(len(order))))
    (OUT / f"{name}.lesson.json").write_text(json.dumps({"order": order, "steps": lesson}, indent=1,
                                                         ensure_ascii=False))
    import tree_viewer
    tree_viewer.build(name)
