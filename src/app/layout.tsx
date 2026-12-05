import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { Toaster } from "sonner";
import { getPublicBusinessSettings } from "@/lib/catalog/queries";
import { SwRegistrar } from "@/components/SwRegistrar";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  return {
    title: {
      default: settings.name,
      template: `%s | ${settings.name}`,
    },
    description: settings.metaDescription || settings.tagline,
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: settings.name,
    },
    formatDetection: { telephone: false },
    icons: {
      icon: [
        { url: "/icon.png", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: "/apple-icon.png",
    },
  };
}

/** Viewport export (theme-color, viewport) is separate from Metadata in Next 16. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#667eea" },
    { media: "(prefers-color-scheme: dark)", color: "#764ba2" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-dvh flex flex-col font-sans bg-background text-foreground">
        {children}
        <Toaster richColors position="top-right" />
        <SwRegistrar />
        <Suspense fallback={null}>
          <PwaInstallPrompt />
        </Suspense>
      </body>
    </html>
  );
}
