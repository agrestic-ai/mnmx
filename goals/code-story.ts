import { goal } from "./define.ts";

/**
 * Understandable behavior, explicit contracts and verifiable change, judged
 * through five focused qualities: narrative, essential, focus, fidelity and
 * cost. Each review can explain its evidence and impact independently.
 */
export default goal({
  id: "code.story",
  statement:
    "Clarity is the default: the package makes understandable, maintainable behavior rather than clever code its measure of success. " +
    "A reader can explain what users may rely on, the contracts and states that preserve it, and how a plausible change can be reasoned about and verified. " +
    "Straightforward solutions are preferred; complexity earns its place through a concrete requirement or evidenced benefit. Different implementations may satisfy these qualities.",
  serves: ["recoverable"],
});
