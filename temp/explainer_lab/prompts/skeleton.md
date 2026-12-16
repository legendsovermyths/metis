# Plan the argument

You have a problem, its correct solution, the solution broken into claims, and the story (point of view) we will tell it from. Plan the argument a learner will follow, from knowing only the problem to owning the method.

The argument is an ordered list of nodes. Each node is one thing the learner comes to believe. Use the story's words, not the solution's words.

You only plan the chain here. Other writers will then write each node's full argument at the same time, working only from your plan. So every node must be clear on its own.

For each node write:
- `claim`: what we notice or decide. One sentence.
- `trigger`: why anyone would look here now.
  - `from`: the id of the earlier node whose payoff raises this question, or `"problem"` if the problem statement raises it.
  - `question`: the question as a smart learner would really ask it at that moment. Not a hint from someone who already knows the answer.
- `payoff`: what this gives us, and the next question it raises.
- `uses`: ids of earlier nodes the argument will rely on.
- `source_claims`: claim ids this node covers.
- `is_crux`: true for the one or two nodes everything hinges on.
- `is_leap`: true only if no natural question leads here, meaning it is a real trick. Don't fake a trigger.

How the nodes connect:
- Nodes are in teaching order. A node may only use nodes before it.
- Each payoff should raise the question that a later node's trigger asks. Read in order, the plan is a chain of questions, each answered by the next node.
- The first node restates the problem in the form we will work with and says what makes it hard.
- The last node puts the full method together, says why it is correct as a whole, and gives its cost.

Rigour:
- Every part of the final method (each condition, branch, stored value, and where the answer is read) must be the claim of some node. Nothing appears just because the solution says so.
- When the method stores something, say exactly what each stored value means, in one sentence that stays true after every update. Give this to an early node, and have later nodes rely on it.
- Cover the hidden claims (`"stated": false`). That is where the understanding is.
- Never plan something you will have to correct later. If the simple version of a rule is wrong, the node that introduces it must already include the case that breaks it.
- If a detail of the solution does not affect the answer, give it to a node that will say so and why.

{style}

Output JSON:
{"nodes": [{"id": "N1", "claim": "...", "trigger": {"from": "problem", "question": "..."}, "payoff": "...", "uses": [], "source_claims": ["C1"], "is_crux": false, "is_leap": false}]}
