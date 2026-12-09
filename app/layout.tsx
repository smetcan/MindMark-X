import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/sidebar";
import { DialogProvider } from "@/components/dialog-provider";

export const metadata: Metadata = {
  title: "X Bookmark Manager & Mindmap",
  description: "Self-hosted AI-powered Twitter/X bookmark manager and mindmap visualizer",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body className="bg-zinc-950 text-zinc-100 flex min-h-screen antialiased">
        <DialogProvider>
          <Sidebar />
          <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
            {children}
          </main>
        </DialogProvider>
      </body>
    </html>
  );
}