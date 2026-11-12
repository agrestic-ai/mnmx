# Release preparation

Agrestic is an MIT-licensed source repository and the `@agrestic/engine` npm
package. The package is intentionally small: compiled engine code and types,
the README and license, the design and harness guides, and portable agent skills.
Generated testbed programs and historical research evidence stay in the source
repository and are excluded from npm publication.

## Verify a release

```sh
npm ci
npm run check
npm pack --dry-run
```

`check` runs typechecking, unit/harness tests, a clean build, package boundary
validation, and the default maintained testbed suite. Run the additional
integration testbed group with its documented prerequisites before release.
Inspect every failure; a passing subset is not a passing full testbed.

`build` removes stale `dist/` output before compilation. `package:check` checks
npm's actual file list, required entry points and skill files, and excludes
research artifacts, test helpers, test files, and common credential filenames.
It does not replace a review of file contents.

Before publishing, review the version and lockfile, public API changes, license
and attribution for newly copied material, and the resulting tarball. Confirm
the intended npm account and package name. No repository URL is invented in
package metadata; add it when the public hosting location is established.
Publishing is a separate maintainer action; no release command in this repository
automatically pushes Git changes or publishes to npm.

## Source repository boundary

The historical `docs/testbed/` and `docs/reconstruction/` trees contain frozen
experiments, including original upstream material, logs, machine-specific paths,
and failed candidates. Their recorded hashes and source identities are evidence;
do not silently rewrite them. The root MIT license covers Agrestic's work and
does not replace the licenses retained with third-party material. Review any
additional material's attribution before redistribution.

The maintained `testbed/` tree separates goals, generated source, independent
validators, and provenance. Commit intended generated source changes and their
provenance; leave temporary execution output ignored. Regeneration requires an
explicit builder and is separate from routine credential-free validation.
