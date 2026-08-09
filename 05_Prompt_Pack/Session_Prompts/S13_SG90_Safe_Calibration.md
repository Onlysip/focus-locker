# S13 — SG90 Safe Calibration

## Purpose
安全中位、脉宽边界、锁/解锁角度。

## Read First
- AGENTS.md
- 00_Project_Baseline/Final_Architecture_Decision.md
- 06_Tasks/SESSION_STATE.json
- 06_Tasks/TASKS.md
- The relevant source files under 07_Code

## Preconditions
- Dependencies: S12 completed
- Required gates: pca9685_i2c_detected

## Files to Create or Modify
- Use the repository structure appropriate for this session.
- Update shared schemas/types instead of duplicating protocol constants.
- Write 06_Tasks/Session_Reports/S13_REPORT.md.

## Required Work
1. 安全中位、脉宽边界、锁/解锁角度。
2. Deliver: 校准记录与配置常量。
3. Preserve ESP32 local authority and multi-device isolation.
4. Do not introduce Web Serial as a production path.
5. Add tests for the happy path and one failure path.

## Acceptance Outputs
- Exact files changed.
- Exact commands/tests run and their outputs.
- Evidence paths.
- Updated TASKS.md and SESSION_STATE.json.
- No unverified gate marked true.

## Do Not
- Do not expose EMQX API secrets or Supabase service-role keys to the browser.
- Do not let a cloud command bypass local ESP32 safety checks.
- Do not fabricate hardware, broker, webhook, database, or deployment evidence.
- Do not continue into the next session unless running an authorized multi-session track.
