import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { armarZip } from "@/lib/zip";

/** El addon para descomprimir en AddOns. Se arma al publicar, con lo que hay en addon/ForjadosSync. */
export const dynamic = "force-static";

export function GET() {
  const carpeta = join(process.cwd(), "addon", "ForjadosSync");
  const archivos = readdirSync(carpeta).sort().map((nombre) => ({ nombre: `ForjadosSync/${nombre}`, contenido: readFileSync(join(carpeta, nombre)) }));
  return new Response(new Uint8Array(armarZip(archivos)), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="ForjadosSync.zip"' },
  });
}
