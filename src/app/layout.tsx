import type { Metadata, Viewport } from "next";
import { Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-newsreader",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Silsilah Keluarga | Arsip Kanvas Terbuka",
  description:
    "Pohon silsilah keluarga lintas generasi berbasis kanvas bebas tanpa login. Kenali leluhur, orang tua, saudara, dan kerabat secara kolaboratif.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF8F4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${newsreader.variable} ${plusJakartaSans.variable}`}>
      <body className="bg-primary text-font antialiased">{children}</body>
    </html>
  );
}
