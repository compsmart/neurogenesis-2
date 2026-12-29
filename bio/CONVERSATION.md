# Is V8 a conversational agent?

V8 can learn a new link from one sentence, reuse it several turns later, and follow it through other facts. It cannot reliably follow the subject of an ordinary conversation. Its answers become predictable once you know which sentence forms the parser accepts.

[Full 33-turn exchange](results/conversation.json) · [16 new nouns](results/paraphrase.json) · [Dialogue script](conversation.cjs) · [Variation script](paraphrase.cjs)

## The exchange

I talked to guided V8 and native Lofi in separate sessions, then replayed the prompts in order from fresh copies of the same checkpoints. Each received all 33 prompts, including follow-ups prompted by the other agent's answers. The log includes all outputs and the native response type. Each mode kept its own state from turn to turn. In the interactive page, both modes share the same Lofi instance, so switching mid-session can produce different replies.

| Turn | Prompt | Guided V8 | Native Lofi |
|---|---|---|---|
| 3 | A niff is a poodle. | Learned “a niff is a poodle”. | i will remember that |
| 5 | Is it an animal? | I don’t know yet. What is an it? | yes, an owl is an animal |
| 6 | Is a niff an animal? | Yes. A niff is a poodle. A poodle is a dog. A dog is a mammal. A mammal is an animal. | yes, a niff is a poodle. a poodle is a dog. a dog is an animal |
| 7 | Why? | I can follow simple commands and class links. Try a sample below. | i do not know. why? |
| 9 | A niff is a tulip. | Updated “a niff is a tulip”. | i will remember that |
| 11 | Is a niff a plant? | Yes. A niff is a tulip. A tulip is a flower. A flower is a plant. | no, a niff is a tulip |
| 18 | Where are you now? | I can follow simple commands and class links. Try a sample below. | i do not know. now? |
| 23 | What would you do if the door were locked? | I can follow simple commands and class links. Try a sample below. | the capital of cuba is havana |
| 24 | What is a dax? | A dax is a niff. A niff is a tulip. A tulip is a flower. A flower is a plant. | a dax is a niff |

At turn 14 I had introduced a dax as a niff. The corrected association survived a topic change, visits to several rooms and a food search. V8 could actually move through the world. Its language interface could not report its own current location on request. The native response about an owl starts with a plausible “yes” but refers to the wrong animal.

At turn 25 V8 asked “What is an instrument?” My reply “A tool.” failed to teach it anything. Only after “An instrument is a tool.” did both violin and piano acquire the new implication. The question selector and the listener have no shared representation of a pending answer.

## Does success survive rewording?

A second guided session introduced 16 invented nouns, four each under poodle, tulip, square and violin. Each noun had one lesson and four probes. The pronoun came first, immediately after teaching. Positive scores required an affirmative answer with a chain from the correct subject to the requested class. A fourth question paired the noun with an unrelated class.

| Question form | Successful explanations |
|---|---:|
| Is a bimrel an animal? | 16/16 |
| Is it an animal? | 0/16 |
| Would you classify a bimrel as an animal? | 0/16 |

No unrelated class received a false affirmation. V8 reported insufficient evidence. It has no explicit negative facts. The probes used the same templates, a single evolving session and a small vocabulary. These results describe the limits of the parser. They cannot estimate performance across English in general. The prompts were chosen after seeing the first exchange. No model answers were filtered.

## What runs between turns?

After turn 7 the two engines were left undisturbed for ten seconds. The guided Lofi clock stayed at 6,654,206 ticks, the native clock at 6,655,031. Stored cells, native memory count, position and journal length were unchanged. The event handlers run on input. No ongoing background perception, thought, replay or server process is installed. The Python explorer can act autonomously within a supplied step budget. The browser's Ask me and Sleep buttons explicitly trigger computation. The lesson file can restore accepted statements and rehearsals after restart. A journal is separate from working conversation context.

## What explains the behaviour?

- **Learning.** A new teaching sentence must survive Lofi encoding and replay. A fixed parser then binds one subject to one parent or copies a grounded label. The associative population changes its local contacts. Repeated nouns allow later retrieval even after unrelated turns.
- **Computation.** A programmed loop follows up to six parent links. Breadth-first search explores learned action effects before a move. These computations can produce a path that was never taught as a sentence. The program supplies the operations, the learning system supplies the associations. This gives no evidence for introspection, subjective experience or independent goals.
- **Language.** A typical chat LLM conditions generation on the available conversation and learned language patterns. Guided V8 uses a small grammar and sentence templates. It lacks a general contextual text generator. Ordinary LLM inference usually leaves trained parameters fixed. This lab writes local contacts during explicit lessons. There was no head-to-head LLM accuracy, energy or latency benchmark.
- **Coherence.** Native Lofi sometimes produced useful associations and sometimes confidently changed subject. Guided V8 was more predictable on accepted utterances. Neither demonstrated sustained open-ended dialogue.

## Next experiment

Keep this transcript as a failure case. Add working memory for the current subject, the last question, an ordered list of visited places and the most recent evidence chain. Teach how to bind a short answer to the pending question. Make the system request clarification for ambiguous references. Test on fresh dialogues with two competing subjects, intervening distractions, corrections and previously unseen wording. Compare with a simple most-recent-noun baseline and repeat with working memory disabled. Measure correct references, valid explanations, mistaken updates and appropriate requests for clarification. An idle loop or a larger memory alone cannot repair the missing connections.
