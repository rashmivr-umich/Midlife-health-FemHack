import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { viewer } from "@/lib/api";
import { roles } from "@/lib/portals";
import { signOut } from "./login/actions";

export default async function Home() {
  const user = await viewer();
  if (user.state === "signed-out") redirect("/login");
  const role = user.state === "ready" && roles.find((item) => user.roles.includes(item));
  if (role) redirect(`/${role}`);
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-12">
      <Brand />
      <Card className="space-y-4">
        <h1 className="font-display text-3xl">{user.state === "unavailable" ? "Workspace unavailable" : "Portal access pending"}</h1>
        <p className="text-muted">{user.state === "unavailable" ? "The application service could not load your account. Refresh to try again." : "This account has no portal role. Check your demo account setup."}</p>
        <form action={signOut}><Button type="submit">Sign out</Button></form>
      </Card>
    </main>
  );
}
