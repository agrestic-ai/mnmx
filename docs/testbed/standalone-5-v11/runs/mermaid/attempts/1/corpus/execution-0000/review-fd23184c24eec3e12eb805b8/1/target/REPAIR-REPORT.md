# Repair report

## Failure classes and changes

- `mermaid-renderer / flow`: wrapping sliced UTF-16 code units, splitting surrogate pairs. Long words are now sliced by Unicode code points. The shared wrapping path also serves sequence labels (`mermaid-renderer / sequence`, `notes`) and flow direction layouts (`direction`).
- `mermaid-renderer / flow`, `errors`, `isolation`: the node token expression treated brackets inside quoted labels as delimiters. Quoted spans now admit literal brackets and arrow text while unquoted delimiters remain restricted. Parsing and rejection remain asynchronous through the public render method.
- `mermaid-renderer / api`, `notes`: loop text appended a second text-anchor attribute, making XML invalid. Loop labels now use the common text renderer without duplicate attributes.
- `mermaid-renderer / notes`: loop labels had fixed placement and could extend past the viewport. They now wrap and reserve vertical space before enclosed messages. The common wrapping path is also used by notes, flow labels and messages.

## Executed evidence

- Executed every `checks[].command` from `repair-checks/manifest.json` using Python `subprocess.run`; all ten exited 0 and reported `pass`: 0000 through 0009. This includes the supplied malformed-input, quoted semicolon, direction, note, Unicode, loop and XML checks.
- `node /tmp/mermaid-siblings.cjs` passed: quoted brackets in rectangle and diamond labels, adjacent emoji at a wrap boundary, an 80-character unbroken loop label, nested loops, malformed brackets, and a successful render after rejection. These checks inspect generated text and rejection; they do not measure sibling cases in a browser.

## Limitations

The sibling checks above do not independently measure visual bounds or parse their output as XML. Browser measurements and XML parsing were executed by the supplied checks for their respective cases. No claim is made about excluded grammar or styling.
