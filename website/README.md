# mnmx homepage

The homepage for [mnmx.ai](https://mnmx.ai) uses static HTML and CSS with a goal hierarchy drawn from the [error-message design trial](../docs/testbed/errors-humane.md) and examples from the standard library. The landing page has no JavaScript or build step. The project explorer uses browser JavaScript and a generated static snapshot. Google Fonts supplies DM Sans and Manrope; system fonts are the fallback. The example does not show live project data.

The [homepage design goal](../goals/homepage-design.ts) inherits the [mnmx visual language](../src/visual-language.ts) and adds criteria for the Emperador panel and its legibility.

The panel uses a local [marble texture](./emperador-marble.jpg) generated with the built-in ImageGen tool. Its source prompt was:

> A flat, edge-to-edge photographic material scan of honed Dark Emperador marble. Deep espresso and tobacco brown angular breccia, translucent umber patches, and an irregular branching network of fine cream and caramel calcite veins. A hand-sized crop, square, evenly lit, no glare, edges, objects, or lettering.

## Preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory website
```

Open http://127.0.0.1:4173. The page also works directly from `index.html`.

The browser job runs `node --test scripts/website/homepage-browser.mjs` with Playwright and Chromium installed. It checks the headline, navigation, keyboard path to the install command and wrapping of long examples with larger default and minimum text sizes. The check uses system fonts and works offline.

## Hosted documentation

The homepage links to the [goal definition guide](docs/index.html) and its [CLI reference](docs/cli.html). From the repository root, run `npm run docs:build` to regenerate the static pages and downloadable goal bundle, or `npm run docs:check` to check freshness. Both pages work in the local preview above.

Review changes to website copy and CLI help against the [project writing rubric](../goals/judges/crisp-analytical-american-english.md). Read each sentence beside its heading, code example, and controls. Cut it if those already tell the reader the same thing. Check command names, defaults, and exceptions against the implementation.

Edit field explanations in `scripts/website/goal-fields.ts`. Typechecking checks the field list against `GoalSpec`. The generator evaluates the sample evidence with the engine. Both executable help screens and the command reference use the command lists in `src/cli-help.ts` and `packages/harness/src/cli-help.mjs`. The Pages workflow regenerates the docs before packaging the site.

## Standard library

Open [the standard library](library/index.html) to browse public runtime exports from `@mnmx/engine/stdlib`. The index and detail pages work as static HTML. JavaScript adds search, category filters, and copying code examples.

Edit descriptions and examples in `scripts/website/library-entries.mjs`. Evaluation metadata, source excerpts, and reviewer prompts come from the linked library definitions and bundled rubrics. Run `npm run docs:build` after editing library entries, definitions, or rubrics. `npm run docs:check` verifies the generated pages.

## Project explorer

Open `explorer/index.html` to browse the maintained testbed, including from a local checkout. Regenerate the snapshot after changing the registry, goals, or evaluation cases.

```sh
node scripts/website/testbed-catalog.mjs
node scripts/website/testbed-catalog.mjs --check
```

The generator follows the registry, includes the goal statements, acceptance entries and relationships, and counts registered eval cases. It displays examples from visible, stable, breadth and browser suites and labels the historical import baseline with its date. No tests or candidates run in the explorer.

The [testbed registry](../testbed/registry.json) selects the built-in projects and supplies a plain-language summary for each. Maintainers can list additional public repositories and packages in [curated-sources.json](../scripts/website/curated-sources.json) using IDs such as `github:owner/repo` and `npm:@scope/package`. Each selected source publishes `mnmx-goals.json` at its root, as an array of goal definitions or an object with `version: 1`, `name`, `goals`, and an optional project-level `summary`. A bundle can name its top goal with `projectGoal` (a goal ID). The detail screen nests goals by `serves`, labels scoped priorities separately, and retains independent roots. For a single-goal bundle without a summary, the explorer shows the goal statement. The builder also recognizes `goals/goals.json`. It reads the default GitHub branch or latest npm release and includes only explicitly selected sources.

Changes to the registry, goal bundles or eval data on main trigger a rebuild. Once the selection includes external sources, the publishing workflow also refreshes them every four hours. If a fetch or validation fails, the build stops before publishing and visitors keep the last successful catalog. Open explorer tabs check the published snapshot every five minutes while visible.

Use a keyboard to check a release on a phone-sized screen and a desktop. Search for `static-route`, follow the `regexparam-parse` result and save its address. Back should return focus to that result with the filter intact. Reopen the saved address, append `&eval=regexparam-C01` and reload. The evaluation should be visible and focused. Use Shift+Tab to reach Skip to content. Activating it should preserve the address and open goal. The next Tab should reach All projects.

When a catalog refresh replaces a focused result, goal or evaluation, keep focus on the same item if it still exists. If an item has disappeared, check that the reader can continue from the search box, the remaining goal or All projects.

## Cloudflare Pages

The production project is `mnmx`, on the `main` branch. Its public deployment is [mnmx.pages.dev](https://mnmx.pages.dev). The custom hostnames `mnmx.ai` and `www.mnmx.ai` both target `mnmx.pages.dev` through proxied Cloudflare DNS records. Activation requires delegating the domain to Cloudflare at the registrar.

Website changes pushed to main trigger a Cloudflare Pages Direct Upload for mnmx.ai. The deployment records the pushed commit SHA. The same build also publishes a GitHub Pages mirror when that feature is enabled for the repository. The Cloudflare job requires the repository Actions secrets `CLOUDFLARE_API_TOKEN` (Pages edit access) and `CLOUDFLARE_ACCOUNT_ID`. For a manual upload, use an authenticated Wrangler CLI from the repository root.

```sh
public_dir=$(mktemp -d)
node scripts/website/testbed-catalog.mjs
npm run docs:build
node scripts/website/package-site.mjs "$public_dir"
npx wrangler pages deploy "$public_dir" --project-name mnmx --branch main
```

[404.html](404.html) is the page for unknown addresses. Without it, Cloudflare Pages answers them with the homepage and status 200.

After deploying, compare the served files with the packaged directory. Reload a tab opened before deployment with its cache enabled. HTML revalidates, content-hashed assets can be reused for a year, and a changed texture also changes the URL of the stylesheet that references it. The hosted documentation is included in the static deployment.
