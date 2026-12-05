"use client";

import { useEffect } from "react";

/** Local clay preview: marks the page so the top nav can go frosted/transparent. */
export default function ClayHomeChrome() {
  useEffect(() => {
    document.documentElement.setAttribute("data-clay-home", "1");
    return () => {
      document.documentElement.removeAttribute("data-clay-home");
    };
  }, []);

  return null;
}
