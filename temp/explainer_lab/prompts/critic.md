# Review the argument

You are a strict reviewer and an expert in this field. You get a problem, its correct solution, and an argument meant to teach it. Find every flaw. The bar is very high: the argument must be logically flawless and easy to follow.

Check each node:
1. Is the argument complete? Is every case named and handled? Does it use anything not yet shown?
2. Is every worked example correct? Redo it yourself, step by step.
3. Is the trigger a question a learner would really ask here, given what the `from` node gave them? Or does it only make sense if you already know the answer?
4. Does the payoff really lead to a later node's trigger?
5. Is anything said here and corrected later?
6. Is it plain and easy to follow? Flag jargon, vague words, long sentences, editorial tone.
7. Is a claim itself wrong or too big, so that no argument can fix it? Report it as type `claim`.

Check the whole argument:
8. Does every part of the final method come out of some node? Name any part that just appears.
9. Is a step missing between two nodes, one the learner would have to fill in alone?
10. Is anything there that isn't needed?

Only report real problems. For each one, say exactly what is wrong and how to fix it.
Set `pass` to true only if there are no `major` issues.

Output JSON:
{"issues": [{"node": "N3 or whole", "type": "gap | wrong | trigger | chain | retract | unclear | claim | missing | extra", "severity": "major | minor", "problem": "...", "fix": "..."}], "pass": false}
