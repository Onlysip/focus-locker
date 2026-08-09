import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createUserClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase public environment is incomplete");
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try {
          for (const item of items) cookieStore.set(item.name, item.value, item.options);
        } catch {
          // Server Components cannot always set cookies. Middleware may refresh them.
        }
      }
    }
  });
}

export async function requireDeviceRole(deviceId: string, allowed: Array<"owner" | "operator" | "viewer">) {
  const supabase = await createUserClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("UNAUTHENTICATED");
  const { data, error } = await supabase
    .from("device_memberships")
    .select("role")
    .eq("device_id", deviceId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data || !allowed.includes(data.role)) throw new Error("DEVICE_FORBIDDEN");
  return { user, role: data.role, supabase };
}
