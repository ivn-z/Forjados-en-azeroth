/** El número que vino en la dirección, o null si no vino o no es un número. */
export function numero(valor: string | string[] | undefined): number | null {
  return typeof valor === "string" && /^\d{1,15}$/.test(valor) ? Number(valor) : null;
}
