import { compatibilitySlice } from "@agrestic/engine/stdlib";

export default compatibilitySlice({
  project: "p-timeout",
  scope: "README.md",
  owner: "op:kyle",
  nextReview: { on: "replay-evaluated" },
  focus: "Make settlement, timeout and cancellation cleanup follow the documented promise contract.",
  goals: [
    {
      id: "p-timeout-resolve",
      acceptance: {
        resolve: "Input fulfillment before timeout returns its value.",
      },
    },
    {
      id: "p-timeout-reject",
      acceptance: {
        reject: "Input rejection before timeout retains the original error.",
      },
    },
    {
      id: "p-timeout-timeout",
      acceptance: {
        timeout: "An unsettled promise rejects TimeoutError after the deadline.",
      },
    },
    {
      id: "p-timeout-message",
      acceptance: {
        message: "String messages customize TimeoutError; Error messages reject with that same Error.",
      },
    },
    {
      id: "p-timeout-silent",
      acceptance: {
        silent: "message false resolves undefined on timeout.",
      },
    },
    {
      id: "p-timeout-fallback",
      acceptance: {
        fallback: "A timeout adopts fallback return value or rejection.",
      },
    },
    {
      id: "p-timeout-validate",
      acceptance: {
        validate: "Zero, negative, NaN or string milliseconds reject TypeError.",
      },
    },
    {
      id: "p-timeout-clear",
      acceptance: {
        clear: "clear disables the timeout while allowing later input settlement.",
      },
    },
    {
      id: "p-timeout-abort",
      statement: "Aborting rejects with signal reason; already aborted signals take precedence.",
      acceptance: {
        abort: "Aborting rejects with signal reason; already aborted signals take precedence. Even when the signal is already aborted and its reason wins, observe a later losing input rejection so it cannot become an unhandledRejection or terminate a standalone Node process.",
      },
    },
    {
      id: "p-timeout-cancel",
      acceptance: {
        cancel: "Timing out calls an input cancel method.",
      },
    },
    {
      id: "p-timeout-infinity",
      acceptance: {
        infinity: "Infinity disables the timer and adopts the input.",
      },
    },
  ],
});
