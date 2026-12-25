"use client";
import { useId, useState } from "react";
import { useImage } from "@/components/hooks";
import { Button, Notice } from "@/components/ui";
import { safeFileName } from "@/lib/figures";
import { saveImage } from "@/lib/store";

const TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
const MAX_BYTES = 5 * 1024 * 1024;

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The file could not be read. Try choosing it again."));
    reader.readAsDataURL(file);
  });
}

function checkOpens(dataUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("This file does not open as an image. It may be damaged."));
    img.src = dataUrl;
  });
}

async function storeFile(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Use a PNG, JPEG, GIF, WebP or SVG image.");
  if (file.size === 0) throw new Error("This file is empty.");
  if (file.size > MAX_BYTES) throw new Error(`This image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`);
  const dataUrl = await readFile(file);
  await checkOpens(dataUrl);
  return saveImage(dataUrl);
}

export function ImageField({
  imageId,
  altText,
  onStored,
  onRemove,
}: {
  imageId: string | null;
  altText: string;
  onStored: (imageId: string, fileName: string) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const image = useImage(imageId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      onStored(await storeFile(file), safeFileName(file.name));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The image could not be stored.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {imageId && image === undefined && <p role="status" className="text-sm text-soft">Loading image</p>}
      {imageId && image === null && (
        <Notice tone="warn">This image is not on this device. Choose the file again to see it here. The caption and LaTeX still work.</Notice>
      )}
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- a data URL stored on this device; there is nothing to optimise
        <img src={image} alt={altText || "Uploaded figure. No alt text written yet."} className="max-h-80 max-w-full rounded border border-line bg-white object-contain" />
      )}
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {imageId ? "Replace image" : "Image"} <span className="font-normal text-soft">(optional)</span>
        </label>
        <input
          id={id}
          type="file"
          accept={TYPES.join(",")}
          disabled={busy}
          aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // Lets the same file be chosen again after an error.
            if (file) void choose(file);
          }}
          className="block w-full text-sm text-soft file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-line-strong/60 file:bg-transparent file:px-3.5 file:text-ink hover:file:bg-raised"
        />
        <p id={`${id}-help`} className="mt-1 text-xs text-soft">
          PNG, JPEG, GIF, WebP or SVG, up to 5 MB. It stays in this browser. You can also describe the figure without an image.
        </p>
        {busy && <p role="status" className="mt-1 text-sm text-soft">Storing image</p>}
        {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-bad">{error}</p>}
      </div>
      {imageId && <Button small onClick={onRemove}>Remove image</Button>}
    </div>
  );
}
