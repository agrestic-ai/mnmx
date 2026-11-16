# Repair report

Failure classes and scope audited (all goal `ninja-build`):

- `manifest`, `incremental`, `command-change`: prototype-bearing objects confused arbitrary variable and output names with inherited properties. Globals, rule/edge bindings, and persisted state now use prototype-free dictionaries. Audited both variable lookup and command identity persistence.
- `manifest`, `graph`, `order-only`: path normalization retained a trailing slash, splitting aliases at graph lookup. Normalization now removes it for all graph paths, including CLI targets and all input classes.
- `graph`, `failure`, `dry-run`: recursive validation and scheduling overflowed on deep graphs. Iterative postorder validates cycles and constructs dependency promises without recursion; ordering and dry-run validation use the same graph.
- `incremental`, `graph`, `order-only`, `depfile`: dirty propagation ignored an executed producer when its timestamp was restored, while phony timestamps combined sibling outputs and omitted existing phony files. Results now propagate execution through normal dependencies, calculate phony timestamps per named output, and exclude order-only dependencies from dirtiness.
- `implicit`, `depfile`, `failure`: discovered dependency membership masked a missing declared input. Validation now distinguishes declared inputs from discovered-only dependencies even when both name the same path.
- `incremental`, `command-change`, `failure`: prior successful state survived a later failed command. The prior record is invalidated and saved before execution, and replaced only after success.

Executed evidence: the commands in `repair-checks/manifest.json` were each executed via a Node `spawnSync` loop; checks 0000 through 0019 all exited 0 and reported `pass`. An additional Node fixture tested a `constructor` variable and output state over two invocations, cycle rejection, and dry-run rejection of a missing input; all passed. These checks are evidence for the exercised cases, not proof of every possible graph.

Limitations: scope and exclusions remain those in the requirements. State uses `.rebuild-state.json` in the build directory; a fixture using that exact path for its own data may conflict with the implementation. No further independent acceptance checks were available.
