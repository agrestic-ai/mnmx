import { buildTypecheck } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";

export default goal({ ...buildTypecheck(), serves: ["code.essential"] });
