/**
 * Pure helpers for non-intrusive PWA install visibility.
 */

const PRIVATE_ROUTE_PREFIXES = ["/admin", "/login", "/auth"] as const;

const NON_SAFARI_IOS_TOKENS =
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat/i;

export function isPrivateInstallRoute(
  pathname: string,
  allowAdmin = false,
): boolean {
  const blocked = allowAdmin
    ? PRIVATE_ROUTE_PREFIXES.filter((p) => p !== "/admin")
    : PRIVATE_ROUTE_PREFIXES;
  return blocked.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Returns true only for genuine iOS/iPadOS Safari, excluding third-party iOS
 * browsers and in-app WebViews (WhatsApp, Instagram, Facebook, Google App)
 * where Safari's Share -> Add to Home Screen menu does not apply.
 */
export function isRealIosSafari(
  userAgent: string,
  platform = "",
  maxTouchPoints = 0,
): boolean {
  const isIosDevice =
    /iphone|ipad|ipod/i.test(userAgent) ||
    (platform === "MacIntel" && maxTouchPoints > 1);

  if (!isIosDevice) return false;
  if (NON_SAFARI_IOS_TOKENS.test(userAgent)) return false;

  return /safari/i.test(userAgent) && /applewebkit/i.test(userAgent);
}
