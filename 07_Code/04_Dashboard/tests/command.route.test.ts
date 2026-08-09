import { describe, it, expect, afterEach } from "vitest";
import { POST } from "../app/api/devices/[deviceId]/commands/route";

const KEY = "NEXT_PUBLIC_DEMO_MODE";
afterEach(() => { process.env[KEY] = "true"; });

function call(deviceId: string, body: unknown) {
  const req = new Request(`http://localhost/api/devices/${deviceId}/commands`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(req, { params: Promise.resolve({ deviceId }) });
}

describe("POST /api/devices/[deviceId]/commands (demo mode)", () => {
  it("happy: generates a canonical command and accepts it (202)", async () => {
    process.env[KEY] = "true";
    const res = await call("afl-a1b2c3", { type: "START_SESSION", payload: { minutes: 25 }, ttlSeconds: 30 });
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(body.command.deviceId).toBe("afl-a1b2c3");
    expect(body.command.commandId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.command.protocolVersion).toBe("1.0");
  });

  it("failure: rejects an already-expired command (400 COMMAND_EXPIRED)", async () => {
    process.env[KEY] = "true";
    const res = await call("afl-a1b2c3", { type: "UNLOCK", payload: {}, ttlSeconds: 0 });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("COMMAND_EXPIRED");
  });
});
