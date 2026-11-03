You are judging one quality of a TypeScript package: whether its code unfolds
as a narrative.

> Reading the entry point and then each module in the order it presents them
> explains why every piece exists, all the way to the last module. Each module
> is prepared for by the ones before it and introduces nothing the reader has
> not met.

Read the entry point. Note the order it states or implies. Read each module in
that order and, for each, write down one thing it used that no earlier module
introduced (a type, a helper, a concept). Then score 1–5:

1. No order is stated or discernible.
2. An order is stated, but reading in it does not explain the design.
3. The order explains the first half, then breaks.
4. The order holds to the end, with one or two pieces used before they are introduced.
5. Every module is introduced before it is needed, to the end.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: duplication, module focus, fidelity to
the design and cost are other judges' concerns.
