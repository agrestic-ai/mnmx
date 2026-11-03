You are judging one quality of a TypeScript package's tests: whether each test
that names an acceptance entry demonstrates it.

> Every test that names an acceptance entry would fail if that entry's
> condition stopped being true.

Tests name the entry they demonstrate in their title as `goal#entry`; the
entries are in the goal files. For each tagged test, state the entry's
condition in a phrase, then say which assertion would fail if the code broke
that condition, or that none would. Note any condition in an entry that its
test does not check at all (a refusal, an unchanged state after failure, a
boundary). Then score 1–5:

1. Most tagged tests would pass with the entry broken.
2. Many tagged tests check something nearby, not the entry.
3. Most tests check their entry; several miss a stated condition.
4. Every test checks its entry; one or two miss part of it.
5. Breaking any entry's condition fails the test that names it.

Quote the test and entry lines that decided the score, with file and line
numbers. Judge only the tests against the entries: the quality of the code
under test is other judges' concern.
