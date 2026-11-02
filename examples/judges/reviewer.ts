import { agent } from "../../src/index.ts";

export default agent({
  id: "project-reviewer",
  model: "<pinned model id>",
  prompt: "./judges/reviewer.md",
});
