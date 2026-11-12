# Revised requirements

Resolved shutdown durability ambiguity: orderly SIGTERM preserves current acknowledged state, whether or not an explicit SAVE occurred. Data written after SAVE and deletions must survive; expiry remains absolute. This follows the user request to clarify the previously observed gap.

One fresh uncoached cycle was requested. The builder receives only the revised bundle and an empty output directory. Prior artifacts and evaluator cases are excluded.
