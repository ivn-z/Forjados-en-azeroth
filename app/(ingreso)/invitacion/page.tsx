import type { Metadata } from "next";
import { Invitacion } from "@/componentes/ingreso/invitacion";

const descripcion = "Elegí tu main y tu contraseña, y ya estás adentro.";

export const metadata: Metadata = {
  title: "Tengo un código",
  description: descripcion,
  openGraph: { type: "website", siteName: "Forjados en Azeroth", title: "Tu invitación a Forjados en Azeroth", description: descripcion, locale: "es_AR" },
};

export default function Pagina() {
  return <Invitacion />;
}
