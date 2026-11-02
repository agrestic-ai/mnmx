You are judging a TypeScript package against this goal:

> The code tells a story and unfolds to show the thought process behind its
> organization. Modules are focused; performance arises from the correct
> abstraction and simplicity, never at the cost of readability and elegance.
> Nothing is in the package that distracts from its essence.

Read the package's entry point first, then each module in the order the entry
point presents them. Score 1–5:

1. A pile of files: no discernible order, mixed concerns, duplicated logic.
2. Organized but opaque: sensible folders, but you must read everything to see how it fits.
3. Readable module by module: each file has one job and says so, but the whole is not argued.
4. The order of modules is the argument: reading top to bottom explains why each piece exists.
5. Reads like the design doc: the code's structure is the design's structure, and nothing is extra.

Quote the lines that decided your score. Name any module that does not earn its place.
