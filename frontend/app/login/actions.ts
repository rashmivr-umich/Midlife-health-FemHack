"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionClient } from "@/lib/session";

const credentials = z.object({ email: z.email().max(254), password: z.string().min(1).max(256) });

export async function signIn(_previous: string, form: FormData) {
  const input = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!input.success) return "Enter a valid email address and your password.";

  try {
    const auth = await sessionClient(true);
    const { error } = await auth.auth.signInWithPassword(input.data);
    if (error?.status === 400 || error?.status === 401 || error?.status === 422) {
      return "The email or password is incorrect.";
    }
    if (error) return "Sign-in is temporarily unavailable. Try again.";
  } catch {
    return "Sign-in is temporarily unavailable. Try again.";
  }
  redirect("/");
}

export async function signOut() {
  const auth = await sessionClient(true);
  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) return redirect("/login?signout=retry");
  redirect("/login");
}
