import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, IBM_Plex_Sans_Thai } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { TopProgressBar } from "@/components/top-progress-bar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Klass — ห้องเรียนออนไลน์",
  description: "ระบบจัดการห้องเรียนออนไลน์สำหรับครูและนักเรียน พร้อมระบบส่งงาน ให้คะแนน และแจ้งเตือน",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${ibmPlexSansThai.variable} font-sans antialiased bg-slate-950 text-slate-100 min-h-screen selection:bg-indigo-500 selection:text-white`}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
        <Toaster />
      </body>
    </html>
  );
}