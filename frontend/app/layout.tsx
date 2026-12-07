import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "HerCircle",
  description: "HerCircle wellbeing and support workspace",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      {/* Browser writing assistants can add attributes directly to body before hydration. */}
      <body suppressHydrationWarning className="bg-background font-sans text-foreground antialiased">{children}</body>
    </html>
  );
}
