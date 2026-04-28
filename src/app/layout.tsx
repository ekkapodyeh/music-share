import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Song Request",
  description: "Search a song and add it to the host's Spotify queue"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
