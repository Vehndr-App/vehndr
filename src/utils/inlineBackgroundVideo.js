/**
 * Keep muted hero clips playing inside the page.
 * TikTok / some iOS in-app browsers otherwise open Apple’s full-screen player
 * when a new <video> starts. Safe for Safari + Chrome — same muted inline autoplay.
 */
export const INLINE_BACKGROUND_VIDEO_ATTRS = {
  autoPlay: true,
  muted: true,
  loop: true,
  playsInline: true,
  controls: false,
  preload: "auto",
  disablePictureInPicture: true,
  // Extra WebKit / Android WebView hints (React passes these through as attributes)
  "webkit-playsinline": "true",
  "x5-playsinline": "true",
  "x5-video-player-type": "h5",
  "x5-video-player-fullscreen": "false",
};

export function prepareInlineBackgroundVideo(el) {
  if (!el) return;

  el.muted = true;
  el.defaultMuted = true;
  el.playsInline = true;
  el.controls = false;
  el.disablePictureInPicture = true;
  el.setAttribute("playsinline", "true");
  el.setAttribute("webkit-playsinline", "true");
  el.setAttribute("muted", "");
  el.setAttribute("x5-playsinline", "true");
  el.setAttribute("x5-video-player-type", "h5");
  el.setAttribute("x5-video-player-fullscreen", "false");

  if ("disableRemotePlayback" in el) {
    try {
      el.disableRemotePlayback = true;
    } catch {
      // ignore
    }
  }
}

/** Exit native fullscreen if a host browser tries to steal the hero clip. */
export function bindInlineBackgroundVideoGuards(el) {
  if (!el) return () => {};

  const exitNativeFullscreen = () => {
    try {
      if (
        typeof el.webkitExitFullscreen === "function" &&
        el.webkitDisplayingFullscreen
      ) {
        el.webkitExitFullscreen();
      }
    } catch {
      // ignore
    }
    try {
      if (document.fullscreenElement === el && document.exitFullscreen) {
        document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const onWebkitBegin = (event) => {
    // Prefer preventing / immediately exiting — keeps page chrome visible
    if (event && typeof event.preventDefault === "function") {
      event.preventDefault();
    }
    exitNativeFullscreen();
    // Blur next tick in case the webview already presented the player
    window.setTimeout(exitNativeFullscreen, 0);
    window.setTimeout(exitNativeFullscreen, 50);
  };

  el.addEventListener("webkitbeginfullscreen", onWebkitBegin);
  el.addEventListener("fullscreenchange", exitNativeFullscreen);

  return () => {
    el.removeEventListener("webkitbeginfullscreen", onWebkitBegin);
    el.removeEventListener("fullscreenchange", exitNativeFullscreen);
  };
}

/**
 * Soft autoplay for background heroes.
 * Avoid el.load() — forced reloads are what often trigger TikTok’s fullscreen player.
 */
export function startInlineBackgroundVideo(el) {
  if (!el) return () => {};

  prepareInlineBackgroundVideo(el);
  const unbindGuards = bindInlineBackgroundVideoGuards(el);

  const tryPlay = () => {
    prepareInlineBackgroundVideo(el);
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  };

  tryPlay();
  el.addEventListener("canplay", tryPlay);
  el.addEventListener("loadeddata", tryPlay);

  return () => {
    el.removeEventListener("canplay", tryPlay);
    el.removeEventListener("loadeddata", tryPlay);
    unbindGuards();
  };
}
