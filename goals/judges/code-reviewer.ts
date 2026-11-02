import { agent } from "@agrestic/engine";

export default agent({
  id: "code-reviewer",
  model: "claude-fable-5-1",
  prompt: "./judges/code-reviewer.md",
});
