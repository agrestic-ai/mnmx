import { goal } from "./define.ts";

/**
 * The README's "Why", as goals: the reasons the engine exists. They are the
 * roots of the serves graph, so every other goal says which of them it is
 * for, and feedback rolls up to something worth wanting.
 */
export default [
  goal({
    id: "goal.loops",
    statement:
      "Work runs on goal loops: define a goal and its constraints, decide and act, collect feedback, and refine the decisions and the trajectory. " +
      "Goals nest, and a parent loop steers its children from their feedback. Within delegated authority and available resources, discover alternatives, compare expected benefit and cost against waiting, verify the result and change course in light of observed effects. Look for consequential gaps outside the queue, including needs the written goals miss. Compare independent product use with where resources went, including unsuccessful attempts. Reconsider project direction and shared priorities on timescales appropriate to their cost and risk. Test recommendations against later decisions and product results. Keep proposals separate from authorized goal changes.",
  }),
  goal({
    id: "constraints",
    statement: "Goals state constraints and decision rules rather than steps, so an agent can explore the space while knowing its limits.",
  }),
  goal({
    id: "recoverable",
    statement:
      "Goals plus records let anyone rebuild and re-justify the work: the rationale behind each change is kept, and the behavior people rely on is kept as holds.",
  }),
  goal({
    id: "compliance.monitored",
    statement:
      "Compliance is monitored, not assumed: long-lived goals are checked against their constraints mechanically, with certificates that are records " +
      "and an audit trail that names who did what.",
  }),
  goal({
    id: "attributed",
    statement: "Work is shared among agents and operators, and every record names the actor and the person accountable for it.",
  }),
  goal({
    id: "atomic",
    statement:
      "Work on a goal lands whole or not at all. A worker starts only what it can finish, or rescopes it until it can; unfinished work is kept " +
      "for resumption, and nothing partial reaches the workspace.",
  }),
  goal({
    id: "policy.as.goals",
    statement: "Policy and principles are one graph of goals: a goal inherits constraints by referencing another, and holds only tighten.",
  }),
  goal({
    id: "data.over.time",
    statement: "Measurements are recorded over time, so the trajectory and velocity of improvement are visible and bounds move on evidence rather than opinion.",
  }),
];
