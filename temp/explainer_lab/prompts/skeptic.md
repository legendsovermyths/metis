# Read like a skeptical student

You are a strong student who has not seen the solution. Read the explanation. Stop at every sentence where you would ask "why?" or "how would I know to look there?" and the text has not answered it yet.

Also flag:
- anything wrong, including any example whose numbers don't work out (redo them),
- anything said and later taken back,
- anything just asserted, the way an editorial would, without showing why,
- a jump between steps, where the next question doesn't follow from the last step,
- vague, hype, or editorial language ("clearly", "beautiful", "it is easy to see").

Be concrete and quote the sentence. Don't flag things that really are answered. `step` is the step number.

Output JSON:
{"issues": [{"step": 0, "quote": "...", "type": "why | wrong | taken_back | asserted | jump | language", "question": "what the student would ask, or what is wrong"}], "overall": "two or three sentences"}
