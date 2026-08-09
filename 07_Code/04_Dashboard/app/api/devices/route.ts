import { createUserClient } from "@/lib/supabase/user";
import { mapMembershipsToDevices } from "@/lib/deviceRegistry";

export async function GET() {
  try {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return Response.json({ demo: true, devices: [] });
    const supabase = await createUserClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401 });

    const { data: memberships, error } = await supabase
      .from("device_memberships")
      .select("role, devices(id, display_name, firmware_version, device_state(state, online, remaining_seconds, last_seen_at, payload))")
      .eq("user_id", user.id);
    if (error) throw error;

    // Only devices reachable through this user's memberships are surfaced
    // (multi-device isolation). See lib/deviceRegistry.ts.
    const devices = mapMembershipsToDevices(memberships ?? []);
    return Response.json({ devices });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
