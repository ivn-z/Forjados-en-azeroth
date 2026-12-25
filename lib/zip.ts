import { crc32 } from "node:zlib";

/* Un ZIP con archivos sin comprimir: alcanza para unos pocos textos y no hace falta ninguna librería. */

const FECHA = ((2026 - 1980) << 9) | (12 << 5) | 25; // siempre la misma: así el mismo contenido da el mismo archivo
const EN_UTF8 = 0x0800;

export function armarZip(archivos: { nombre: string; contenido: Uint8Array }[]): Buffer {
  const cuerpo: Buffer[] = [];
  const indice: Buffer[] = [];
  let lugar = 0;
  for (const { nombre, contenido } of archivos) {
    const suyo = Buffer.from(nombre);
    // Versión, opciones, sin comprimir, hora, fecha, suma de control, los dos tamaños y el largo del nombre.
    const datos = Buffer.alloc(26);
    datos.writeUInt16LE(20, 0);
    datos.writeUInt16LE(EN_UTF8, 2);
    datos.writeUInt16LE(FECHA, 8);
    datos.writeUInt32LE(crc32(contenido), 10);
    datos.writeUInt32LE(contenido.length, 14);
    datos.writeUInt32LE(contenido.length, 18);
    datos.writeUInt16LE(suyo.length, 22);
    const ubicacion = Buffer.alloc(14);
    ubicacion.writeUInt32LE(lugar, 10);
    cuerpo.push(Buffer.from("PK\x03\x04", "latin1"), datos, suyo, Buffer.from(contenido));
    indice.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), datos, ubicacion, suyo);
    lugar += 4 + datos.length + suyo.length + contenido.length;
  }
  const lista = Buffer.concat(indice);
  const cierre = Buffer.alloc(22);
  cierre.write("PK\x05\x06", "latin1");
  cierre.writeUInt16LE(archivos.length, 8);
  cierre.writeUInt16LE(archivos.length, 10);
  cierre.writeUInt32LE(lista.length, 12);
  cierre.writeUInt32LE(lugar, 16);
  return Buffer.concat([...cuerpo, lista, cierre]);
}
