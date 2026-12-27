import type { Metadata } from "next";
import { AgentationDevToolbar } from "@/components/agentation-dev";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vendora — Multi-Tenant Commerce & ERP Platform",
  description: "Self-serve storefronts backed by heavy-duty ERP warehouse management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="az" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-foreground antialiased"
      >
        {children}
        <Toaster />
        <AgentationDevToolbar />
      </body>
    </html>
  );
}
