import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { armarZip } from "../lib/zip.ts";

/** Lee un ZIP por su índice, como lo hace quien lo abre. */
function abrir(zip: Buffer) {
  const cierre = zip.length - 22;
  assert.equal(zip.readUInt32LE(cierre), 0x06054b50);
  const archivos: Record<string, string> = {};
  let lugar = zip.readUInt32LE(cierre + 16);
  for (let cuantos = zip.readUInt16LE(cierre + 10); cuantos > 0; cuantos -= 1) {
    assert.equal(zip.readUInt32LE(lugar), 0x02014b50);
    const [suma, largo, nombre, inicio] = [zip.readUInt32LE(lugar + 16), zip.readUInt32LE(lugar + 24), zip.readUInt16LE(lugar + 28), zip.readUInt32LE(lugar + 42)];
    assert.equal(zip.readUInt32LE(inicio), 0x04034b50);
    const desde = inicio + 30 + zip.readUInt16LE(inicio + 26);
    const contenido = zip.subarray(desde, desde + largo);
    assert.equal(crc32(contenido), suma);
    archivos[zip.toString("utf8", lugar + 46, lugar + 46 + nombre)] = contenido.toString("utf8");
    lugar += 46 + nombre;
  }
  assert.equal(lugar, cierre);
  return archivos;
}

test("el ZIP del addon se abre y trae lo mismo que se le puso", () => {
  const archivos = { "ForjadosSync/Banco.lua": "-- pestañas\n", "ForjadosSync/vacío.txt": "", "ForjadosSync/ForjadosSync.toc": "## Interface: 16001\r\n" };
  assert.deepEqual(abrir(armarZip(Object.entries(archivos).map(([nombre, contenido]) => ({ nombre, contenido: Buffer.from(contenido) })))), archivos);
});
