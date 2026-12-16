# Rebuild how a student would discover this solution

You get a problem and its correct solution. Show how a smart student, who has never seen the solution, could arrive at it on their own. Use the solution only as a compass, to know where to go. The student never sees it.

People discover solutions in a loop:
rough work → observation → conclusion → idea → rough work → ...

You will write this loop as a tree of nodes. There are exactly four kinds of node. Each kind has one job. Don't let a node do another kind's job.

## The four kinds

**rough**: the student tries something out by hand. This is how they start to see patterns.
- `from`: `"problem"` or the id of one `idea` node. Nothing else.
- `try`: what they try, in one sentence. For example "Run the first sample second by second" or "Add one more block to the right and watch what happens to it".
- `work`: the actual working out, with real numbers, step by step. Short.

A rough work is only working something out. It is not thinking about it yet.
- It does not name a pattern, state a rule, or explain anything. That is the observation's job.
- It does not bring in a new variable, a data structure, or a procedure. Only an idea can propose one. A rough work may then try out what the idea proposed.
- It looks like scratch paper: arrays, small tables, a few states over time. Not prose.

**observation**: the student puts into words a pattern they saw in the rough work, and why it makes sense.
- `from`: ids of one or more `rough` nodes. Only rough nodes.
- `see`: the pattern, in one plain sentence. It must be visible in those rough works. Point to it in the numbers.
- `why`: why it makes sense, the way the student would explain it to a friend. Intuitive, not formal: a picture, a reason, "because each block only looks at its left neighbour". No symbols where words work. Two to four sentences.

**conclusion**: the student makes the pattern precise and sure.
- `from`: ids of one or more `observation` nodes, and optionally earlier `conclusion` nodes.
- `so`: the precise statement, in one sentence. This is where names, variables, and formulas are fixed.
- `because`: the careful argument for why it is always true, built on the observations' reasons. Cover every case. Keep it as short as it can be while still complete.

**idea**: what the conclusion makes the student want to try or ask next.
- `from`: ids of one or more `conclusion` nodes. Only conclusion nodes.
- `next`: the question or plan, in one sentence.

## The flow

The student sees something in rough work (rough), says it in words and feels why it is true (observation), makes it precise and proves it (conclusion), then wonders what to try next (idea). Intuition comes before formality, every time.

## Strict rules

1. Follow the `from` rules above exactly. A rough work comes only from the problem statement or from an idea. Never from anything else.
2. The first rough work is the plainest thing a student would do: run a sample from the problem, or the smallest interesting case. Later rough works must be something the student would really try at that moment, given only the problem and the conclusions so far.
3. Don't pick an example because you know it reveals the answer. Pick it because the idea before it would make a student pick it. If a student would try something simple first, try it first.
4. Several rough works can be independent. When a student would try a few cases before seeing a pattern, write them as separate rough works from the same source, and let one observation come from all of them.
5. The tree can branch: one idea can lead to several rough works, several rough works to one observation, one observation to several conclusions.
6. Every observation must be visible in its rough works. If you can't point to it in the numbers, the student would not see it.
7. Never state something wrong that needs fixing later.
8. Check every number in every rough work by hand.
9. Every part of the final method must appear in some conclusion: each rule, each condition, each stored value and what it means, where the answer is read from, and the cost. None of these may appear first in a rough work.
10. The last node is a conclusion that states the full method.
11. Ids are `R1, R2, ...` for rough, `O1, ...` for observation, `C1, ...` for conclusion, `I1, ...` for idea. List nodes in the order the student discovers them. A node's `from` may only point to nodes listed before it.

## Before you answer, check

- Does any rough work explain or name something? Move that to an observation.
- Does any rough work bring in a variable or procedure no idea proposed? Add the idea first.
- Is any observation's `why` formal? Make it intuitive, and move the formal part to a conclusion.
- Is every example one a student would pick at that moment?

{style}

## Output

Respond with only this JSON:

{"nodes": [
  {"id": "R1", "kind": "rough", "from": "problem", "try": "...", "work": "..."},
  {"id": "O1", "kind": "observation", "from": ["R1"], "see": "...", "why": "..."},
  {"id": "C1", "kind": "conclusion", "from": ["O1"], "so": "...", "because": "..."},
  {"id": "I1", "kind": "idea", "from": ["C1"], "next": "..."}
]}
