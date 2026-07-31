# T000085 -> H000085 Transfer Audit

## Canonical Source

`T000085-intentional-binding-task` is canonical. H000085 is a browser-native re-authoring of its stable `main.py`, `config/config.yaml`, `src/run_trial.py`, and `src/utils.py` after Python build and plot gates passed.

## Alignment Matrix

| Contract | Python canonical | Web port | Status |
|---|---|---|---|
| Identity | T000085 / `intentional-binding-task` | H000085 / same slug | aligned |
| Conditions | baseline action, baseline tone, operant action judgment, operant tone judgment | same four conditions | aligned |
| Block structure | participant-seeded order; 6 practice + 30 scored per condition | same counts and deterministic participant-seeded order | aligned |
| Clock | 60 positions; 2.5 s clockwise period; 12 start positions | same; phase-continuous animated inline SVG | aligned |
| Baseline tone | deterministic 0.2-2.0 s latency | same range and keyed deterministic sampler | aligned |
| Operant outcome | action -> 200 ms -> 1000 Hz, 100 ms tone | same | aligned |
| Critical interval | clock continues until 2.0 s after judged event | same | aligned |
| Report | click one of 60 clock positions within 15 s | same | aligned |
| Error | shortest circular difference x 2500/60 ms | same | aligned |
| Reduced row | one row per logical trial | one row per logical trial | aligned |

## Intentional Web-Only Differences

- PsychoPy line/circle drawing is rendered as an inline SVG image. Negative animation offsets preserve the clock phase across browser stages.
- Python's string-seeded `random.Random` is replaced by a stable FNV-1a hash feeding the shared MT19937-compatible `PythonRandom`; distributions and determinism are retained, while exact per-participant block/start draws may differ between runtimes.
- Serial/loopback triggers are replaced by `browser_event` dispatch.
- Font fallbacks and `wrapWidth` values are expressed for CSS/browser rendering.
- Registration, export, fullscreen controls, abort handling, and audio priming are owned by `psyflow-web`.

## Validation

- Task-local TypeScript compilation: pass.
- TAPS `v0.2.0` Web validation: 5 pass, 0 warning, 0 fail.
- Shared runner production build: pass; 86 HTML tasks discovered.
- Shared runner unit suite: 75 files and 144 tests passed.
- Four-condition stage-branch audit: pass.
- Browser QA: registration, instruction/block screens, animated clock, valid action, action timeout, report timeout, 60-target pointer report, operator abort, reduced/raw result display, and CSV download exercised.
- Browser output: 8 reduced rows and 51 raw stage rows captured during the representative session.
- Browser console: no warnings or errors.

## Integration

`.github/workflows/notify-psyflow-web.yml` dispatches a task update to the shared runner. It expects `TASKBEACON_ORG_DISPATCH_TOKEN` with access to `TaskBeacon/psyflow-web` and `Contents: Read and write`.
