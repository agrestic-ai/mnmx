You are judging one quality of a TypeScript package: whether each module is
focused.

> Each module has one job and says so in its header; the largest module is
> still readable as one idea, and presentation, graph traversal, queueing and
> storage do not live inside the engine that coordinates them.

For each module, state its one job in a phrase, then list every function in it
that does a different job and name the module it belongs in. Note the size of
the largest module and whether it still reads as one idea. Then score 1–5:

1. Concerns mixed throughout.
2. Some focused modules; one or two catch-alls.
3. Mostly focused; the coordinating module does too much.
4. Focused; one misplaced function or two.
5. Every function is in the only file it could be in.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: narrative order, duplication, fidelity
to the design and cost are other judges' concerns.
