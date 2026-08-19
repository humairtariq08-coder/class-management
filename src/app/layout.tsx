import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ServiceWorkerRegistration } from "@/components/shared/service-worker-registration";
import { WebVitalsReporter } from "@/components/shared/web-vitals-reporter";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "ClassSync",
    template: "%s · ClassSync",
  },
  description:
    "One reliable place for schedules, syllabi, assignments, submissions, resources and class updates.",
  openGraph: {
    title: "ClassSync · Your class, finally organized.",
    description:
      "The official academic hub for BSCS fifth-semester schedules, courses, assignments and updates.",
    type: "website",
  },
  applicationName: "ClassSync",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ClassSync",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#4f46e5" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="classsync-theme" strategy="beforeInteractive">
          {`(function(){try{var saved=localStorage.getItem('classsync-theme');var dark=saved?saved==='dark':window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light';}catch(e){}})();`}
        </Script>
        {children}
        <WebVitalsReporter />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
