import { createUserClient } from "@/lib/supabase/user";
import { computeStats } from "@/lib/analytics";

export async function GET(req: Request) {
  try {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return Response.json({ demo: true, stats: computeStats([]) });
    const supabase = await createUserClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });

    const deviceId = new URL(req.url).searchParams.get("deviceId");
    // RLS already restricts to the user's own / membership devices. An optional
    // deviceId narrows to a per-device view (still RLS-scoped).
    let query = supabase
      .from("focus_sessions")
      .select("device_id, selected_minutes, completed, distracted, focus_score, started_at");
    if (deviceId) query = query.eq("device_id", deviceId);
    const { data, error } = await query;
    if (error) throw error;

    const sessions = (data ?? []).map((row) => ({
      deviceId: row.device_id,
      selectedMinutes: row.selected_minutes,
      completed: row.completed,
      distracted: row.distracted,
      focusScore: row.focus_score ?? 0,
      startedAt: row.started_at,
    }));
    return Response.json({ stats: computeStats(sessions) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
