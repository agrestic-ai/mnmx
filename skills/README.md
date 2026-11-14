# Agrestic agent skills

Two portable skills are included:

- [`agrestic/SKILL.md`](agrestic/SKILL.md): integrate the engine and operate a
  project's existing goal/check/submit workflow.
- [`goal-replay/SKILL.md`](goal-replay/SKILL.md): derive goals from an existing
  project, prepare independent checks, and reconstruct its functionality with
  fresh builders and reviewers through the standalone harness.

Copy the entire chosen directory, including `goal-replay/references/`. The
skills do not install packages, supply credentials, or grant signing authority.
They guide an agent that already has a suitable execution environment.

## Install locally

| Host | Project skill location | Personal skill location | Invoke |
| --- | --- | --- | --- |
| Codex | `.agents/skills/agrestic/SKILL.md` | `~/.agents/skills/agrestic/SKILL.md` | `$agrestic` |
| Claude Code | `.claude/skills/agrestic/SKILL.md` | `~/.claude/skills/agrestic/SKILL.md` | `/agrestic` |

Copy from this checkout, for example:

```sh
mkdir -p /path/to/project/.agents/skills /path/to/project/.claude/skills
cp -R skills/agrestic skills/goal-replay /path/to/project/.agents/skills/
cp -R skills/agrestic skills/goal-replay /path/to/project/.claude/skills/
```

Create the destination `skills` directory first if needed. A project can
commit either or both copies. The `SKILL.md` format is shared, so their
contents should remain identical. Codex and Claude Code can also select the
skill automatically when its description matches a request.

For ChatGPT desktop, use this folder as the source for a standalone skill in
the app's Skills interface. For distribution in ChatGPT Chat
and Work across web and mobile, package the skill in an OpenAI plugin and
follow that product's plugin installation and review process. This repository
does not contain a plugin manifest or claim a published listing. A ZIP of this
folder is only a transport artifact, not an installable ChatGPT plugin. Claude
Code also has its own plugin packaging option; the local skill above needs no
plugin manifest.

## Run Agrestic

The target project needs Node.js 22.18 or later and an installed, built copy
of `@agrestic/engine`, or the package's optional CLI supplied by `npx` after
publication; `GitStore` also needs `git` and a bare or server-side repository.
This repository can be built with `npm ci && npm run build`. The
agent's host must be allowed to read the target project and execute its
harness. Keys, trusted identities, tests and approvals belong to that
project's harness. A text-only chat can use the skill to draft and review
integration files, but cannot make an engine verdict or land a change.
The [CLI guide](../docs/cli.md) explains the ephemeral `init` scaffold and
the config contract for a durable project harness.

For a goal-driven rebuild, ask: "Use goal-replay to capture this project’s
public behavior as goals and prepare a standalone reconstruction run. Keep
source and held-out checks out of the builder bundle." Add "run it" when you
want live model calls. See the [standalone harness guide](../docs/standalone-harness.md).

See the [root README](../README.md#try-it-locally) for a local example and
the [harness guide](../docs/harness.md) for production workflow details.

## Authoritative skill format references

- [OpenAI: build skills](https://learn.chatgpt.com/docs/build-skills)
- [OpenAI: package plugins](https://developers.openai.com/plugins/build/plugins)
- [Claude Code: skills](https://code.claude.com/docs/en/skills)
