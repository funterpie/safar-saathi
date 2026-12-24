import type { Metadata } from "next";
import { Archivo, Reddit_Sans, Spline_Sans_Mono, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["700", "800"],
});
const reddit = Reddit_Sans({
  variable: "--font-reddit",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});
const spline = Spline_Sans_Mono({
  variable: "--font-spline",
  subsets: ["latin"],
  weight: ["600"],
});
const arabic = Noto_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "Safar Saathi",
  description: "Bus companion: pay with points, share your trip, help the next bus arrive sooner.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${reddit.variable} ${spline.variable} ${arabic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
