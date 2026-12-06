import { describe, expect, it } from "vitest";
import { isPrivateInstallRoute, isRealIosSafari } from "./pwa-install";

describe("isPrivateInstallRoute", () => {
  it("matches admin, login, and auth routes", () => {
    expect(isPrivateInstallRoute("/admin")).toBe(true);
    expect(isPrivateInstallRoute("/admin/products")).toBe(true);
    expect(isPrivateInstallRoute("/login")).toBe(true);
    expect(isPrivateInstallRoute("/auth/error")).toBe(true);
  });

  it("allows /admin only when allowAdmin is true", () => {
    expect(isPrivateInstallRoute("/admin", true)).toBe(false);
    expect(isPrivateInstallRoute("/admin/products", true)).toBe(false);
    expect(isPrivateInstallRoute("/login", true)).toBe(true);
    expect(isPrivateInstallRoute("/auth/error", true)).toBe(true);
  });

  it("allows public catalog routes", () => {
    expect(isPrivateInstallRoute("/")).toBe(false);
    expect(isPrivateInstallRoute("/catalog")).toBe(false);
    expect(isPrivateInstallRoute("/catalog/regular-samosa")).toBe(false);
  });
});

describe("isRealIosSafari", () => {
  it("matches genuine iPhone Safari", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
    expect(isRealIosSafari(ua)).toBe(true);
  });

  it("matches iPadOS desktop-mode Safari", () => {
    const ua =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
    expect(isRealIosSafari(ua, "MacIntel", 5)).toBe(true);
    expect(isRealIosSafari(ua, "MacIntel", 0)).toBe(false);
  });

  it("rejects Chrome/Edge/in-app WebViews on iOS", () => {
    const chromeIos =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.0.0 Mobile/15E148 Safari/604.1";
    const instagramWebView =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 325.0";
    const whatsappWebView =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 WhatsApp/24.5 Safari/604.1";

    expect(isRealIosSafari(chromeIos)).toBe(false);
    expect(isRealIosSafari(instagramWebView)).toBe(false);
    expect(isRealIosSafari(whatsappWebView)).toBe(false);
  });

  it("rejects Android and Desktop browsers", () => {
    const androidChrome =
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36";
    expect(isRealIosSafari(androidChrome)).toBe(false);
  });
});
