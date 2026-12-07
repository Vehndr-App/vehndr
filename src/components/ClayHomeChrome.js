"use client";

import { useEffect } from "react";

/**
 * Keeps the frosted top nav on across the site.
 * Pass hero on the homepage so the bar can go more transparent over the video.
 */
export default function ClayHomeChrome({ hero = false }) {
  useEffect(() => {
    document.documentElement.setAttribute("data-clay-home", "1");
    if (!hero) return undefined;

    document.documentElement.setAttribute("data-clay-hero", "1");
    return () => {
      document.documentElement.removeAttribute("data-clay-hero");
    };
  }, [hero]);

  return null;
}
