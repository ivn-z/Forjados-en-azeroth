import { NextResponse, type NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";

/** Lo que sugiere el buscador mientras se escribe. Va por GET, así un pedido viejo no hace esperar al nuevo. */
export async function GET(pedido: NextRequest) {
  const texto = pedido.nextUrl.searchParams.get("texto")?.slice(0, 100) ?? "";
  if (texto.trim().length < 2) {
    return NextResponse.json([]);
  }
  const { data, error, status } = await (await supabase()).rpc("items_buscar", { p_texto: texto });
  return error || data === null ? NextResponse.json([], { status: error ? status : 401 }) : NextResponse.json(data);
}
