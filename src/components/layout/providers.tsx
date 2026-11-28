"use client";

import { ThemeProvider } from "next-themes";
import { useEffect, type ReactNode } from "react";
import { toast, Toaster } from "sonner";
import { consumeFlash } from "@/components/shared/use-commit-watchdog";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    const message = consumeFlash();
    if (message) toast.success(message);
  }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      <Toaster richColors position="bottom-right" closeButton />
    </ThemeProvider>
  );
}
