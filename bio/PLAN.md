# V5 to V8 experiment plan

Start from the hybrid at 967ab1b on a separate branch. Preserve the original Lofi and hybrid entry points. The new pathway may use the Lofi simulator, local synaptic updates, fixed sensory features, search and external rewards. Exclude all gradient-trained heads and pretrained language models. The large arrays measure a new associative population, separate from Lofi's cell count.

## Questions and controls

1. **V5.** Can delayed reward select a useful perceptual strategy on new objects? Supply four attribute comparators and randomise which one pays for each context. Hide evaluation values from training. Test before, after, with reward disabled, after reversal and after relearning. Measure the effects of pre/post timing, interference and replay.
2. **V6.** Give an explorer observations and actions in rooms with a key, a locked passage and food. A fixed search procedure can plan only from predicted action effects. Compare curiosity with random behaviour at the same budget. Include frozen execution from different starts, a changed world and a silent memory. The agent cannot query the real simulator to imagine a step.
3. **V7.** Learn words paired with sensory observations and order words paired with demonstrated temporal order. Reserve combinations of names for testing. Require execution in the environment. Include reversed order, new synonyms and removal of word experience.
4. **V8.** Combine these skills, introduce new evidence over time, select missing information, revisit previous facts and test corrections. Compare feedback schedules at equal budgets. Evaluate across at least three worlds and report errors separately from refusals.

## Scale

Run all four abilities at 1, 5, 20 and 100 million cells on the same tasks. Measure allocated cells, active cells, event count, GPU memory and runtime separately. Apply the same high-interference stream to every size. Use generated independent associations, include probes of old and recent evidence, measure recall before and after sleep and record retained agent skills. Count only cells that actually spiked during learning as active. Do not extrapolate general intelligence from memory capacity. Report run failures and separate CPU smoke tests from CUDA evidence.

No user documents enter the benchmark. The export for an interactive session should be a small, restorable subset, with the same answers verified against the large simulator.
