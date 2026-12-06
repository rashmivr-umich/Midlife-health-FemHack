"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signIn } from "./actions";

export function LoginForm() {
  const [message, action, pending] = useActionState(signIn, "");
  return (
    <form action={action} className="mt-7 grid gap-4">
      <label className="grid gap-1.5 text-sm font-semibold" htmlFor="email">Email address
        <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold" htmlFor="password">Password
        <input id="password" name="password" type="password" autoComplete="current-password" maxLength={256} required />
      </label>
      {message && <p role="alert" className="text-sm font-medium text-error">{message}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
