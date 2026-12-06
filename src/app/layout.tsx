import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const mehrNastaliq = localFont({
  src: "../../public/fonts/Mehr_Nastaliq_Web.ttf",
  variable: "--font-mehr-nastaliq",
  display: "block",
});

export const metadata: Metadata = {
  title: "قلم برداشتہ | اسامہ گلزار",
  description: "A minimal Urdu poetry portfolio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ur" dir="rtl" className="h-full">
      <body className={`h-full w-full overflow-hidden flex flex-col bg-[var(--background)] ${mehrNastaliq.variable}`} suppressHydrationWarning>
        <div className="flex-1 w-full flex flex-col pb-2 min-h-0">
          {children}
        </div>
      </body>
    </html>
  );
}
