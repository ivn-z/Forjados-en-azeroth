const suma = (altos: number[]) => altos.reduce((total, alto) => total + alto, 0);

/** Lo que mide una lista de hojas puesta en dos columnas, en orden. */
const enDosColumnas = (altos: number[]) => Math.min(...altos.map((_, i) => Math.max(suma(altos.slice(0, i + 1)), suma(altos.slice(i + 1)))));

/** Cuántas hojas van en las dos primeras columnas para que el tablón quede parejo. Las que siguen van debajo de las solicitudes. */
export function repartir(altos: number[], solicitudes: number): number {
  let mejor = altos.length;
  let menor = Infinity;
  for (let cuantas = altos.length; cuantas > 0; cuantas--) {
    const mide = Math.max(enDosColumnas(altos.slice(0, cuantas)), solicitudes + suma(altos.slice(cuantas)));
    if (mide < menor) [mejor, menor] = [cuantas, mide];
  }
  return mejor;
}
