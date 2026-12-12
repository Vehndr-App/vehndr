"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

const ANCHOR_KEY = "vehndr-category-scroll-anchor";

/** Stash where a category block was on screen before the filter navigation. */
export function stashCategoryScrollAnchor(sectionId, top) {
  try {
    sessionStorage.setItem(
      ANCHOR_KEY,
      JSON.stringify({ sectionId, top, at: Date.now() })
    );
  } catch {
    // ignore private-mode / storage errors
  }
}

/** After home re-renders with a filter, keep the category under your finger. */
export function RestoreCategoryScrollAnchor({ watchKey = "" }) {
  useEffect(() => {
    let raw;
    try {
      raw = sessionStorage.getItem(ANCHOR_KEY);
      if (raw) sessionStorage.removeItem(ANCHOR_KEY);
    } catch {
      return undefined;
    }
    if (!raw) return undefined;

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }

    const { sectionId, top, at } = parsed || {};
    if (!sectionId || typeof top !== "number") return undefined;
    // Ignore stale anchors (e.g. back/forward from minutes ago)
    if (typeof at === "number" && Date.now() - at > 4000) return undefined;

    const settle = () => {
      const next = document.getElementById(sectionId);
      if (!next) return false;
      const delta = next.getBoundingClientRect().top - top;
      if (Math.abs(delta) > 1) {
        window.scrollBy(0, delta);
      }
      return true;
    };

    // RSC navigation + image layout can land late — keep correcting briefly.
    settle();
    const timers = [50, 160, 400, 800, 1400].map((ms) =>
      window.setTimeout(settle, ms)
    );

    let observer;
    const startObserving = () => {
      const next = document.getElementById(sectionId);
      if (!next || typeof ResizeObserver === "undefined") return;
      observer = new ResizeObserver(() => settle());
      observer.observe(next);
    };
    startObserving();
    const observeRetry = window.setTimeout(startObserving, 200);
    const stopObserve = window.setTimeout(() => {
      if (observer) observer.disconnect();
    }, 1800);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(observeRetry);
      window.clearTimeout(stopObserve);
      if (observer) observer.disconnect();
    };
  }, [watchKey]);

  return null;
}

/**
 * Home category filter link that keeps the section under your finger
 * instead of letting the page jump when other rows disappear.
 */
export default function CategoryFilterLink({
  href,
  className,
  children,
  sectionId,
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const handleClick = (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();

    const section =
      (sectionId && document.getElementById(sectionId)) ||
      event.currentTarget.closest("section");
    if (section && sectionId) {
      stashCategoryScrollAnchor(sectionId, section.getBoundingClientRect().top);
    }

    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  };

  return (
    <Link href={href} scroll={false} onClick={handleClick} className={className}>
      {children}
    </Link>
  );
}
