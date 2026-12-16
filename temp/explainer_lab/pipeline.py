"""Explainer lab: problem + solution -> argument graph (reviewed until sound) -> explanation.

  .venv/bin/python pipeline.py                 run every stage that has no output yet
  .venv/bin/python pipeline.py --from argument rerun from a stage onward
  .venv/bin/python pipeline.py --only skeptic  rerun one stage

Outputs go to out/<stage>.json; every LLM call is logged in out/calls/.
"""
import argparse
import os
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from llm import ask_json

PLAN_FIELDS = ("id", "claim", "trigger", "payoff", "uses", "source_claims", "is_crux", "is_leap")
STRUCTURAL = {"missing", "extra", "chain", "trigger", "claim"}

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
PROMPTS = HERE / "prompts"
MAX_ROUNDS = 3
CRITIC_MODEL = os.environ.get("LAB_CRITIC_MODEL", "gemini-4-neon")

STAGES = ["decompose", "lens", "lens_pick", "skeleton", "argument", "critique", "narrate", "skeptic", "revise"]

raw = (HERE / "input" / "problem.md").read_text()
PROBLEM, SOLUTION = [s.strip() for s in raw.split("## Solution", 1)]
PROBLEM = PROBLEM.replace("## Problem", "", 1).strip()
PROFILE = (HERE / "input" / "profile.md").read_text().strip()
STYLE = (PROMPTS / "style.md").read_text()


def prompt(name):
    return (PROMPTS / f"{name}.md").read_text().replace("{style}", STYLE)


def sec(title, body):
    if not isinstance(body, str):
        body = json.dumps(body, indent=1, ensure_ascii=False)
    return f"## {title}\n\n{body}\n\n"


def save(stage, data):
    OUT.mkdir(exist_ok=True)
    (OUT / f"{stage}.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    print(f"  saved out/{stage}.json", flush=True)


def load(stage):
    return json.loads((OUT / f"{stage}.json").read_text())


def base():
    return sec("Problem", PROBLEM) + sec("Solution", SOLUTION)


def claims():
    return load("decompose")["claims"]


def chosen_lens():
    name = load("lens_pick")["chosen"]
    lenses = load("lens")["lenses"]
    return next((l for l in lenses if l["name"] == name), lenses[0])


def final_nodes():
    return load("critique")["final"]


def explanation_text(steps):
    return "\n\n---\n\n".join(f"Step {i}: {s['title']}\n\n{s['dialogue']}" for i, s in enumerate(steps))


# ---------------------------------------------------------------- stages

def st_decompose():
    save("decompose", ask_json(prompt("decompose"), base(), "decompose"))


def st_lens():
    save("lens", ask_json(prompt("lens"), base() + sec("Claims", claims()), "lens"))


def st_lens_pick():
    user = base() + sec("Learner", PROFILE) + sec("Stories", load("lens")["lenses"])
    save("lens_pick", ask_json(prompt("lens_pick"), user, "lens_pick"))


def argument_input():
    return base() + sec("Claims", claims()) + sec("The story we chose", chosen_lens())


def plan_only(nodes):
    return [{k: n[k] for k in PLAN_FIELDS if k in n} for n in nodes]


def fill(plan, tag, issues=None, keep=None):
    """Write every node's argument in parallel. With `keep`, reuse nodes that have no issues."""
    issues = issues or []

    def one(node):
        mine = [i for i in issues if i.get("node") == node["id"]]
        if keep is not None and not mine and node["id"] in keep:
            return keep[node["id"]]
        user = (argument_input() + sec("The plan", plan) + sec("Write this node", node)
                + (sec("Review issues for this node", mine) if mine else ""))
        out = ask_json(prompt("node"), user, f"{tag}_{node['id']}")
        return {**node, **{k: out.get(k, "") for k in ("argument", "necessity", "leap_hook")}}

    with ThreadPoolExecutor(8) as ex:
        return list(ex.map(one, plan))


def st_skeleton():
    save("skeleton", ask_json(prompt("skeleton"), argument_input(), "skeleton"))


def st_argument():
    nodes = fill(load("skeleton")["nodes"], "node")
    print(f"  wrote {len(nodes)} nodes", flush=True)
    save("argument", {"nodes": nodes})


def apply_fix(nodes, issues, r):
    structural = [i for i in issues if i.get("node") == "whole" or i.get("type") in STRUCTURAL]
    if structural:
        fixed = ask_json(prompt("skeleton") + "\n\n" + prompt("fix"),
                         argument_input() + sec("Your plan", plan_only(nodes))
                         + sec("The written argument", nodes) + sec("Review", issues), f"replan_{r}")
        return fill(fixed["nodes"], f"node_r{r}", issues), "replanned", fixed.get("ignored", [])
    return (fill(plan_only(nodes), f"node_r{r}", issues, keep={n["id"]: n for n in nodes}),
            "refilled flagged nodes", [])


def st_critique():
    """Resumes from out/critique.json if it exists and did not pass."""
    path = OUT / "critique.json"
    state = load("critique") if path.exists() else None
    if state and not state["passed"]:
        rounds = state["rounds"]
        last = rounds[-1]
        if "failed" in last.get("action", "") or "action" not in last:
            nodes, action, ignored = apply_fix(last["nodes"], last["review"]["issues"], len(rounds))
            last.update(action=action, ignored=ignored)
            save("critique", {"rounds": rounds, "final": nodes, "passed": False})
        else:
            nodes = state["final"]
    else:
        rounds, nodes = [], load("argument")["nodes"]
    passed = False
    for r in range(len(rounds) + 1, MAX_ROUNDS + 1):
        review = ask_json(prompt("critic"), base() + sec("Argument", nodes), f"critic_{r}",
                          model=CRITIC_MODEL)
        issues = review["issues"]
        majors = sum(i.get("severity") == "major" for i in issues)
        print(f"  round {r}: {len(issues)} issues, {majors} major", flush=True)
        rounds.append({"nodes": nodes, "review": review})
        if review["pass"] and not majors:
            passed = True
            break
        if r == MAX_ROUNDS:
            rounds[-1]["action"] = "out of rounds"
            break
        nodes, action, ignored = apply_fix(nodes, issues, r)
        rounds[-1].update(action=action, ignored=ignored)
        save("critique", {"rounds": rounds, "final": nodes, "passed": False})
    save("critique", {"rounds": rounds, "final": nodes, "passed": passed})


def st_narrate():
    user = (sec("Learner", PROFILE) + sec("Problem", PROBLEM) + sec("The story", chosen_lens()["view"])
            + sec("Argument", final_nodes()))
    out = ask_json(prompt("narrate"), user, "narrate")
    print(f"  {len(out['steps'])} steps", flush=True)
    save("narrate", out)


def st_skeptic():
    user = sec("Problem", PROBLEM) + sec("Explanation", explanation_text(load("narrate")["steps"]))
    save("skeptic", ask_json(prompt("skeptic"), user, "skeptic"))


def st_revise():
    steps = load("narrate")["steps"]
    issues = load("skeptic")["issues"]
    flagged = sorted({i["step"] for i in issues if isinstance(i.get("step"), int)})
    final = [dict(s, revised=False) for s in steps]
    if flagged:
        user = (sec("Learner", PROFILE) + sec("Problem", PROBLEM) + sec("Argument", final_nodes())
                + sec("Explanation", explanation_text(steps)) + sec("Issues", issues))
        out = ask_json(prompt("revise"), user, "revise")
        for new in out["steps"]:
            i = new.get("step")
            if isinstance(i, int) and 0 <= i < len(final):
                old = final[i]
                final[i] = {**old, **{k: new[k] for k in ("title", "dialogue", "board") if k in new},
                            "revised": True,
                            "original": {k: old[k] for k in ("title", "dialogue", "board")},
                            "issues": [x for x in issues if x.get("step") == i]}
    print(f"  revised {sum(s['revised'] for s in final)} of {len(final)} steps", flush=True)
    save("revise", {"steps": final})


RUN = {s: globals()[f"st_{s}"] for s in STAGES}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="frm", choices=STAGES)
    ap.add_argument("--only", choices=STAGES)
    a = ap.parse_args()
    todo = [a.only] if a.only else STAGES[STAGES.index(a.frm):] if a.frm else \
        [s for s in STAGES if not (OUT / f"{s}.json").exists()]
    for s in todo:
        print(f"[{s}]", flush=True)
        RUN[s]()
    print("done. build the viewer with: .venv/bin/python viewer.py", flush=True)
