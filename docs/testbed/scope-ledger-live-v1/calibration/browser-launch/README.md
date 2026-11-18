# Browser launch calibration

Before live model dispatch, all 17 inherited Mermaid reviewer probes produced
infrastructure failures on the pinned original. The base visible/held-out suites
passed. The diagnostic logs show Chromium headless shell 1234 failing during
ANGLE/Vulkan initialization (`VK_EXT_metal_surface`, `VK_KHR_surface`, and
`EGL_NOT_INITIALIZED`).

The launch matrix isolates the configured `--single-process` option as the
trigger in this environment. A simple SVG with Latin, emoji and CJK text is
rendered, measured and screenshotted with each variant. Legacy flags fail;
default flags, `--no-sandbox` alone, and `--no-sandbox --no-zygote` pass, each producing
a 7,866-byte screenshot. Adding `--disable-gpu` to legacy flags still
fails; forcing ANGLE Metal also succeeds. We select removing `--single-process`
as the smallest launch-only change. This is a tested trigger, not a claim about
why the host's GPU environment changed since earlier experiments.

`probes/` contains separately versioned copies of the 17 inherited programs,
changing only that one launch flag. Every calibrated program passes against the
pinned original. Two preserved known-bad candidates still fail their expected
checks: v13 attempt 2's Unicode wrap/surrogate defect and v14 attempt 2's clipped
self-message glyphs. Frozen candidate identities match their original seals.
No scoped assertion, expected result, goal, historical probe or candidate was
changed. `probe-calibration.json` binds old/new hashes, command evidence, original
results, known-bad results and the browser executable hash.

The new experiment adapter prompt now recommends `--no-sandbox --no-zygote` and
warns against `--single-process`. Its previous bytes are archived as
`review-with-scope-before-browser-calibration.mjs`. The experiment owner must
promote these calibrated copies into a new diagnostic corpus with refreshed
hashes; the originally failed baseline and inherited source copies remain intact.
