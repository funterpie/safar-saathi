import type { MetadataRoute } from "next";

// Lets phones "Add to Home Screen" with the Safar Saathi logo and open the app full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Safar Saathi",
    short_name: "Safar Saathi",
    description: "Karachi bus companion: pay by QR, plan trips, share your ride with family.",
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/logo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
