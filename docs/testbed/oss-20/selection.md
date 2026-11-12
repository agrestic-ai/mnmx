# Project selection

Twenty small open-source JavaScript libraries provide different observable behavior with inexpensive independent execution. Their compact APIs permit repeated goals-only builds without external services. This selection is intentionally a tractable first test bed: it is biased toward utility libraries and three upstream authors, and does not represent full applications, UI quality, persistence-heavy systems, native code, or the entire upstream feature sets.

| Project | Functional focus | Pinned original |
| --- | --- | --- |
| [mitt](https://github.com/developit/mitt) | Synchronous event delivery and subscription lifecycle | [6b41670516ed](https://github.com/developit/mitt/tree/6b41670516ed8e8b738612f60491995470aa63b3) |
| [clsx](https://github.com/lukeed/clsx) | Conditional CSS class composition | [925494cf31bc](https://github.com/lukeed/clsx/tree/925494cf31bcd97d3337aacd34e659e80cae7fe2) |
| [dlv](https://github.com/developit/dlv) | Nested property lookup and defaults | [3212139c0564](https://github.com/developit/dlv/tree/3212139c05647ffe3f1b095acd46afa2f5f635dd) |
| [dset](https://github.com/lukeed/dset) | Nested mutation and prototype-pollution protection | [05b1ec0f8ceb](https://github.com/lukeed/dset/tree/05b1ec0f8cebe3b5d5667285bc7da90f38a7215e) |
| [klona](https://github.com/lukeed/klona) | Deep cloning of structured values | [e563341d88f4](https://github.com/lukeed/klona/tree/e563341d88f433e74a9b4c3c0372d4ba55d2f79e) |
| [dequal](https://github.com/lukeed/dequal) | Deep equality across collections and values | [37c21f675c1f](https://github.com/lukeed/dequal/tree/37c21f675c1f538f2d4b63ebf19a161411e7a5fd) |
| [flattie](https://github.com/lukeed/flattie) | Flatten nested data into path keys | [6bc22feb9674](https://github.com/lukeed/flattie/tree/6bc22feb9674d8b39d7d3e01d5d711f4c5342ed5) |
| [mri](https://github.com/lukeed/mri) | CLI argument parsing, aliases and coercion | [62b9ce4f25e1](https://github.com/lukeed/mri/tree/62b9ce4f25e1f7b476c99858c20882d86c010085) |
| [qss](https://github.com/lukeed/qss) | Query-string encoding and decoding | [4d3699a0711c](https://github.com/lukeed/qss/tree/4d3699a0711c1879e89cd86433b1badaea5db1da) |
| [regexparam](https://github.com/lukeed/regexparam) | Route parsing and URL parameter injection | [d05da2631beb](https://github.com/lukeed/regexparam/tree/d05da2631beb7c5620774dae207cb09c7cbf24cc) |
| [tinydate](https://github.com/lukeed/tinydate) | Date formatting and custom tokens | [a5780e69748f](https://github.com/lukeed/tinydate/tree/a5780e69748fc0f902480ad129438cfee4c1ae3f) |
| [rosetta](https://github.com/lukeed/rosetta) | Translation dictionaries, locale state and interpolation | [0c6d10f2785a](https://github.com/lukeed/rosetta/tree/0c6d10f2785a59c963ee8557c817b6c5b6c27fed) |
| [templite](https://github.com/lukeed/templite) | Template interpolation with missing data | [b402daee7f92](https://github.com/lukeed/templite/tree/b402daee7f92a2795d8c10af775ed1853b217db4) |
| [obj-str](https://github.com/lukeed/obj-str) | Object-to-class-name filtering | [0b3e06087f58](https://github.com/lukeed/obj-str/tree/0b3e06087f5807eea4fbeef5d39332c74b860eab) |
| [p-limit](https://github.com/sindresorhus/p-limit) | Concurrency-limited task execution | [a8a6fbec4e0e](https://github.com/sindresorhus/p-limit/tree/a8a6fbec4e0e866d6d779b10889bb4f5567e70eb) |
| [p-map](https://github.com/sindresorhus/p-map) | Concurrent mapping, ordering and errors | [d61b6a33cc1d](https://github.com/sindresorhus/p-map/tree/d61b6a33cc1d5533ad5711b435959f3f78c3d2fe) |
| [p-retry](https://github.com/sindresorhus/p-retry) | Retries, policy callbacks and cancellation | [ac3c4cdb7f01](https://github.com/sindresorhus/p-retry/tree/ac3c4cdb7f015e1f71825e4274e2323a49b615eb) |
| [p-timeout](https://github.com/sindresorhus/p-timeout) | Promise deadlines, fallback and cancellation | [4a2445f4e9b7](https://github.com/sindresorhus/p-timeout/tree/4a2445f4e9b7cc5b1902cbc54ef55e210acafd45) |
| [quick-lru](https://github.com/sindresorhus/quick-lru) | Bounded cache lookup, expiry and eviction | [a2190ebdf8e4](https://github.com/sindresorhus/quick-lru/tree/a2190ebdf8e455b95a7138803d274ff5ed57ebcd) |
| [yocto-queue](https://github.com/sindresorhus/yocto-queue) | FIFO queue and iteration | [72a8fa96a9d3](https://github.com/sindresorhus/yocto-queue/tree/72a8fa96a9d389765cdf2bb9c6daba8302fc375d) |

Each evaluator directory preserves license evidence, original source archives, source-to-goal evidence and explicit scope exclusions. Stable baseline probes are independently authored and executed; upstream full test suites and distribution compatibility are not claimed. Builders may choose different algorithms and representations.
