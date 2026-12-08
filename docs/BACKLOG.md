# Backlog and acceptance

## Phase 1 — implemented
- Strict TS model (54 stickers in 3D coordinates), simple notation and virtual adapter.
- CSS 3D and 2D net, camera manipulation and simulated gyro.
- Manual / virtual timer, session creation, history and basic statistics, JSON import/export and CSV export.
- IndexedDB snapshot and validation; local standalone server; MIT license.
- Raw GATT diagnostic; 29 unit/integration-domain tests pass.

## Phase 1 — outstanding before acceptance
- Verify npm install, lockfile, React/Vite build and cubing.js random-state generation; cross-check independent model with KPuzzle and decide rendering approach.
- Run browser test on Windows; check actual IndexedDB persistence and export/import round trip; visual check on desktop/mobile and 60fps measurements.
- Implement inspection option and long-press touch timer; full turn animations, color customization, i18n extraction, filters/advanced sort, multi-tab-safe indexed data model and compact independent movement streams.
- Connect GAN i4 for raw diagnostic, record accessible services/packets; validate no unexpected errors.

## Phase 2 — v0.2.7 candidate, hardware acceptance pending
- GEN4 GATT notifications: decrypt, state/move/gyro decode; verified against the tester's previous capture, gyro rotations confirmed on hardware in v0.2.2.
- Physical timer with solved-state starting requirement, exact target checking, correction of wrong scramble moves, device timestamp timing and final snapshot confirmation.
- Recorded solves with timing provenance, live cumulative TPS and received move count, 3D replay from the scramble and logged moves with speed, step and seek controls.
- Interrupt on packet gap, inconsistent state, disconnect, invalid device clock or missing final snapshot. Recovery on next full state; do not reconstruct missing turns or save compromised solves.
- Browser workflow and synthetic GATT UI test pass; real Windows Chrome BLE solve and replay, persistence after browser restart, hardware clock precision, Marathon mode, actual layer animation and recovery of missing movement history remain to verify or implement. Battery support not yet implemented.
- Acceptance: one physical complete solve, saved and replayed to solved in 3D; explicit user approval before phase 3.

## Phase 3 — v0.3.0 candidate, physical acceptance pending
- Phase 2 accepted by the tester before starting phase 3.
- 41 generated F2L classes, 57 OLL, 21 PLL, 10 two-look OLL and 6 two-look PLL exercises. Visuals generated from the sticker model. Fixed F2L target, phase-specific success predicates; verified catalogue alternatives and custom algorithms.
- Guided connected preparation, virtual and manual training, reaction/execution timing, case progress, history and statistics, repeat/random/weighted selection and optional AUF. Separate attempt records in additive snapshot schema.
- 82 Node tests plus synthetic Chromium training workflow (ten PLL attempts, mocked storage reload). Physical GAN and real IndexedDB validation pending.
- Outstanding: standard F2L numbering, arbitrary slot / random angle / mirror variants, automatic arbitrary-state solver, fully independent per-mode metrics and richer trend analysis. No phase 4 before tester acceptance.

## Phase 4 — not started
PWA installability / offline asset cache, Android hardware tests, packaging if necessary.

## Phase 5 — not started
CFOP phase analysis, performance and other supported brands.

## v0.3.5 — Initial CFOP report (requested before Phase 4)
- State-checkpoint phase report with 4 nested pairs, all cross colours, time/move/TPS splits and incomplete-stream refusal. Computed on demand for existing complete GAN/virtual solves. No storage migration.
- Physical acceptance of Phase 3 and the new UI/report pending. Phase 4 packaging not started. More advanced CFOP intent detection, reaction/pause analysis and longitudinal phase comparisons remain future work.

## Phase 4 — v0.4.0 candidate
- User approved transition after 0.3.9. Free TPS, PWA manifest/icons and offline cache, mobile safe-area navigation, documented local USB/HTTPS test path implemented.
- Windows/Android install, physical GAN training, actual offline relaunch and persistence acceptance pending. Phase 5 not started.
