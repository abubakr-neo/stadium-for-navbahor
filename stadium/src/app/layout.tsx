import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Navbahor 3D Stadium — Virtual Ticket Booking Platform",
  description:
    "Explore Navbahor Central Stadium (Namangan, Uzbekistan) in interactive 3D, inspect exact pitch sightlines from any seat, and reserve match tickets online.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className={`${jakarta.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#040915] text-slate-100 antialiased">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
