# T000085 / H000085 Alignment

| Area | T000085 source | H000085 implementation | Result |
|---|---|---|---|
| General instruction | `instruction` from canonical config | same text/config stimulus | aligned |
| Condition instruction | four `block_*` stimuli | same text/config stimuli | aligned |
| Practice/scored trials | 6 + 30 per condition | 6 + 30 per condition | aligned |
| Warning/fixation | 1.0 s / 0.5 s | 1.0 s / 0.5 s | aligned |
| Stationary clock | 0.5 s at sampled start | 0.5 s at sampled start | aligned |
| Action response | space, 6.0 s ceiling | space, 6.0 s ceiling | aligned |
| Baseline tone wait | uniform 0.2-2.0 s | uniform 0.2-2.0 s | aligned |
| Action-tone contingency | 200 ms delay | 200 ms delay | aligned |
| Tone | local 1000 Hz / 100 ms WAV | same asset | aligned |
| Post-event clock | 2.0 s from judged event | same, subtracting elapsed tone/delay stages | aligned |
| Report | 60 invisible clock targets, 15 s | 60 transparent clock targets, 15 s | aligned |
| Trial output | action/tone times, actual/report positions, circular errors, validity | same semantic fields | aligned |

## Gate Record

- Task-local TypeScript compilation: PASS.
- TAPS `v0.2.0` Web validation: 5 PASS, 0 WARN, 0 FAIL.
- Shared runner production build: PASS; 86 HTML tasks discovered and bundled.
- Shared runner unit suite: 75 files and 144 tests passed.
- Four-condition branch audit: PASS; baseline and operant stage membership matches the canonical source.
- Browser registration and launch: PASS with participant `185`.
- Browser visual QA: PASS; clock rendered circular at equal width/height, 60 ticks/12 labels, red animated hand, and no overlap.
- Browser response QA: PASS for action timeout/missing-report path and valid space/action plus 0-59 pointer selection path.
- Browser output QA: interrupted session exported 8 reduced trial rows from 51 raw stage rows; canonical timing/error fields were present.
- CSV export: PASS; `H000085-intentional-binding-task_reduced.csv` downloaded successfully.
- Browser console: 0 warnings, 0 errors.

