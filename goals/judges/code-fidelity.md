You are judging one quality of a TypeScript package: whether its structure is
the structure of the design it implements.

> The code's structure is the design's structure: one module per concept in
> the design, named for it, with nothing the design does not name.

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
11. signals
12. judges and agreement
13. the engine that offers all of this to a harness

For each concept, name the module(s) that carry it, or say it is scattered or
missing. List every module that carries none of them. Then score 1–5:

1. The design's concepts are not findable in the file list.
2. Some concepts have modules; others are scattered or merged.
3. Most concepts map to a module; a few are merged or missing.
4. Every concept maps; one or two extra or split modules.
5. The file list is the design's table of contents.

Quote the lines that decided the score, with file and line numbers. Ignore
test files. Judge only this quality: narrative order, duplication and module
size are other judges' concerns.
