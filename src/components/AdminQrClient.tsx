"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, QrCode } from "lucide-react";
import { toast } from "sonner";

type AdminQrClientProps = {
  catalogUrl: string;
  businessName: string;
  tagline: string;
  phonePrimary: string;
  whatsappNumber: string;
};

type ColorPreset = {
  id: string;
  label: string;
  hex: string;
};

const COLOR_PRESETS: ColorPreset[] = [
  { id: "plum-violet", label: "Brand Violet", hex: "#764ba2" },
  { id: "indigo", label: "Brand Indigo", hex: "#667eea" },
  { id: "deep-plum", label: "Deep Plum", hex: "#231f33" },
];

type PosterSize = "A4" | "A5";

function injectLogoIntoSvg(svgMarkup: string, logoDataUrl: string): string {
  const viewBoxMatch = svgMarkup.match(/viewBox="0 0 (\d+) (\d+)"/);
  const size = viewBoxMatch ? Number(viewBoxMatch[1]) : 41;
  const badgeSize = size * 0.24;
  const badgePos = (size - badgeSize) / 2;
  const logoSize = badgeSize * 0.78;
  const logoPos = (size - logoSize) / 2;
  const radius = badgeSize * 0.22;

  const overlay = [
    `<rect x="${badgePos}" y="${badgePos}" width="${badgeSize}" height="${badgeSize}" rx="${radius}" fill="#ffffff"/>`,
    `<image href="${logoDataUrl}" x="${logoPos}" y="${logoPos}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`,
    "</svg>",
  ].join("");

  return svgMarkup.replace("</svg>", overlay);
}

export function AdminQrClient({
  catalogUrl,
  businessName,
  tagline,
  phonePrimary,
  whatsappNumber,
}: AdminQrClientProps) {
  const [qrColor, setQrColor] = useState<string>(COLOR_PRESETS[0].hex);
  const [showLogo, setShowLogo] = useState(true);
  const [posterSize, setPosterSize] = useState<PosterSize>("A4");
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [logoDataUrl, setLogoDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    fetch("/brand/transperent_logo.png")
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !active) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (active && typeof reader.result === "string") {
            setLogoDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        // Fallback: logo won't be embedded if unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    QRCode.toString(catalogUrl, {
      type: "svg",
      errorCorrectionLevel: "H",
      margin: 2,
      color: {
        dark: qrColor,
        light: "#ffffff",
      },
    })
      .then((rawSvg) => {
        if (!active) return;
        const finalSvg =
          showLogo && logoDataUrl
            ? injectLogoIntoSvg(rawSvg, logoDataUrl)
            : rawSvg;
        setSvgMarkup(finalSvg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });

    return () => {
      active = false;
    };
  }, [catalogUrl, qrColor, showLogo, logoDataUrl]);

  const handleDownloadSvg = useCallback(() => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "catalog-qr.svg";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded catalog-qr.svg");
  }, [svgMarkup]);

  const handleDownloadPng = useCallback(async () => {
    try {
      const size = 1024;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;

      await QRCode.toCanvas(canvas, catalogUrl, {
        errorCorrectionLevel: "H",
        margin: 2,
        width: size,
        color: {
          dark: qrColor,
          light: "#ffffff",
        },
      });

      if (showLogo) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const img = new window.Image();
          img.crossOrigin = "anonymous";
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Logo load failed"));
            img.src = logoDataUrl || "/brand/transperent_logo.png";
          });

          const badgeSize = Math.round(size * 0.22);
          const badgePos = Math.round((size - badgeSize) / 2);
          const radius = Math.round(badgeSize * 0.22);

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.roundRect(badgePos, badgePos, badgeSize, badgeSize, radius);
          ctx.fill();

          const logoSize = Math.round(badgeSize * 0.78);
          const logoPos = Math.round((size - logoSize) / 2);
          ctx.drawImage(img, logoPos, logoPos, logoSize, logoSize);
        }
      }

      canvas.toBlob((blob) => {
        if (!blob) {
          toast.error("Failed to generate PNG");
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "catalog-qr.png";
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Downloaded catalog-qr.png");
      }, "image/png");
    } catch {
      toast.error("Could not generate PNG");
    }
  }, [catalogUrl, qrColor, showLogo, logoDataUrl]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Catalog QR Code
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Download or print a branded QR poster linking directly to{" "}
            <span className="font-medium text-foreground">{catalogUrl}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadSvg}
            disabled={!svgMarkup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            SVG
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!svgMarkup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            PNG
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="brand-gradient-bg inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print {posterSize} Poster
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 print:block">
        {/* Controls */}
        <div className="space-y-5 rounded-2xl border border-border bg-surface p-5 print:hidden">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              QR Color
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => {
                const active = qrColor === preset.hex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setQrColor(preset.hex)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-brand-to bg-surface-muted text-foreground"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                Center Brand Logo
              </p>
              <p className="text-xs text-muted-foreground">
                Uses high (H) error correction
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showLogo}
              onClick={() => setShowLogo((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                showLogo ? "bg-brand-to" : "bg-border"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                  showLogo ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Print Poster Size
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {(["A4", "A5"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPosterSize(size)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                    posterSize === size
                      ? "brand-gradient-bg border-transparent text-white"
                      : "border-border bg-surface text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {size} Poster
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Print Poster Preview */}
        <div className="lg:col-span-2 print:w-full">
          <div
            className={`mx-auto flex flex-col items-center justify-between rounded-3xl border border-border bg-white text-center shadow-sm print:mx-auto print:rounded-none print:border-0 print:shadow-none ${
              posterSize === "A4"
                ? "max-w-[540px] p-8 sm:p-10 print:max-w-none print:p-10"
                : "max-w-[400px] p-6 sm:p-8 print:max-w-[148mm] print:p-6"
            }`}
          >
            <div className="space-y-2">
              <div className="mx-auto flex items-center justify-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/transperent_logo.png"
                  alt={businessName}
                  className="h-10 w-10 object-contain"
                />
                <span className="text-xl font-bold tracking-tight text-[#231f33] sm:text-2xl">
                  {businessName}
                </span>
              </div>
              {tagline && (
                <p className="text-sm text-[#5c5770]">{tagline}</p>
              )}
            </div>

            <div className="my-6 flex flex-col items-center">
              <div
                className={`rounded-2xl border-2 border-[#e5e1f0] bg-white p-4 ${
                  posterSize === "A4" ? "w-72 sm:w-80" : "w-56 sm:w-64"
                }`}
              >
                {svgMarkup ? (
                  <div
                    className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: svgMarkup }}
                  />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center text-muted-foreground">
                    <QrCode className="h-12 w-12 animate-pulse" />
                  </div>
                )}
              </div>

              <p className="mt-5 text-base font-bold text-[#231f33] sm:text-lg">
                Scan to view our live menu &amp; prices
              </p>
              <p className="mt-1 text-xs font-medium text-[#764ba2]">
                {catalogUrl}
              </p>
            </div>

            <div className="w-full border-t border-[#e5e1f0] pt-4 text-xs text-[#5c5770]">
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                {phonePrimary && <span>Call: +{phonePrimary}</span>}
                {whatsappNumber && <span>WhatsApp: +{whatsappNumber}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
