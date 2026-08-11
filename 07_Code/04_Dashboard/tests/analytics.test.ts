import { describe, it, expect } from "vitest";
import { recommendMinutes, computeStats, computeStreak } from "../lib/analytics";
import type { FocusSession } from "../lib/analytics";
import type { SessionInput } from "../lib/types";

const baseForm: SessionInput = { taskType: "writing", difficulty: "high", energy: "normal", goal: "x", minutes: 25 };

const mk = (over: Partial<FocusSession> & { completed?: boolean }): FocusSession => ({
  deviceId: "afl-a1b2c3",
  selectedMinutes: over.selectedMinutes ?? 35,
  completed: over.completed ?? true,
  distracted: over.distracted ?? false,
  focusScore: over.focusScore ?? 4,
  startedAt: over.startedAt ?? "2026-08-01T09:00:00.000Z",
});

describe("recommendMinutes (explainable rules)", () => {
  it("empty history -> safe minimum", () => {
    const r = recommendMinutes([], baseForm);
    expect(r.minutes).toBe(25);
    expect(r.reason).toMatch(/No history/);
  });

  it("success: high completion + strong focus -> stretch to 45", () => {
    const history: FocusSession[] = [0, 1, 2, 3, 4].map((i) => mk({ focusScore: 5, startedAt: `2026-08-0${i + 1}T09:00:00Z` }));
    const r = recommendMinutes(history, baseForm);
    expect(r.minutes).toBe(45);
    expect(r.reason).toMatch(/stretch/i);
  });

  it("failure: low completion -> drop back to the minimum", () => {
    // 2 completed of 5 -> 40% completion.
    const history: FocusSession[] = [
      mk({ completed: true }), mk({ completed: true }),
      mk({ completed: false }), mk({ completed: false }), mk({ completed: false }),
    ];
    const r = recommendMinutes(history, baseForm);
    expect(r.minutes).toBe(25);
    expect(r.reason).toMatch(/Completion is 40%/);
  });

  it("fatigue: low energy overrides an otherwise-strong history", () => {
    const history: FocusSession[] = [0, 1, 2, 3, 4].map((i) => mk({ focusScore: 5, startedAt: `2026-08-0${i + 1}T09:00:00Z` }));
    const r = recommendMinutes(history, { ...baseForm, energy: "low" });
    expect(r.minutes).toBe(25);
    expect(r.reason).toMatch(/Energy is low/);
  });
});

describe("stats, streaks and badges", () => {
  const now = Date.parse("2026-08-09T12:00:00.000Z");
  const day = (offset: number) => new Date(now - offset * 86_400_000).toISOString();

  it("empty history yields zero stats and no badges", () => {
    const s = computeStats([]);
    expect(s.total).toBe(0);
    expect(s.completed).toBe(0);
    expect(s.completionRate).toBe(0);
    expect(s.currentStreak).toBe(0);
    expect(s.xp).toBe(0);
    expect(s.badges).toEqual([]);
  });

  it("counts a 3-day streak, XP and badges for a strong recent history", () => {
    const history: FocusSession[] = [
      mk({ selectedMinutes: 45, focusScore: 4, startedAt: day(0) }),
      mk({ selectedMinutes: 45, focusScore: 4, startedAt: day(1) }),
      mk({ selectedMinutes: 45, focusScore: 5, startedAt: day(2) }),
      mk({ selectedMinutes: 45, focusScore: 4, startedAt: day(4) }), // gap -> not in streak
      mk({ selectedMinutes: 45, focusScore: 5, startedAt: day(6) }),
    ];
    const s = computeStats(history, now);
    expect(s.total).toBe(5);
    expect(s.completed).toBe(5);
    expect(s.completionRate).toBe(1);
    expect(s.focusMinutes).toBe(225);
    expect(s.currentStreak).toBe(3); // day 0,1,2 consecutive ending today
    expect(s.xp).toBe(5 * (45 * 2) + (4 + 4 + 5 + 4 + 5));
    expect(s.badges).toEqual(["First Focus", "Consistent", "3-Day Streak", "Deep Worker"]);
  });

  it("streak tolerates today not being done yet (counts from yesterday)", () => {
    const sessions = [mk({ startedAt: day(1) }), mk({ startedAt: day(2) })];
    expect(computeStreak(sessions, now)).toBe(2);
    // A gap breaks it (yesterday absent -> streak cannot start).
    expect(computeStreak([mk({ startedAt: day(2) }), mk({ startedAt: day(4) })], now)).toBe(0);
  });
});
