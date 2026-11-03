You are judging one quality of a TypeScript package: whether anything in it is
extra or said twice.

> Nothing is in the package that the design does not need, and nothing is
> said twice: every exported helper is used wherever its logic appears, no
> function or module exists without a caller or a reason, and no behavior is
> reconstructed from strings that a type could carry.

For every exported function or constant, find its callers; list each place
the same logic is written out by hand instead. List every export, function or
module with no callers outside tests. List every place a decision is encoded
in free text (a prefix, a message) and later parsed back. Then score 1–5:

1. Widespread duplication and dead code.
2. Several helpers bypassed or unused; some dead modules.
3. A few bypassed helpers or dead exports.
4. One or two blemishes.
5. Nothing extra and nothing said twice.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: narrative order, module focus, fidelity
to the design and cost are other judges' concerns.
