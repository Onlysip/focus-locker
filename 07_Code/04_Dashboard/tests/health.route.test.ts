import { describe, it, expect, afterEach } from "vitest";
import { GET } from "../app/api/health/route";

const KEY = "NEXT_PUBLIC_DEMO_MODE";

afterEach(() => {
  // Leave the env as we found it (example ships demo mode on).
  process.env[KEY] = "true";
});

describe("GET /api/health", () => {
  it("happy path: reports service identity and demo mode on", async () => {
    process.env[KEY] = "true";
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe("adaptive-focus-locker");
    expect(body.demoMode).toBe(true);
    expect(typeof body.time).toBe("string");
  });

  it("edge path: demoMode flag follows NEXT_PUBLIC_DEMO_MODE=false", async () => {
    process.env[KEY] = "false";
    const res = await GET();
    const body = await res.json();
    expect(body.demoMode).toBe(false);
  });
});
