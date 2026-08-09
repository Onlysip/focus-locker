import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const dashboardRoot = resolve(here, "..");

// Production source roots that must never open a serial transport.
const ROOTS = ["lib", "app", "components"];

// Browser serial / USB peripheral APIs. Development-only transports.
const FORBIDDEN = [
  "navigator.serial",
  "navigator.usb",
  "SerialPort",
  "requestPort",
  "WebSerial",
  "claimInterface",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (full.endsWith(".ts") || full.endsWith(".tsx")) out.push(full);
  }
  return out;
}

function productionFiles(): string[] {
  return ROOTS.flatMap((root) => {
    const dir = resolve(dashboardRoot, root);
    try {
      return walk(dir);
    } catch {
      return [];
    }
  });
}

describe("no Web Serial in production client", () => {
  it("production source files never reference a browser serial API", () => {
    const offenders: string[] = [];
    for (const file of productionFiles()) {
      const src = readFileSync(file, "utf8");
      for (const token of FORBIDDEN) {
        if (src.includes(token)) offenders.push(`${file}: ${token}`);
      }
    }
    expect(offenders, JSON.stringify(offenders, null, 2)).toEqual([]);
  });
});
