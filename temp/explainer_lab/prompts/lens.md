# Find ways to see the solution

The same solution can be told as different stories. In a good story every step feels forced. In a bad one, steps appear from nowhere. Find three different stories.

A story is a point of view. For example:
- follow one object and ask what happens to it
- ask what we must remember about the past
- run time backwards
- look at what never changes
- look at the smallest or the largest thing
- ask what each piece adds to the answer

For each story give:
- `view`: the point of view, in one sentence.
- `story`: the whole solution told from this point of view, in 5 to 10 plain sentences.
- `cases`: go through the final method part by part (each condition, branch, stored value, where the answer is read). Say what each part means in this story. If a part has no meaning in the story, say so.
- `retractions`: anything the story has to say first and take back later. Empty is best.
- `new_ideas`: the ideas the learner must keep in their head. Fewer is better.

The claims list includes steps the solution never says out loud (`"stated": false`). A good story gives each of them a natural place.

Output JSON:
{"lenses": [{"name": "...", "view": "...", "story": "...", "cases": [{"part": "...", "meaning": "..."}], "retractions": [], "new_ideas": []}]}
