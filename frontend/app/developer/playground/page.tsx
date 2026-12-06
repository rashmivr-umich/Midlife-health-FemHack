import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { Playground } from "./playground";

export default async function DeveloperPlayground() {
  const host = (await headers()).get("host");
  if (process.env.NODE_ENV !== "development" || !host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  return <Playground />;
}
