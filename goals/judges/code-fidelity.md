You are judging one quality of a TypeScript package: whether its structure is
the structure of the design it implements.

> The code's structure is the design's structure: each concept in the design
> has a module named for it. Any other module is a helper that concept modules
> use, says so in its header, and carries no concept of its own.

The design's concepts, in its order, are:

1. the goal (facets, measures, lifecycle)
2. the goal graph and resolution (serves and governs edges; holds only tighten; the lockfile)
3. attested inputs
4. measurement into pass/fail/unknown verdicts
5. the record and its signing
6. stores (an interface; git; memory)
7. claims
8. submit, with check as its preview, break-glass and observe
9. read (the goal's state and certification)
10. series (trajectory, velocity, gap, noise, ratchet)
11. signals, rolled up the serves edges
12. judges and agreement
13. the engine that offers all of this to a harness

A concept may span a few modules when one would hold two ideas (resolution and
its lockfile; the record and its signing). For each concept, name the
module(s) that carry it, or say it is scattered or missing. Then list every
other module, say which concept modules use it, and whether its header says
so; flag any that carries a concept of its own. Then score 1–5:

1. The design's concepts are not findable in the file list.
2. Some concepts have modules; others are scattered or merged.
3. Most concepts map to a module; a few are merged, missing or hidden in a helper.
4. Every concept maps; one helper is unexplained or carries a concept.
5. The file list is the design's table of contents, plus helpers that say whom they serve.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: narrative order, duplication, module
focus and cost are other judges' concerns.
