# Repair report

The failure class was authentication scheme confusion: the JSON-RPC endpoint stripped a Basic prefix if present, but decoded the header even if the prefix was absent. Under `kanboard-workflow` / `authentication`, the shared application and user credential path now requires a case-insensitive Basic scheme and a credential token before decoding. Authentication remains ahead of method invocation, so denied calls cannot mutate state (`kanboard-workflow` / `permissions`).

Audited the shared authentication path for application and user credentials, missing headers, bare tokens, alternative schemes, invalid passwords, case-insensitive Basic, and denied mutation state. Browser login is a separate path (`kanboard-workflow` / `browser`) and was not changed. The implementation returns a JSON-RPC error with HTTP 200 on authentication failure; the requirement permits an error and does not require a particular HTTP status.

Executed evidence:

- Ran every `checks[].command` in `repair-checks/manifest.json` with Node `spawnSync`: checks 0000 through 0012 all exited 0 and reported `pass`. This includes the previously failing scheme check and all retained checks.
- Ran `node /tmp/kb-auth-sibling.mjs`: passed missing header, bare token, Bearer scheme, invalid application credentials, denied project creation with unchanged project list, mixed-case Basic, valid user Basic, and bare or Bearer user credentials.

No other behavior was changed. The checks above are local evidence, not independent acceptance results; no claim is made that they exhaust every possible input.
