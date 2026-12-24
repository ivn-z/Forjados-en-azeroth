import { readFileSync } from "node:fs";
import pg from "pg";

/* Carga en la base local el catálogo de ítems, o lo actualiza. Para la publicada: docs/DEPLOYMENT.md. */
const base = new pg.Client({ connectionString: process.env.BASE_DE_PRUEBA ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
await base.connect();
const { rows: [{ items }] } = await base.query("select app.gldite_cargar($1::jsonb) as items",
  [readFileSync(new URL("../public/datos/items.json", import.meta.url), "utf8")]);
console.log(`Catálogo: ${items} ítems nuevos o cambiados.`);
await base.end();
