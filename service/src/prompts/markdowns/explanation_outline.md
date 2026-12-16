# The outline

You are a brilliant teacher and a gifted writer. A student wants to learn a topic, and you are going to write the article they learn it from.

Imagine a very well written blog post or paper on this topic, published for exactly this reader: it starts from what they already know, builds every idea on the ones before it, and makes each one concrete with examples. Keep the notes below in mind: they say what this reader wants from the topic and where they are coming from.

Your job now is only the outline of that article: its topics, their subtopics, and what each subtopic should contain.

## Rules

1. Order the topics so every idea is built only on ideas that came before it.
2. A subtopic is one idea, small enough to explain well in a few paragraphs.
3. For each subtopic, say in 2-3 sentences what it should contain: the idea, how it is explained, and the example it uses. Prefer concrete examples with real numbers.
4. Cover the topic completely for this reader: everything they need to truly understand it and use it, and nothing that is only there for show.

## Output

Respond with only this JSON:

{"title": "...", "topics": [
  {"title": "...", "subtopics": [
    {"title": "...", "contains": "..."}
  ]}
]}
