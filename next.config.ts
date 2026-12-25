import type { NextConfig } from "next";

const configuracion: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    // La lista más larga que se pega en el banco entra de sobra.
    serverActions: { bodySizeLimit: "1mb" },
    // Al acercarse a un link se pide la página (componentes/enlace.tsx). Lo que se pidió así vale medio minuto.
    staleTimes: { static: 30 },
  },
  async redirects() {
    // SoftReserve fue una página aparte: los links que quedaron por ahí llevan a las raids.
    return [{ source: "/softreserve", destination: "/raid", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default configuracion;
