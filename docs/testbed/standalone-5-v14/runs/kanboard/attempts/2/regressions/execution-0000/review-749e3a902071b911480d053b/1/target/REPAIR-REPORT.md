# Repair report

## Failure class and scope

`kanboard-workflow` / `authentication`: JSON parsing converted numeric request IDs to IEEE-754 numbers, losing precision before serialization. Successful responses must echo the request ID. The same response path handles individual and batch calls, mutations, errors, numeric and string IDs, and notifications. Numeric IDs are now captured from the JSON parser's primitive source token per containing request object and emitted as raw JSON. Method parameters retain their normal parsed values.

Related state behavior audited: `kanboard-workflow` / `projects-columns` mutations and validation use the same dispatcher; rejected operations must not change stored projects. The change does not alter parameter validation or execution. The retained checks also exercise `tasks`, `movement`, and `permissions` validation and state after failure.

## Executed checks

- Ran every command from `repair-checks/manifest.json` using `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("node:child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:30000}); console.log(c.file, "exit="+r.status, (r.stdout||"").trim(), (r.stderr||"").trim());}'`. All 17 commands exited 0 and reported pass, including the previously failing large-integer check.
- Ran a separate `node --input-type=module` integration script launching `artifact/index.mjs` with a temporary data directory. It asserted exact negative large integer and exponent ID tokens and a string ID in a batch; a large-ID project creation; an invalid large-ID project creation returning an error; and an unchanged project list after rejection. All assertions passed.

## Limitations

The source-token preservation uses the `JSON.parse` reviver context and `JSON.rawJSON` supported by the supplied Node 26 runtime. Compatibility with older Node versions was not tested. The sibling checks and retained checks are executed evidence, not exhaustive independent acceptance testing.
