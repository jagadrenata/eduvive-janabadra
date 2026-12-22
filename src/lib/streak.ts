export const STREAK_MILESTONES = [7, 14, 30, 60, 100] as const;

export type StreakMilestone = (typeof STREAK_MILESTONES)[number];

export function isStreakMilestone(value: number): value is StreakMilestone {
  return (STREAK_MILESTONES as readonly number[]).includes(value);
}

/** Milestone terbaru yang sudah dicapai pada streak saat ini. */
export function latestStreakMilestone(streak: number): StreakMilestone | null {
  let found: StreakMilestone | null = null;
  for (const m of STREAK_MILESTONES) {
    if (streak >= m) found = m;
  }
  return found;
}

/** Milestone berikutnya setelah streak saat ini, atau null bila semua sudah lewat. */
export function nextStreakMilestone(streak: number): StreakMilestone | null {
  return STREAK_MILESTONES.find((m) => m > streak) ?? null;
}

export function streakShareText(input: { name: string; partnerName: string; streak: number; milestone?: number | null }): string {
  const target = input.milestone ?? input.streak;
  return `🔥 Streak ${target} hari di Eduvive Janabadra! ${input.name || "Aku"} dan ${input.partnerName || "partner"} saling menjaga obrolan dan pengingat 12 minggu. #Eduvive #12WeekYear`;
}

/** Kunci localStorage agar animasi perayaan milestone hanya tampil sekali per koneksi. */
export function streakCelebrationKey(connectionId: string, milestone: number): string {
  return `eduvive:streak-celebrated:${connectionId}:${milestone}`;
}
