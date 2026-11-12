# Testbed research archive

The maintained testbed lives in [`testbed/`](../../testbed/README.md).
Use it for current generated programs, independent validation, and regeneration.
This directory preserves the evidence from earlier experiments; it is not the
canonical working copy of a project.

| Archive | Contents |
| --- | --- |
| [oss-20](oss-20/README.md) | Initial twenty-project reconstruction cohort |
| [live-20](live-20/results.md) | Build, check, repair runs |
| [deep-5](deep-5/results.md) | Five larger behavioral slices |
| [large-3](large-3/results.md) | Redis, ripgrep, and Excalidraw compatibility slices |
| [context-v1](context-v1/README.md) | Inherited context and protected acceptance migration |
| context-v2, context-v3, context-v4 | Subsequent frozen requirements |
| [context-validation](context-validation/README.md) | Independent suites, frozen candidates, reviews, and reruns |
| [Feedback loop](feedback-loop.md) | Harness method and bounded repair protocol |

Results describe the exact recorded candidate and suite, not a claim of full
upstream compatibility. Preserve original snapshots and attribution. Historical
absolute paths, local runtime locations, and logs may need interpretation when
reproducing an old experiment. Maintained testbed commands resolve paths from
the checkout instead.
