# Independent review: quick-lru attempt 0

Verdict: pass. No reproduced scoped acceptance violation.

## Scope and inspection

Read the entire fixed README (including exclusions) and goals.json before inspecting candidate index.js and package.json. Reviewed Map subclass/public accessors, identity including undefined, deletion/clear, replacement, capacity pressure, expiry/TTL, iteration, callbacks, resizing and eviction. Implementation uses strict LRU; strict LRU guarantees and exact generation timing are not required. Package declares ESM, root index.js exports and Node >=22, with no build step or dependencies.

## Mechanical evidence

Independently ran all 2 registered suite commands from measurement.evidenceIdentity.suiteCommands using a fresh temporary candidate copy recorded in fresh-copy.json. All 14 cases passed. registered-results.json records argv and exit codes; stable.stdout.json and extra.stdout.json retain parsed results; corresponding .log files retain stdout/stderr.

## Additional review probes

edge-probes.mjs contains two additional public behavior probes; both passed. edge-results.json and edge-stderr.log retain results. These probes and direct implementation inspection support review judgment independently of the original mechanical measurement.

## Acceptance reviewed

- quick-lru-validate / validate: Nonpositive maxSize throws TypeError.
- quick-lru-values / values: set/get/has preserve arbitrary key and value identity, including undefined values.
- quick-lru-delete / delete: delete reports removal and clear empties the cache without eviction callback.
- quick-lru-update / update: Replacing a key exposes only the latest value and one visible entry.
- quick-lru-pressure / pressure: Sustained insertion evicts old untouched keys and reported size stays within target.
- quick-lru-expiry / expiry: Per-item maxAge overrides default, expired reads remove entries and notify eviction.
- quick-lru-ttl / ttl: expiresIn returns undefined for missing, Infinity for immortal and remaining time for expiring entries without deleting.
- quick-lru-iteration / iteration: Unpromoted entries enumerate oldest first through entries and reverse through entriesDescending; forEach gets value,key,cache.
- quick-lru-resize / resize: Shrinking removes oldest entries and updates maxSize; invalid resize throws.
- quick-lru-evict / evict: evict removes oldest entries with callbacks but keeps at least one live item.

## Judgment

All fixed acceptance entries reviewed. No actionable findings. Excluded advanced behaviors and unspecified scheduling choices were not treated as failures. Evidence demonstrates the exercised public behavior; it is not a claim of exhaustive upstream compatibility.
