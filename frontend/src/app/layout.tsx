import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { STORAGE_KEYS } from "@/lib/config";
import { THEME_COLORS } from "@/lib/theme";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const sans = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Giftopia | Handmade resin, designed by you", template: "%s | Giftopia" },
  description:
    "Design your own handmade resin keepsake: keychains, trays, coasters, notebooks and more. Poured by hand in Egypt.",
};

export const viewport: Viewport = {
  themeColor: THEME_COLORS.light,
};

const themeScript = `(function(){try{var s=localStorage.getItem(${JSON.stringify(STORAGE_KEYS.theme)});var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);var c=d?${JSON.stringify(THEME_COLORS.dark)}:${JSON.stringify(THEME_COLORS.light)};var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute("content",c);}else{document.addEventListener("DOMContentLoaded",function(){var n=document.querySelector('meta[name="theme-color"]');if(n)n.setAttribute("content",c);},{once:true});}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>
          <Suspense fallback={<div className="h-16 border-b border-border/70 bg-background/90" />}>
            <SiteHeader />
          </Suspense>
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
