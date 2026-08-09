import { commandSchema, makeCommand } from "@/lib/protocol";
import { isExpired } from "@/lib/messaging";
import { publishDeviceCommand } from "@/lib/emqx";
import { createServiceClient } from "@/lib/supabase/server";
import { requireDeviceRole } from "@/lib/supabase/user";

export async function POST(req: Request, { params }: { params: Promise<{ deviceId: string }> }) {
  try {
    const { deviceId } = await params;
    const body = await req.json();
    const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
    let requestedBy = "demo-user";

    if (!demoMode) {
      const { user } = await requireDeviceRole(deviceId, ["owner", "operator"]);
      requestedBy = user.id;
    }

    const command = makeCommand(
      deviceId,
      body.type,
      body.payload ?? {},
      requestedBy,
      body.ttlSeconds ?? 30
    );
    commandSchema.parse(command);

    // Frozen contract: never publish an already-expired command (invariant #3).
    if (isExpired(command)) return Response.json({ error: "COMMAND_EXPIRED" }, { status: 400 });

    if (demoMode) return Response.json({ demo: true, command }, { status: 202 });

    const service = createServiceClient();
    const { error: insertError } = await service.from("commands").insert({
      id: command.commandId,
      device_id: deviceId,
      requested_by: requestedBy,
      type: command.type,
      status: "issued",
      expires_at: command.expiresAt
    });
    if (insertError) throw insertError;

    const result = await publishDeviceCommand(command);
    return Response.json({ command, result }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const status = message === "UNAUTHENTICATED" ? 401 : message === "DEVICE_FORBIDDEN" ? 403 : 400;
    return Response.json({ error: message }, { status });
  }
}
