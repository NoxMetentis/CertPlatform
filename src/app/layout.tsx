// app/layout.tsx
import "@/app/globals.css";
import { Providers } from "@/app/providers";
import { Footer } from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import RouteToastBridge from "@/components/RouteToastBridge";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IPv6 Forum Education",
  description: "Education portal",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-background text-foreground antialiased`}
      >
        <Providers>
          <div className="flex min-h-screen flex-col">
            <RouteToastBridge />
            {/* ✅ Header mounted exactly once, here */}
            <Header data-testid="site-header" />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          {/* Sonner portal (single mount) */}
          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}
