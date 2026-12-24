import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { comoGuardar, RECORDAR, SESION } from "./lib/galletas";

/** Las páginas que se ven sin haber entrado. */
const ABIERTAS = ["/ingresar", "/pedir-ingreso", "/invitacion", "/primer-gm"];

/**
 * Corre antes de cada página: renueva la sesión si está por vencer, manda al ingreso a
 * quien no entró y arma la política de contenido. Quién puede ver qué no se decide acá:
 * eso lo hace la base con cada pedido.
 */
export async function proxy(pedido: NextRequest) {
  const numero = Buffer.from(crypto.randomUUID()).toString("base64");
  const politica = armarPolitica(numero);
  const nuevas: { name: string; value: string; options: object }[] = [];
  const cliente = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { name: SESION },
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll(galletas) {
        const recordar = pedido.cookies.get(RECORDAR)?.value === "1";
        galletas.forEach(({ name, value, options }) => {
          pedido.cookies.set(name, value);
          nuevas.push({ name, value, options: comoGuardar(options, recordar) });
        });
      },
    },
  });
  const { data } = await cliente.auth.getSession();

  const { pathname, search } = pedido.nextUrl;
  let respuesta: NextResponse;
  if (!data.session && pedido.method === "GET" && !ABIERTAS.includes(pathname)) {
    const ingreso = new URL("/ingresar", pedido.url);
    if (pathname !== "/" && pathname !== "/raid") {
      ingreso.searchParams.set("volver", pathname + search);
    }
    respuesta = NextResponse.redirect(ingreso);
  } else {
    // Next lee de acá el número de la política y se lo pone a sus propios scripts.
    const cabeceras = new Headers(pedido.headers);
    cabeceras.set("Content-Security-Policy", politica);
    respuesta = NextResponse.next({ request: { headers: cabeceras } });
  }
  nuevas.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
  respuesta.headers.set("Content-Security-Policy", politica);
  return respuesta;
}

/** De dónde puede cargar cosas la página: de acá, los íconos y las fichas de Wowhead, y las guías de su sitio. */
function armarPolitica(numero: string): string {
  const desarrollo = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${numero}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://wow.zamimg.com",
    "img-src 'self' data: https://wow.zamimg.com",
    "font-src 'self' https://wow.zamimg.com",
    `connect-src 'self' https://nether.wowhead.com${desarrollo ? " ws:" : ""}`,
    "frame-src https://wowfguides.com https://www.wowfguides.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|datos/|icon|apple-icon|opengraph-image|favicon.ico|robots.txt).*)"],
};
