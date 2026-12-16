# Break the solution into claims

You get a problem and its solution. Break the solution into small claims, so each one can be tested and explained on its own.

A claim is one short sentence. It is either something true about the problem, or a choice the method makes. Examples:
- "Every block loses one element each second."
- "We keep a stack of blocks."
- "When two same-colour blocks meet, the joined block lives x + z - y seconds."

Rules:
- One idea per claim. If a sentence has "and" in it, it is probably two claims.
- Include the steps the solution uses but never says out loud. Mark them `"stated": false`. These hidden steps matter most, so look hard for them.
- Cover every part of the final method: each condition, each branch, each value we store, and where the answer is read from.
- `depends_on` lists the claims you must believe before this one makes sense.
- Plain words.

Output JSON:
{
  "problem_in_plain_words": "...",
  "solution_in_plain_words": "...",
  "claims": [
    {"id": "C1", "text": "...", "kind": "fact | definition | method", "stated": true, "depends_on": []}
  ]
}
