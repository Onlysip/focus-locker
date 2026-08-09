"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("Signing in...");
    try {
      const supabase = getBrowserSupabase();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace("/");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return <form className="card" onSubmit={submit}>
    <h1>Adaptive Focus Locker</h1>
    <p className="small">Sign in to reach the devices assigned to your account.</p>
    <label>Email <input type="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
    <br /><br />
    <label>Password <input type="password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
    <br /><br />
    <button type="submit">Sign in</button>
    <p className="small">{message}</p>
  </form>;
}
