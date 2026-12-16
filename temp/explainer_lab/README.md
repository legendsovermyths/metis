# Explainer lab

Experiment: turn a problem + its solution into an explanation built from a rigorous, observation-driven argument.

```
.venv/bin/python pipeline.py                 # run stages that have no output yet
.venv/bin/python pipeline.py --from lens     # rerun from a stage onward
.venv/bin/python pipeline.py --only skeptic  # rerun one stage
.venv/bin/python viewer.py                   # build out/viewer.html (open in a browser)
```

Model: `LAB_MODEL` (default `gemini-4-neon`, Vertex AI). The critic uses `LAB_CRITIC_MODEL` (default `gemini-4-neon`). Auth: `VERTEX_AI_SERVICE_ACCOUNT` from `service/.env`.

| Stage | What it does | Prompt |
|---|---|---|
| decompose | Solution → small claims, including hidden steps | `decompose.md` |
| lens, lens_pick | Three points of view, then pick the one where the method feels forced | `lens.md`, `lens_pick.md` |
| skeleton | One call plans the chain: claim, trigger (from an earlier payoff), payoff per node | `skeleton.md` |
| argument | Each node's argument, necessity, leap hook written in parallel | `node.md` |
| critique | Reviewer, then: structural issues → replan skeleton + refill all; node issues → refill flagged nodes in parallel. Up to 3 rounds | `critic.md`, `skeleton.md` + `fix.md`, `node.md` |
| narrate | One step per node, from the final argument only (no editorial) | `narrate.md` |
| skeptic | A student who keeps asking "why?" audits the prose | `skeptic.md` |
| revise | Rewrite the flagged steps, faithful to the argument | `revise.md` |

`prompts/style.md` is shared by every prompt that writes learner-facing text.
Inputs: `input/problem.md` (problem + solution), `input/profile.md`, `input/prod_dialogues.json` (for the comparison tab).
Every LLM call is logged in `out/calls/`.
