import type { Metadata } from "next";
import "./globals.css";
import { YMAPS_SDK_URL } from "@/features/city-globe";

export const metadata: Metadata = {
  title: "Placebo25",
  description: "",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api-maps.yandex.ru" crossOrigin="" />
        <link rel="dns-prefetch" href="https://api-maps.yandex.ru" />
        <link rel="preconnect" href="https://core-renderer-tiles.maps.yandex.net" crossOrigin="" />
        <link rel="dns-prefetch" href="https://core-renderer-tiles.maps.yandex.net" />
        {/* Async preload Yandex Maps SDK — начинает качаться до гидратации. */}
        <script async src={YMAPS_SDK_URL} />
      </head>
      <body>{children}</body>
    </html>
  );
}
