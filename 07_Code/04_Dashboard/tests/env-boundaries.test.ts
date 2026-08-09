import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const envExample = readFileSync(resolve(here, "../.env.example"), "utf8");

function parseEnv(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of src.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    out[key] = value;
  }
  return out;
}

const env = parseEnv(envExample);
const SECRET_HINTS = ["SECRET", "SERVICE_ROLE", "API_KEY", "API_SECRET"];

describe("environment variable boundaries (.env.example)", () => {
  it("exposes only safe public keys to the browser", () => {
    expect(env.NEXT_PUBLIC_DEMO_MODE).toBeDefined();
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeDefined();
    expect(env.NEXT_PUBLIC_SUPABASE_ANON_KEY).toBeDefined();
  });

  it("keeps every server-side secret off the NEXT_PUBLIC_ bus (failure path)", () => {
    // These specific broker/DB secrets must exist and be server-only.
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBeDefined();
    expect(env.EMQX_API_KEY).toBeDefined();
    expect(env.EMQX_API_SECRET).toBeDefined();
    expect(env.EMQX_WEBHOOK_SECRET).toBeDefined();

    // General rule: nothing that smells like a secret is ever public.
    const leaked = Object.keys(env).filter(
      (key) => key.startsWith("NEXT_PUBLIC_") && SECRET_HINTS.some((hint) => key.includes(hint)),
    );
    expect(leaked, `secrets leaked to browser: ${JSON.stringify(leaked)}`).toEqual([]);
  });
});
