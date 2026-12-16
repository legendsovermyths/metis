"""One-shot discovery tree: problem + solution -> rough/observation/conclusion/idea graph.

  .venv/bin/python discover.py                 uses prompts/discovery.md
  .venv/bin/python discover.py discovery_v2    uses prompts/discovery_v2.md

Writes out_discovery/<prompt>.json and out_discovery/<prompt>.html.
"""
import json
import os
import sys
from pathlib import Path

from llm import ask_json

HERE = Path(__file__).resolve().parent
OUT = HERE / "out_discovery"
MODEL = os.environ.get("LAB_MODEL", "gemini-4-neon")

raw = (HERE / "input" / "problem.md").read_text()
PROBLEM, SOLUTION = [s.strip() for s in raw.split("## Solution", 1)]
PROBLEM = PROBLEM.replace("## Problem", "", 1).strip()
STYLE = (HERE / "prompts" / "style.md").read_text()

# Which node kinds each kind may come from, per prompt. "problem" is allowed only where listed.
ALLOWED = {
    "discovery": {"rough": {"problem", "idea"}, "observation": {"rough"},
                  "conclusion": {"observation", "conclusion"}, "idea": {"conclusion"}},
    "discovery_v2": {"rough": {"problem", "idea", "rough"}, "observation": {"rough"},
                     "conclusion": {"observation"}, "idea": {"conclusion", "idea"}},
}


def sources(n):
    src = n.get("from")
    return [src] if isinstance(src, str) else list(src or [])


def validate(nodes, allowed):
    """Checks the graph's shape only (edge rules, order). Not the content."""
    problems, seen = [], {}
    for n in nodes:
        kind = n.get("kind")
        if kind not in allowed:
            problems.append(f"{n.get('id')}: unknown kind {kind}")
            continue
        for s in sources(n):
            src_kind = "problem" if s == "problem" else seen.get(s)
            if src_kind is None:
                problems.append(f"{n['id']}: from {s}, which is not an earlier node")
            elif src_kind not in allowed[kind]:
                problems.append(f"{n['id']} ({kind}): may not come from {s} ({src_kind})")
        if not sources(n):
            problems.append(f"{n['id']}: has no `from`")
        seen[n["id"]] = kind
    return problems


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "discovery"
    system = (HERE / "prompts" / f"{name}.md").read_text().replace("{style}", STYLE)
    OUT.mkdir(exist_ok=True)
    user = f"## Problem\n\n{PROBLEM}\n\n## Solution\n\n{SOLUTION}\n"
    tree = ask_json(system, user, name, model=MODEL)
    tree["prompt"] = name
    tree["shape_problems"] = validate(tree["nodes"], ALLOWED.get(name, ALLOWED["discovery"]))
    (OUT / f"{name}.json").write_text(json.dumps(tree, indent=1, ensure_ascii=False))
    kinds = {}
    for n in tree["nodes"]:
        kinds[n["kind"]] = kinds.get(n["kind"], 0) + 1
    print(f"{len(tree['nodes'])} nodes {kinds}; shape problems: {tree['shape_problems'] or 'none'}")
    import tree_viewer
    tree_viewer.build(name)
