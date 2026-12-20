import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Career Graph — Living Professional Identity",
  description:
    "A living representation of your professional evolution. Work becomes evidence, evidence becomes understanding, understanding becomes your career graph.",
  icons: {
    icon: [
      { url: "/favicon.svg?v=2", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
