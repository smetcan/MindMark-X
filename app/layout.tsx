import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { FontSizeProvider } from "@/context/FontSizeContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { DialogProvider } from "@/components/dialog-provider";
import AppShell from "@/components/app-shell";

export const metadata: Metadata = {
  title: "MindMark X — X Yer İmi & Zihin Haritası",
  description: "Self-hosted AI-powered Twitter/X bookmark manager and mindmap visualizer",
};

const FOUC_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem('mindmark-theme')||'obsidian';if(raw==='dark')raw='obsidian';var valid=['light','warm-paper','slate-night','nordic-blue','deep-emerald','obsidian','system'];if(valid.indexOf(raw)===-1)raw='obsidian';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=raw==='system'?(prefersDark?'obsidian':'light'):raw;var darkThemes=['slate-night','nordic-blue','deep-emerald','obsidian'];var isDark=darkThemes.indexOf(resolved)!==-1;var root=document.documentElement;root.setAttribute('data-theme',resolved);root.classList.toggle('dark',isDark);root.style.colorScheme=isDark?'dark':'light';if(localStorage.getItem('mindmark-sidebar-collapsed')==='true'){root.classList.add('sidebar-collapsed');}var scaleIdx=parseInt(localStorage.getItem('mindmark-ui-scale-index')||'2',10);var scales=['85%','92%','100%','110%','120%'];if(!isNaN(scaleIdx)&&scaleIdx>=0&&scaleIdx<scales.length){root.style.setProperty('--ui-scale-percent',scales[scaleIdx]);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#09090b" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: FOUC_INIT_SCRIPT }} />
      </head>
      <body className="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
        <ThemeProvider>
          <FontSizeProvider>
            <SidebarProvider>
              <DialogProvider>
                <AppShell>{children}</AppShell>
              </DialogProvider>
            </SidebarProvider>
          </FontSizeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
