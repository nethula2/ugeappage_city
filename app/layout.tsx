import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Poppins, JetBrains_Mono } from "next/font/google";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans"
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono"
});

export const metadata: Metadata = {
  title: "UGE APPAGE CITY",
  description: "Private urban real-estate & city exchange."
};

export default function RootLayout({
  children
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${mono.variable}`}
      style={{ ["--font-display" as string]: "var(--font-sans)" }}
    >
      <body className="font-sans antialiased selection:bg-[#abeb17] selection:text-black">
        {children}
      </body>
    </html>
  );
}
