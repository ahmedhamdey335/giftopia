"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/features/auth/auth-provider";
import { useTheme } from "@/lib/theme-client";

export function Providers({ children }: { children: ReactNode }) {
  const theme = useTheme();

  return (
    <AuthProvider>
      {children}
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </AuthProvider>
  );
}
