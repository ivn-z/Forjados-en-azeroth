import "server-only";
import { supabase } from "./supabase";

export interface InfoDeIngreso {
  beta: boolean;
  hay_gm: boolean;
}

/** Si la beta está abierta y si la guild ya tiene GM. Es lo único que se sabe sin haber entrado. */
export async function leerInfo(): Promise<InfoDeIngreso> {
  const { data, error } = await (await supabase()).rpc("ingreso_info");
  if (error) {
    console.error(`[base] ingreso_info: ${error.code} ${error.message}`);
    throw new Error("No se pudo leer la información.");
  }
  return data as InfoDeIngreso;
}
