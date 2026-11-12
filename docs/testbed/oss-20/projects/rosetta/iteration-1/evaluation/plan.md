# Independent evaluation plan

Prepared from iteration bundle README/goals and fixed acceptance cases before inspecting frozen implementation or builder report.

Run unchanged stable probes against frozen root, then independently extract archived original and run original-adapter. Add at least three scoped edge/negative probes mapped to existing acceptance IDs, and run identical assertions against both. Assert public values and errors without implementation similarity. Respect explicit exclusions. Retain command logs, raw mapped results, original rerun and independent probe source. Review failures against exact acceptance language; distinguish baseline defects and evaluator assumptions from ignored requirements. Review broader contracts with compound and boundary examples. Do not alter frozen source or fixed suite.
