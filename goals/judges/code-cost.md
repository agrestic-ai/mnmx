You are judging one quality of a TypeScript package: whether its speed comes
from its structure.

> Speed comes from the right structure: the work an operation does grows with
> what changed, not with history, and no cache, index or fast path exists that
> a better structure would make unnecessary or that makes the code harder to
> read.

For each public operation, say what its cost grows with (records on a chain,
goals in the graph, files in a change) and whether that is what changed or
the whole history. List every cache, memo, index or shortcut, and for each say
whether the structure needs it or whether a different structure would remove
it, and whether it makes the surrounding code harder to read. Then score 1–5:

1. Common operations rescan history, or speed is bought with unreadable code.
2. Several operations grow with history; some caches patch over structure.
3. One hot path grows with history, or one cache hides a structural problem.
4. Costs follow the structure; one shortcut is harder to read than it need be.
5. Every operation's cost follows from the structure, and nothing is clever.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: narrative order, duplication, module
focus and fidelity to the design are other judges' concerns.
