# An inherited visual language for the task app

[Open the working side-by-side comparison](compare.html). The file opens locally and contains both apps. Choose a viewport and state, then add, complete, edit, or undo a task independently on either side. The preview uses in-memory controllers so one pane cannot overwrite the other. Reset both apps to restore the same fixture.

![The two populated task apps at a desktop viewport](desktop.png)

## What the blind reviewer saw

On November 18, 2026, two fresh read-only Codex sessions using `gpt-6.1-sol` received the same task-app HTML, browser bindings, current CSS and brief. Each supplied a complete replacement stylesheet in one attempt. The shared brief asked for a usable desktop and 360px task list, including empty, completed, filtered, and editing states, with local assets and the existing app behavior. One session also received the resolved tokens, design rules, goal statement and generic visual review rubric from the stdlib. The reference screenshot was reserved for the reviewer.

A third fresh session with the same model saw the [homepage reference](reference.png) and four paired screenshots. It judged visual resemblance and apparent usability separately. A/B placement was random and balanced across pairs. The reviewer had no builder labels or CSS. The public screenshots below put the common brief on the left in every pair. All screenshots were taken offline in the same Chromium runtime, using locally available font fallbacks.

| State | Closest to the homepage | Apparent usability | Deciding observation |
| --- | --- | --- | --- |
| [Populated desktop, 900px](desktop.png) | With the language | Tie | The cream canvas, brown input panel, rust action and tan rules echoed the reference. Both lists exposed the actions and completion state. |
| [Populated mobile, 360px](mobile.png) | With the language | Common brief | The unguided app kept its input and Add task button on one row. Its shorter layout and wider filters made the list easier to scan. |
| [Empty desktop, 900px](empty.png) | With the language | Tie | Both showed the composer, “No tasks,” zero remaining items and filters. |
| [Mobile editing, 360px](edit.png) | With the language | Common brief | The unguided field showed the full selected task title. The beginning was clipped in the guided field. |

Both first drafts passed the registered task-app suite (18 controller cases, two static cases and one Chromium workflow). Neither had horizontal page overflow at the captured widths. Perceived usability is one model review of four states, with no human task-time measurement. The mobile evidence suggests a child language could inherit the paper, ink, type and surface rules while overriding layout for denser editing.

## Reuse

[The stdlib definition](../../../src/visual-language.ts) exposes `defineVisualLanguage`, `mnmxVisualLanguage`, and `visualLanguageGoal`. A language has a name, an ID, named tokens, and rules. A child replaces individual entries and inherits every other entry. Both builder and reviewer see those resolved choices in the goal’s acceptance entries. [Authoring example](../../../README.md#goal-standard-library) · [Review rubric](../../../goals/judges/visual-language.md)

The two first-draft stylesheets are [common brief](plain.css) and [with the mnmx visual language](guided.css). To exercise either original candidate, copy [the maintained app](../../../testbed/projects/task-app/generated) into a temporary directory, replace its `style.css` with the selected stylesheet, and run `npm run testbed:validate -- task-app --source /absolute/path/to/candidate` from the repository root with its browser dependencies available.

## Blind review record

**Desktop**. A was common brief and B was with the language. The reviewer chose B for resemblance and tie for usability.

> B echoes the reference’s cream background, dark brown panel, rust primary button, sans-serif heading and fine tan dividers. Both have legible task rows, clear completion states, labeled actions and accessible-looking filter placement; neither shows a decisive usability advantage.

**Mobile**. A was with the language and B was common brief. The reviewer chose A for resemblance and B for usability.

> A follows the reference’s cream and brown surfaces, rust button and sans-serif typography. B uses a compact input/button row and places broad filter controls above the item count, keeping the entire list interface shorter and easier to scan; A’s stacked composer and taller rows consume more vertical space.

**Empty**. A was with the language and B was common brief. The reviewer chose A for resemblance and tie for usability.

> A matches the reference’s warm background, dark panel header, rust action and restrained borders. Both clearly show 'No tasks,' zero remaining items, a prominent composer and readable filters. B’s larger blank area and A’s more compact panel do not establish a clear usability winner.

**Edit**. A was common brief and B was with the language. The reviewer chose B for resemblance and A for usability.

> B carries the reference’s cream surfaces, brown header, rust button and sans-serif heading. A shows the full selected task text in its focused edit field, while B visibly clips the beginning. A also provides wider filter targets and a more compact layout while preserving clear completion states.

