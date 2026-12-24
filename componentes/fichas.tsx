"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

declare global {
  interface Window {
    whTooltips?: { colorLinks: boolean; iconizeLinks: boolean; renameLinks: boolean };
  }
}

/** Las fichas de Wowhead al pasar por encima de un ítem. Su script se trae recién cuando hay algún ítem en la página. */
export function FichasDeItems() {
  const ruta = usePathname();
  useEffect(() => {
    if (window.whTooltips) {
      return;
    }
    const cargar = () => {
      if (!window.whTooltips && document.querySelector("[data-wowhead]")) {
        window.whTooltips = { colorLinks: false, iconizeLinks: false, renameLinks: false };
        const script = document.createElement("script");
        script.src = "https://wow.zamimg.com/js/tooltips.js";
        script.async = true;
        document.head.append(script);
        vigia.disconnect();
      }
    };
    const vigia = new MutationObserver(cargar);
    vigia.observe(document.body, { childList: true, subtree: true });
    cargar();
    return () => vigia.disconnect();
  }, [ruta]);
  return null;
}
