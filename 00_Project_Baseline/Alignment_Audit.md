# Alignment Audit

## Preserved from the initial brief
- Real phone locker with a normal-unlock minimum of 25 minutes.
- Start input: task type, difficulty, current energy/state, goal.
- Explainable recommendations: 25 / 35 / 45 / 60 minutes.
- Feedback: completed, distracted, focus score, note.
- Dashboard: total minutes, completion, task statistics, recommendation reason, XP, streak, badges, level.
- Serial-first hardware/software integration with optional later Wi-Fi.
- Positive reinforcement; no humiliation, public ranking, or irreversible forced lock.
- Mandatory emergency-release path.

## Hardware baseline now fixed
- Controller: YD-ESP32-23, an ESP32-S3 development board.
- Servo driver: PCA9685 over I2C, default address 0x40.
- Actuator: Micro Servo SG90 on PCA9685 channel 0.
- I2C pin baseline: GPIO8 SDA, GPIO9 SCL.
- Servo rail: external regulated 5 V; logic VCC: 3.3 V; all grounds common.

## Scope clarification
The brief does not specify the exact final box geometry, lid sensor SKU, display SKU, or mechanical latch dimensions. This pack therefore fixes the electronic backbone and gives a mechanically realistic latch principle, while keeping exact CAD dimensions as a measured prototype task.
