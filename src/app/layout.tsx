import type { Metadata } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { branding } from "@/config/branding";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: branding.productName, template: `%s | ${branding.productName}` },
  applicationName: branding.productName,
  description: branding.description,
  creator: branding.copyrightHolder,
  icons: {
    icon: branding.favicon,
    ...(branding.appleIcon && { apple: branding.appleIcon }),
  },
  openGraph: { title: branding.productName, description: branding.description, siteName: branding.productName, type: "website" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Script id="migrate-legacy-theme" strategy="beforeInteractive">
          {`(() => {
            try {
              const key = 'encifone-theme';
              if (localStorage.getItem(key)) return;
              const legacy = localStorage.getItem('theme');
              const theme = legacy === 'dark' ? 'professional-dark' :
                legacy === 'light' ? 'professional-light' : legacy;
              const themes = ['aurora', 'professional-dark', 'professional-light'];
              if (!themes.includes(theme)) return;
              localStorage.setItem(key, theme);
              document.documentElement.classList.remove(...themes);
              document.documentElement.classList.add(theme);
            } catch {}
          })();`}
        </Script>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
