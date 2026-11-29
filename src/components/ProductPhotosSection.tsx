"use client";

import { useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteProductImageAction,
  reorderProductImagesAction,
  setPrimaryProductImageAction,
  updateProductImageAltTextAction,
  uploadProductImage,
} from "@/app/admin/products/image-actions";
import { ProductImage } from "@/components/ProductImage";
import type { ProductImageMeta } from "@/db/images";
import { compressImageForUpload } from "@/lib/images/client-compress";
import { MAX_IMAGES_PER_PRODUCT, reorder } from "@/lib/images/helpers";

export type QueuedPhoto = {
  key: string;
  file: File;
  previewUrl: string;
};

type ProductPhotosSectionProps = {
  productId?: string;
  initialImages?: ProductImageMeta[];
  queuedPhotos?: QueuedPhoto[];
  onQueuedPhotosChange?: (next: QueuedPhoto[]) => void;
  failedPhotoNames?: string | null;
};

export function ProductPhotosSection({
  productId,
  initialImages = [],
  queuedPhotos = [],
  onQueuedPhotosChange,
  failedPhotoNames,
}: ProductPhotosSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<ProductImageMeta[]>(initialImages);
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialImages.map((img) => [img.id, img.altText ?? ""])),
  );
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ProductImageMeta | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentCount = productId ? images.length : queuedPhotos.length;
  const remainingSlots = Math.max(0, MAX_IMAGES_PER_PRODUCT - currentCount);

  async function handleFilesSelected(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    if (remainingSlots <= 0) {
      toast.error(`Maximum ${MAX_IMAGES_PER_PRODUCT} photos allowed per product.`);
      return;
    }

    const accepted = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast.error(
        `Only ${remainingSlots} more photo(s) can be added (max ${MAX_IMAGES_PER_PRODUCT}).`,
      );
    }

    if (!productId) {
      // Queue mode before first product save
      const nextQueued: QueuedPhoto[] = [...queuedPhotos];
      for (const file of accepted) {
        nextQueued.push({
          key: `${file.name}-${file.size}-${crypto.randomUUID()}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
      onQueuedPhotosChange?.(nextQueued);
      return;
    }

    // Sequential upload on edit screen
    setUploadErrors([]);
    const errors: string[] = [];

    for (let i = 0; i < accepted.length; i += 1) {
      const file = accepted[i];
      setUploadProgress(`Uploading ${i + 1} of ${accepted.length}: ${file.name}`);
      try {
        const compressed = await compressImageForUpload(file);
        const fd = new FormData();
        fd.append("file", compressed);
        const res = await uploadProductImage(productId, fd);

        if (!res.ok || !res.image) {
          const msg = res.ok ? "Upload failed." : res.error;
          errors.push(`${file.name}: ${msg}`);
          toast.error(`${file.name}: ${msg}`);
        } else {
          const uploaded = res.image;
          setImages((prev) => [...prev, uploaded]);
          setAltDrafts((prev) => ({
            ...prev,
            [uploaded.id]: uploaded.altText ?? "",
          }));
          toast.success(`Uploaded ${file.name}`);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to upload photo.";
        errors.push(`${file.name}: ${msg}`);
        toast.error(msg);
      }
    }

    setUploadProgress(null);
    setUploadErrors(errors);
  }

  function handlePaste(e: React.ClipboardEvent) {
    const pastedFiles: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      void handleFilesSelected(pastedFiles);
    }
  }

  function handleMarkPrimary(imageId: string) {
    if (!productId) return;
    startTransition(async () => {
      const res = await setPrimaryProductImageAction({ productId, imageId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setImages((prev) =>
        prev.map((img) => ({ ...img, isPrimary: img.id === imageId })),
      );
      toast.success(res.message);
    });
  }

  function handleReorder(index: number, direction: "left" | "right") {
    const targetIdx = direction === "left" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= images.length) return;
    const next = reorder(images, index, targetIdx);

    if (!productId) {
      if (onQueuedPhotosChange) {
        onQueuedPhotosChange(reorder(queuedPhotos, index, targetIdx));
      }
      return;
    }

    setImages(next);
    startTransition(async () => {
      const res = await reorderProductImagesAction({
        productId,
        orderedIds: next.map((img) => img.id),
      });
      if (!res.ok) {
        toast.error(res.error);
        setImages(images);
        return;
      }
      toast.success(res.message);
    });
  }

  function handleSaveAltText(imageId: string) {
    if (!productId) return;
    const altText = altDrafts[imageId] ?? "";
    startTransition(async () => {
      const res = await updateProductImageAltTextAction({
        productId,
        imageId,
        altText,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageId ? { ...img, altText: altText || null } : img,
        ),
      );
      toast.success(res.message);
    });
  }

  function handleConfirmDelete() {
    if (!productId || !deleteTarget) return;
    const targetId = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteProductImageAction({
        productId,
        imageId: targetId,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setImages((prev) => {
        const remaining = prev.filter((img) => img.id !== targetId);
        if (deleteTarget.isPrimary && remaining.length > 0) {
          remaining[0] = { ...remaining[0], isPrimary: true };
        }
        return remaining;
      });
      setDeleteTarget(null);
      toast.success(res.message);
    });
  }

  return (
    <section
      onPaste={handlePaste}
      className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Photos
          </h2>
          <p className="text-xs text-muted-foreground">
            Up to {MAX_IMAGES_PER_PRODUCT} photos (JPEG, PNG, WebP). Drag &amp;
            drop, paste, or select files.
          </p>
        </div>
        <span className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-foreground">
          {currentCount} / {MAX_IMAGES_PER_PRODUCT}
        </span>
      </div>

      {failedPhotoNames && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Product saved, but some photos failed to upload:</strong>{" "}
            {failedPhotoNames}. Please re-select and upload them below.
          </div>
        </div>
      )}

      {/* Dropzone & File Picker */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (remainingSlots > 0) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files.length > 0) {
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? "border-brand-from bg-surface-muted"
            : "border-border bg-surface-muted/30"
        }`}
      >
        <UploadCloud className="h-7 w-7 text-brand-to" />
        <p className="mt-2 text-sm font-medium text-foreground">
          {remainingSlots > 0
            ? "Drop photos here, paste from clipboard, or browse"
            : `Maximum ${MAX_IMAGES_PER_PRODUCT} photos reached`}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Auto-compressed in your browser before upload
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          disabled={remainingSlots <= 0 || Boolean(uploadProgress)}
          onChange={(e) => {
            if (e.target.files) {
              void handleFilesSelected(e.target.files);
              e.target.value = "";
            }
          }}
          className="sr-only"
        />

        <button
          type="button"
          disabled={remainingSlots <= 0 || Boolean(uploadProgress)}
          onClick={() => fileInputRef.current?.click()}
          className="brand-gradient-bg mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ImagePlus className="h-4 w-4" />
          Choose photos
        </button>
      </div>

      {uploadProgress && (
        <div className="flex items-center gap-2 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs font-medium text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-brand-to" />
          <span>{uploadProgress}</span>
        </div>
      )}

      {uploadErrors.length > 0 && (
        <div className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {uploadErrors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      {/* Queued Photos (Create mode) */}
      {!productId && queuedPhotos.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {queuedPhotos.map((q, idx) => (
            <div
              key={q.key}
              className="overflow-hidden rounded-xl border border-border bg-surface-muted/30 p-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={q.previewUrl}
                alt={q.file.name}
                className="aspect-square w-full rounded-lg object-cover"
              />
              <div className="mt-2 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] text-muted-foreground">
                  {idx === 0 ? "Primary (queued)" : q.file.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(q.previewUrl);
                    onQueuedPhotosChange?.(
                      queuedPhotos.filter((item) => item.key !== q.key),
                    );
                  }}
                  title="Remove queued photo"
                  aria-label={`Remove ${q.file.name}`}
                  className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-surface hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Existing Uploaded Photos (Edit mode) */}
      {productId && images.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img, idx) => (
            <div
              key={img.id}
              className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface-muted/30 p-3"
            >
              <div className="relative overflow-hidden rounded-lg bg-surface-muted">
                <ProductImage
                  image={img}
                  productName={img.altText || "Product photo"}
                  size="thumb"
                  priority={idx === 0}
                  className="aspect-4/3 w-full object-cover"
                />
                {img.isPrimary && (
                  <span className="brand-gradient-bg absolute top-2 left-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                    <Star className="h-3 w-3 fill-white" />
                    Primary
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isPending || img.isPrimary}
                    onClick={() => handleMarkPrimary(img.id)}
                    title={img.isPrimary ? "Primary photo" : "Set as primary"}
                    aria-label="Set as primary photo"
                    className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-brand-to disabled:cursor-default disabled:opacity-40"
                  >
                    <Star
                      className={`h-4 w-4 ${img.isPrimary ? "fill-brand-to text-brand-to" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    disabled={isPending || idx === 0}
                    onClick={() => handleReorder(idx, "left")}
                    title="Move left"
                    aria-label="Move photo left"
                    className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending || idx === images.length - 1}
                    onClick={() => handleReorder(idx, "right")}
                    title="Move right"
                    aria-label="Move photo right"
                    className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setDeleteTarget(img)}
                  title="Delete photo"
                  aria-label="Delete photo"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-red-600 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={200}
                  value={altDrafts[img.id] ?? ""}
                  onChange={(e) =>
                    setAltDrafts((prev) => ({
                      ...prev,
                      [img.id]: e.target.value,
                    }))
                  }
                  placeholder="Alt text (optional)"
                  aria-label="Photo alt text"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand-from"
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSaveAltText(img.id)}
                  title="Save alt text"
                  aria-label="Save alt text"
                  className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-photo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <h3
              id="delete-photo-title"
              className="text-lg font-semibold text-foreground"
            >
              Delete photo?
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {deleteTarget.isPrimary && images.length > 1
                ? "This is the primary photo. Deleting it will automatically promote the next photo to primary."
                : "This photo will be permanently removed."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
