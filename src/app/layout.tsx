import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const mehrNastaliq = localFont({
  src: "../../public/fonts/Mehr_Nastaliq_Web.ttf",
  variable: "--font-mehr-nastaliq",
  display: "block",
  // The font's Windows metrics (ascent 146%, descent 49%) differ from its
  // Mac/Linux ones, which made every label sit lower on Windows. Pin one set.
  declarations: [
    { prop: "ascent-override", value: "107.42%" },
    { prop: "descent-override", value: "63.48%" },
    { prop: "line-gap-override", value: "0%" },
  ],
});

export const metadata: Metadata = {
  title: "قلم برداشتہ | اسامہ گلزار",
  description: "A minimal Urdu poetry portfolio",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3f0" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ur" dir="rtl" className="h-full">
      <body className={`h-full w-full overflow-hidden flex flex-col bg-[var(--background)] ${mehrNastaliq.variable}`} suppressHydrationWarning>
        <div className="flex-1 w-full flex flex-col min-h-0">
          {children}
        </div>
      </body>
    </html>
  );
}
