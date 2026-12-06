import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { signOut } from "./actions";
import { LoginForm } from "./login-form";

export default async function Login({ searchParams }: { searchParams: Promise<{ signout?: string }> }) {
  const { signout } = await searchParams;
  return (
    <main className="grid min-h-dvh items-center bg-[radial-gradient(ellipse_at_top_left,var(--color-lavender),transparent_60%)] px-5 py-12">
      <div className="mx-auto grid w-full max-w-4xl items-center gap-9 md:grid-cols-2">
        <section className="space-y-5">
          <Brand />
          <h1 className="max-w-md font-display text-4xl leading-tight sm:text-5xl">Support through perimenopause and menopause</h1>
          <p className="max-w-sm text-base text-muted">This development workspace uses synthetic demo accounts and fictional health data.</p>
        </section>
        <Card className="shadow-[0_18px_56px_#572d6317]">
          <h2 className="font-display text-3xl">Sign in</h2>
          {signout === "retry" && <form action={signOut} className="mt-4 grid gap-2">
            <p role="alert" className="text-sm text-error">Sign-out did not complete. Try again.</p>
            <Button type="submit">Retry sign-out</Button>
          </form>}
          <LoginForm />
        </Card>
      </div>
    </main>
  );
}
