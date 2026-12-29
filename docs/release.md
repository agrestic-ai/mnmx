# Release preparation

mnmx is an MIT-licensed source repository and the `@mnmx/engine` npm
package. The package is intentionally small: compiled engine code and types,
the README and license, the design, CLI and harness guides, and portable agent
skills. It also includes one optional `mnmx` executable. Importing the
library does not invoke that executable.
Generated testbed programs and historical research evidence stay in the source
repository and are excluded from npm publication.

## Verify a release

```sh
npm ci
npm run check
npm run package:git-smoke
npm pack --dry-run
```

Inspect the tarball file list and smoke-test `mnmx --help` and the demo
`init`, `read`, `check`, and `submit` commands from an installed tarball in a
fresh temporary Git project with a commit. `init` must not overwrite an existing config;
the starter keeps its decisions in a separate bare Git repository. Check a passing local test run,
a failing test run, and missing evidence before relying on the scaffold.

`check` runs typechecking, unit/harness tests, a clean build, package boundary
validation, installed-package/npx smoke tests, and the default maintained testbed suite. Run the additional
integration testbed group with its documented prerequisites before release.
Inspect every failure; a passing subset is not a passing full testbed.

`build` removes stale `dist/` output before compilation. `package:check` checks
npm's actual file list, required entry points and skill files, and excludes
research artifacts, test helpers, test files, and common credential filenames.
It does not replace a review of file contents. `package:smoke` installs the actual
tarball into a temporary consumer and checks library imports, TypeScript declarations,
the executable, and standalone npx initialization. `package:git-smoke` installs a
temporary source-only Git repository and verifies the `prepare` build hook; npm
may fetch the locked build dependencies. CI runs both checks.

`prepare` runs the build for Git installations and `npm pack`. It does not run
the research testbed on consumer installation. `prepublishOnly` runs the full
repository `check` before an npm publication. Build tooling stays in devDependencies;
registry consumers receive compiled code without runtime package dependencies.

Before publishing, review the version and lockfile, public API and CLI changes, license
and attribution for newly copied material, and the resulting tarball. Confirm
the intended npm account and package name. Package metadata points to [agrestic-ai/mnmx](https://github.com/agrestic-ai/mnmx).
Publishing is a separate maintainer action; no release command in this repository
automatically pushes Git changes or publishes to npm. Verify the repository's
remote and intended release branch before pushing. `npx @mnmx/engine` becomes available only after an npm publication has actually succeeded.

## Source repository boundary

The historical `docs/testbed/` and `docs/reconstruction/` trees contain frozen
experiments, including original upstream material, logs, machine-specific paths,
and failed candidates. Their recorded hashes and source identities are evidence;
do not silently rewrite them. The root MIT license covers mnmx's work and
does not replace the licenses retained with third-party material. Review any
additional material's attribution before redistribution.

The maintained `testbed/` tree separates goals, generated source, independent
validators, and provenance. Commit intended generated source changes and their
provenance; leave temporary execution output ignored. Regeneration requires an
explicit builder and is separate from routine credential-free validation.

## Publish a GitHub release

The README, the website and the changelog link to the two release files, and
the harness guide names them, so the files must exist before `main` names them.
A published file is never replaced, because lockfiles hold its hash.

1. From one commit, run `npm run build`, then `npm pack --ignore-scripts` and
   `npm pack ./packages/harness --ignore-scripts`. Both packages must come from
   that same commit, and `npm run package:check` must pass on it.
2. Create the tag `vX.Y.Z` and the GitHub release, attaching
   `mnmx-engine-X.Y.Z.tgz` and the harness tarball in the same step.
3. Only then move `main` to the commit that names those files.

`package:check` reads the README, the website, the harness guide and the newest
changelog section (older sections name older files). It fails when an install link names a version other than the
package versions, or when the harness does not accept the engine version.
