import { redirect } from "next/navigation";
import { getProfile, requireActiveCycle } from "@/lib/data";
import { cycleWeek, todayIn, WEEKS } from "@/lib/schedule";

export default async function ReflectionIndex() {
  const cycle = await requireActiveCycle();
  const profile = await getProfile();
  const week = cycleWeek(cycle.start_date, todayIn(profile.timezone));
  redirect(`/refleksi/${Math.min(Math.max(week, 1), WEEKS + 1)}`);
}
