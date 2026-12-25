import { NextResponse, type NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";

/** Le pide a la base que vuelva a mirar las listas de softres.it. No es una acción: esas van de a una, y esta haría esperar a las demás. */
export async function POST(pedido: NextRequest) {
  const { evento, ya } = await pedido.json().catch(() => ({}));
  const { data, error, status } = await (await supabase()).rpc("reservas_revisar", { p_evento: Number.isInteger(evento) ? evento : null, p_ya: ya === true });
  return error ? NextResponse.json(null, { status }) : NextResponse.json({ lectura: data });
}
