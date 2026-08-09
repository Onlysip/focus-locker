import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROTOCOL } from "../lib/protocol";

const here = fileURLToPath(new URL(".", import.meta.url));
const canonicalPath = resolve(here, "../../06_Shared_Protocol/protocol.json");
const canonical = JSON.parse(readFileSync(canonicalPath, "utf8"));

describe("shared protocol parity (single source of truth)", () => {
  it("dashboard PROTOCOL matches the canonical 06_Shared_Protocol/protocol.json", () => {
    expect(PROTOCOL.version).toBe(canonical.version);
    expect(PROTOCOL.topicPrefix).toBe(canonical.topicPrefix);
    expect(PROTOCOL.minimumMinutes).toBe(canonical.minimumMinutes);
    expect(PROTOCOL.commandTtlSeconds).toBe(canonical.commandTtlSeconds);
    expect([...PROTOCOL.durations]).toEqual(canonical.durations);
    expect([...PROTOCOL.topics]).toEqual(canonical.topics);
  });
});
