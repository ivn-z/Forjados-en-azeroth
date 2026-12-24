import "server-only";

function leer(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre}. Mirá .env.example.`);
  }
  return valor;
}

/** La dirección del proyecto y la clave publicable. Se leen al usarlas, para poder compilar sin ellas. */
export const base = {
  get url() {
    return leer("SUPABASE_URL");
  },
  get clave() {
    return leer("SUPABASE_PUBLISHABLE_KEY");
  },
};
