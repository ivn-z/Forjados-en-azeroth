"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ComponentProps, type PointerEvent } from "react";
import { createPortal } from "react-dom";

type Datos = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** Un link a otra página de acá. Al acercar el puntero o apoyar el dedo ya la va pidiendo: cuando se suelta, casi siempre está. */
export function Enlace({ href, children, ...datos }: Datos) {
  const enrutador = useRouter();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const adelantar = () => enrutador.prefetch(href, { kind: "full" });
  const alejarse = () => clearTimeout(espera.current);
  useEffect(() => alejarse, []);

  /* El puntero que solo pasa por arriba, camino a otro lado, no pide nada. */
  function acercarse({ pointerType }: PointerEvent) {
    if (pointerType === "mouse") {
      espera.current = setTimeout(adelantar, 50);
    } else {
      adelantar();
    }
  }

  return <Link href={href} onPointerEnter={acercarse} onPointerLeave={alejarse} onFocus={adelantar} {...datos}>{children}<SiTarda /></Link>;
}

function SiTarda() {
  return useLinkStatus().pending && <Yendo />;
}

/** Si la otra página tarda, arriba avanza una línea: se ve que el toque funcionó. */
export function Yendo() {
  return createPortal(<div className="yendo" aria-hidden="true" />, document.body);
}
