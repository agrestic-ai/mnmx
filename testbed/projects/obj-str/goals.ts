import { compatibilitySlice, javascriptCompatibilityReadme } from "@agrestic/engine/stdlib";

const scope = "Convert enumerable object keys with JavaScript truthy values to a space-delimited class-name string. Include inherited enumerable string keys, preserving JavaScript enumeration order.";
const bundle = compatibilitySlice({
  project: "obj-str",
  scope: "README.md",
  owner: "op:kyle",
  nextReview: { on: "replay-evaluated" },
  focus: "Make class-string construction follow the documented enumeration order, including inherited enumerable keys, and truthiness rules.",
  goals: [{
    id: "obj-str-classes",
    statement: scope,
    acceptance: {
      "include-truthy": "Truthy object entries select their keys separated by single spaces.",
      "exclude-falsey": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded.",
      "truthy-objects": "Objects, arrays and functions are truthy; only their entry names appear.",
      "mixed-spacing": "Falsey entries do not introduce leading, trailing or duplicate separator spaces.",
      "empty-null": "Empty object, null, undefined and booleans return empty string.",
      "literal-keys": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace.",
      "enumeration-order": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys.",
      "inherited-enumerable": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored.",
      "unchanged-input": "Serialization leaves input unchanged and repeated calls reflect current truthiness.",
    },
  }],
});

export default {
  ...bundle,
  readme: javascriptCompatibilityReadme(bundle, {
    introduction: `# obj-str reconstruction requirements

Implement the scoped JavaScript library with Node.js 22+ ESM. Supply package.json with type=module and a root index.js exposing this public API:

default export objstr(input) -> string.`,
    packagePolicy: "Use no network services at runtime. No build step should be necessary to import index.js. Dependencies are optional, but declare any needed packages.",
    scope,
    exclusions: "Babel optimization plugin, classnames/clsx recursive arrays or variadic input, symbol keys and distribution formats.",
  }),
};
