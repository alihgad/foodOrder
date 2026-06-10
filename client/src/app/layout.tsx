import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { LanguageProvider } from "@/context/LanguageContext";
import Navbar from "@/components/layout/Navbar";

const latinFont = localFont({
  src: [
    { path: "./fonts/segoeui-latin.ttf", weight: "400", style: "normal" },
    { path: "./fonts/segoeui-latin-bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-latin",
  display: "swap",
});

const arabicFont = localFont({
  src: [
    { path: "./fonts/tahoma-ar.ttf", weight: "400", style: "normal" },
    { path: "./fonts/tahoma-ar-bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FoodOrder - Team Food Ordering Made Easy",
  description: "Order food together with your team",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body suppressHydrationWarning className={`${latinFont.variable} ${arabicFont.variable}`}>
        <LanguageProvider>
          <AuthProvider>
            <ToastProvider>
              <Navbar />
              <main className="min-h-[calc(100vh-4rem)]">{children}</main>
            </ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
