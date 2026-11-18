import { buildTypecheck } from "@agrestic/engine/stdlib";
import { goal } from "./define.ts";

export default goal({ ...buildTypecheck(), serves: ["code.essential"] });
