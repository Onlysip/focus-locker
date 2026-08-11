import type { SessionInput } from "./types";
import { PROTOCOL } from "./protocol";

/**
 * Recommendation, gamification and analytics. All pure functions over a
 * FocusSession history so they are fully unit-testable without a database.
 */

export type FocusSession = {
  deviceId: string;
  selectedMinutes: number;
  completed: boolean;
  distracted: boolean;
  focusScore: number; // 1..5
  startedAt: string; // ISO date-time
};

export type Recommendation = { minutes: number; reason: string };

const RECENT_WINDOW = 5;
const DAY_MS = 86_400_000;
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Explainable session-length recommendation. Always returns a PROTOCOL duration. */
export function recommendMinutes(history: FocusSession[], input: SessionInput): Recommendation {
  if (history.length === 0) {
    return { minutes: PROTOCOL.minimumMinutes, reason: "No history yet — start with the minimum safe focus block." };
  }
  const recent = history.slice(-RECENT_WINDOW);
  const completed = recent.filter((s) => s.completed);
  const completionRate = completed.length / recent.length;
  const avgFocus = completed.length ? completed.reduce((a, s) => a + s.focusScore, 0) / completed.length : 0;
  const distractedRate = recent.filter((s) => s.distracted).length / recent.length;
  const fatigued = input.energy === "low" || distractedRate > 0.5;

  if (completionRate < 0.5) {
    return { minutes: PROTOCOL.minimumMinutes, reason: `Completion is ${pct(completionRate)} on recent sessions — drop back to ${PROTOCOL.minimumMinutes} min to rebuild momentum.` };
  }
  if (fatigued) {
    return { minutes: PROTOCOL.minimumMinutes, reason: input.energy === "low" ? "Energy is low — keep the safe minimum block." : "Distraction is high recently — keep the safe minimum block." };
  }
  if (completionRate >= 0.8 && avgFocus >= 4) {
    return { minutes: 45, reason: `Strong recent focus (avg ${avgFocus.toFixed(1)}/5, ${pct(completionRate)} complete) — stretch to 45 min.` };
  }
  return { minutes: 35, reason: `Steady progress (${pct(completionRate)} complete) — try a 35 min block.` };
}

export type Stats = {
  total: number;
  completed: number;
  completionRate: number;
  focusMinutes: number;
  currentStreak: number;
  xp: number;
  badges: string[];
};

function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/** Consecutive days (UTC) with >=1 completed session, ending today or yesterday. */
export function computeStreak(completedSessions: FocusSession[], now: number = Date.now()): number {
  if (completedSessions.length === 0) return 0;
  const days = new Set(completedSessions.map((s) => dayKey(s.startedAt)));
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const key = new Date(now - i * DAY_MS).toISOString().slice(0, 10);
    if (days.has(key)) streak += 1;
    else if (i === 0) continue; // today not done yet — don't break the streak
    else break;
  }
  return streak;
}

function awardBadges(s: Pick<Stats, "completed" | "focusMinutes" | "currentStreak">): string[] {
  const badges: string[] = [];
  if (s.completed >= 1) badges.push("First Focus");
  if (s.completed >= 5) badges.push("Consistent");
  if (s.currentStreak >= 3) badges.push("3-Day Streak");
  if (s.currentStreak >= 7) badges.push("7-Day Streak");
  if (s.focusMinutes >= 200) badges.push("Deep Worker");
  return badges;
}

/** Per-device (pre-filter rows) or overall stats from a FocusSession history. */
export function computeStats(history: FocusSession[], now: number = Date.now()): Stats {
  const total = history.length;
  const completedSessions = history.filter((s) => s.completed);
  const completed = completedSessions.length;
  const completionRate = total ? completed / total : 0;
  const focusMinutes = completedSessions.reduce((a, s) => a + s.selectedMinutes, 0);
  const xp = completedSessions.reduce((a, s) => a + s.selectedMinutes * 2 + s.focusScore, 0);
  const currentStreak = computeStreak(completedSessions, now);
  return { total, completed, completionRate, focusMinutes, currentStreak, xp, badges: awardBadges({ completed, focusMinutes, currentStreak }) };
}
