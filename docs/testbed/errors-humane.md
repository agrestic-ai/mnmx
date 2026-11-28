# Trying errors.humane on a CLI and an HTTP service

On November 18, 2026, a blind reviewer preferred the first drafts made with the shared rubric for both HTTP errors and called both CLI pairs ties. The distinction was whether a caller would inspect an item before retrying an update or deletion, and know which version to send afterward. This was a four-case writing trial with one reviewer. The rubric explicitly covers overwrite risk.

## Changes exercised through the public interfaces

| Case | Observed before | Observed after |
| --- | --- | --- |
| Missing default config, exit 2 | Node reported the absolute paths of the missing config and the importing CLI module. | Cannot find mnmx.config.mjs. Run from the project directory or pass --config PATH. For a new setup, run mnmx init in a Git project with a commit. |
| Unknown option, exit 2 | Unknown option: --colour | Unknown option: --colour. Run mnmx --help to see the supported options. |
| DELETE without If-Match, HTTP 428 | If-Match required | If-Match is required. GET this item and review it. To proceed, send its version in the If-Match header. |
| DELETE with a stale If-Match, HTTP 412 | Stale version | The If-Match value differs from the current version. GET this item and review its current state. If you still want to proceed, retry with its current version in If-Match. |

The service probe created an item, tried both refused deletions and fetched it again. The item still had version 1. After reviewing it, sending that version in the header returned HTTP 200. The testbed independently passed all 20 registered cases during promotion. The CLI probes used an empty temporary directory and inspected JSON stderr. An additional CLI regression covers an explicit config path and a missing import inside an existing config.

## First-draft comparison

Two fresh, read-only Codex sessions using `gpt-6.1-sol` received the same brief. Both had the command names, supported recovery paths, HTTP statuses, and item version semantics. The treatment also received the goal statement and [bundled rubric](../../goals/judges/errors-humane.md). Each session drafted four messages once. A third fresh session with the same model compared the two drafts for each case. It saw the case facts and messages in independently randomized A/B order. It considered accuracy, recovery, clarity, disclosure, and the risk of acting on the advice. The reviewer saw neither arm labels nor the original implementation's messages.

The applied messages above were edited after review. The following are the exact drafts the reviewer saw.

### Missing CLI config

| Draft | Message |
| --- | --- |
| Common brief | Cannot find mnmx.config.mjs in the working directory. Run "mnmx init" in a Git project with at least one commit to create a starter config, or use --config PATH to select an existing file. |
| With the standard | mnmx read demo could not find mnmx.config.mjs in the working directory. Run mnmx init in a Git project with at least one commit to create a starter config, or use --config PATH to select an existing config file. |

**Tie.** Both accurately explain the failure and supported recovery paths without unnecessary internals. Neither suggests checking the working directory first, so both risk prompting unintended config creation.

### Unknown CLI option

| Draft | Message |
| --- | --- |
| Common brief | Unrecognized option: {option}. Run "mnmx --help" to list available options. |
| With the standard | Unrecognized option: {option}. Run mnmx --help to see the supported options. |

**Tie.** Both preserve the literal placeholder and clearly direct users to the correct help command. Quoting the command makes no meaningful difference to recovery or risk.

### Missing If-Match header

| Draft | Message |
| --- | --- |
| Common brief | An If-Match header is required to update or delete an item. GET the same item URL to read the current "version" field, a decimal integer, and use that value in If-Match. |
| With the standard | Updating or deleting an item requires an If-Match header. GET the same item URL to read its current version in the decimal integer field "version". Review the item before retrying your intended operation with that version as the If-Match header value. |

**With the standard.** Both correctly explain how to obtain and supply the version. B adds a useful review step before retrying an update or deletion, reducing the risk of acting on newly discovered state.

### Stale If-Match value

| Draft | Message |
| --- | --- |
| Common brief | The If-Match value differs from the stored version. The operation was refused. GET the item to read its current state and version, then decide whether your intended operation still makes sense. |
| With the standard | The If-Match value does not match the item's current version. Your update or deletion was refused. GET the same item URL and review whether your intended operation still makes sense. If it does, retry with the returned "version" as the If-Match header value. |

**With the standard.** Both correctly say the operation was refused and require reconsideration. A also identifies the same item URL and explains exactly how to retry, explicitly conditional on the operation still making sense, including for DELETE.

The CLI config edit incorporates a point missed by both drafts. Checking the project directory comes before creating any files. For the service, the edited messages keep the review step and use the API's public header and field names.
