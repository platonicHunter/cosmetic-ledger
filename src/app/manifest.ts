import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ledger Book — Inventory & POS Suite",
    short_name: "Ledger Book",
    description: "Retail POS, Inventory & Accounting Suite",
    start_url: "/",
    display: "standalone",
    background_color: "#0F121D",
    theme_color: "#E11D48",
    icons: [
      {
        src: "/web-app-manifest-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/web-app-manifest-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}