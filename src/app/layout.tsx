import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "AgentReady · Piramal Finance — make any deck AI-readable",
  description:
    "Upload a presentation PDF, get a machine-readable edition — every chart as data, every number as printed. A tool from Piramal Finance.",
  openGraph: {
    title: "AgentReady · Piramal Finance",
    description:
      "Your next deck will be read by AI. Make sure it can be.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
