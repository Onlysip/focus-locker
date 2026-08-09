"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { makeCommand, PROTOCOL } from "@/lib/protocol";
import { classifyStatus, statusLabel, selectDefaultDevice } from "@/lib/fleet";
import { validActions, stateLabel } from "@/lib/stateMachine";
import { MockFleet } from "@/lib/mockFleet";
import { recommendMinutes } from "@/lib/analytics";
import { CloudFleetClient } from "@/lib/cloudFleetClient";
import type { Fleet } from "@/lib/fleetTransport";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Device, SessionInput } from "@/lib/types";

const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function Dashboard() {
  const router = useRouter();
  const fleet = useRef<Fleet>(demoMode ? new MockFleet() : new CloudFleetClient());
  // Demo mode seeds the initial list synchronously (SSR-friendly, no flash);
  // production loads the authorized fleet after auth resolves.
  const [devices, setDevices] = useState<Device[]>(() => (fleet.current.kind === "mock" ? (fleet.current as MockFleet).snapshot() : []));
  const [selected, setSelected] = useState(() => selectDefaultDevice(devices));
  const [log, setLog] = useState<string[]>([]);
  const [loading, setLoading] = useState(fleet.current.kind !== "mock");
  const [form, setForm] = useState<SessionInput>({ taskType: "writing", difficulty: "high", energy: "normal", goal: "Finish essay outline", minutes: PROTOCOL.minimumMinutes });
  const current = devices.find(device => device.id === selected) ?? devices[0];
  const allowedActions = current ? validActions(current.state) : [];
  const rec = useMemo(() => recommendMinutes([], form), [form]);

  // Unified fleet lifecycle. The mock already has its seed list, so it only
  // subscribes; the cloud loads the authorized fleet then subscribes to Realtime.
  useEffect(() => {
    const subscribe = () => fleet.current.subscribe(next => {
      setDevices(next);
      setSelected(prev => selectDefaultDevice(next, prev));
    });
    if (fleet.current.kind === "mock") return subscribe();

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const list = await fleet.current.list();
        if (!active) return;
        setDevices(list);
        setSelected(prev => selectDefaultDevice(list, prev));
      } catch (error) {
        if (active) setLog(previous => [`LOAD ERROR: ${errorMessage(error)}`, ...previous]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const unsubscribe = subscribe();
    return () => { active = false; unsubscribe(); };
  }, []);

  async function send(type: "GET_STATUS" | "START_SESSION" | "UNLOCK" | "EMERGENCY_UNLOCK") {
    if (!current) return;
    try {
      const payload = type === "START_SESSION" ? { ...form, minutes: form.minutes } : {};
      const command = makeCommand(current.id, type, payload);
      await fleet.current.send(command); // mock or cloud: same path
      setLog(previous => [`${new Date().toLocaleTimeString()} ${current.id} ${type} ${command.commandId}`, ...previous].slice(0, 12));
    } catch (error) {
      setLog(previous => [`ERROR ${current.id}: ${errorMessage(error)}`, ...previous]);
    }
  }

  async function signOut() {
    if (demoMode) return;
    await getBrowserSupabase().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return <main className="shell">
    <header className="header">
      <div><h1>Adaptive Focus Locker</h1><p className="small">Wi-Fi multi-device dashboard — {fleet.current.kind === "mock" ? "Mock Fleet" : "Production Cloud"}</p></div>
      <div className="row">{current && <span className="card">Selected: <b>{current.displayName}</b></span>}{!demoMode && <button className="secondary" onClick={signOut}>Sign out</button>}</div>
    </header>

    <h2>Device Fleet</h2>
    {loading && <p>Loading authorized devices...</p>}
    {!loading && devices.length === 0 && <article className="card">No devices are assigned to this account.</article>}
    <section className="grid">{devices.map(device => <article key={device.id} className={`card device ${device.id === selected ? "active" : ""}`} onClick={() => setSelected(device.id)}>
      <h3>{device.displayName}</h3>
      <div className={`status ${classifyStatus(device)}`}>{statusLabel(classifyStatus(device))}</div>
      <p>{device.state}</p><div className="metric">{device.remainingSeconds}s</div>
      <p className="small">{device.id} · RSSI {device.rssi} dBm · fw {device.firmwareVersion}</p>
    </article>)}</section>

    {current && <>
      <h2>Session Control</h2>
      <section className="grid">
        <article className="card">
          <label>Task <input value={form.taskType} onChange={event => setForm({ ...form, taskType: event.target.value })} /></label><br /><br />
          <label>Goal <input value={form.goal} onChange={event => setForm({ ...form, goal: event.target.value })} /></label><br /><br />
          <label>Length <select value={form.minutes} onChange={event => setForm({ ...form, minutes: Number(event.target.value) })}>{PROTOCOL.durations.map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>
          <p className="small">Recommendation: {rec.minutes} min — {rec.reason}</p>
          <div className="row"><button onClick={() => send("START_SESSION")} disabled={!allowedActions.includes("START_SESSION")}>Start</button><button onClick={() => send("UNLOCK")} className="secondary" disabled={!allowedActions.includes("UNLOCK")}>Normal unlock</button><button onClick={() => send("EMERGENCY_UNLOCK")} className="secondary" disabled={!allowedActions.includes("EMERGENCY_UNLOCK")}>Emergency</button></div>
        </article>
        <article className="card"><h3>Selected Device</h3><p className="metric">{stateLabel(current.state)}</p><p className="small">state: {current.state}</p><p>Remaining: {current.remainingSeconds}s</p><p className="small">Production commands pass through authenticated Next.js Route Handlers and device membership checks before EMQX publish.</p></article>
      </section>
    </>}

    <h2>Command Audit</h2><pre className="timeline">{log.join("\n") || "No commands yet."}</pre>
  </main>;
}
