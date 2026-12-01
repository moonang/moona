"use client";
import { browserClient } from "@/lib/supabase/browser";

export const FLYER_TYPES = ["image/jpeg", "image/png", "image/webp"], FLYER_MAX_MB = 10;

/** Resize in the browser (keeps pages quick), then upload into the host's own folder in the "flyers" bucket. */
export async function uploadFlyer(file: File, userId: string): Promise<string> {
  if (!FLYER_TYPES.includes(file.type)) throw new Error("Please choose a JPG, PNG or WebP image.");
  if (file.size > FLYER_MAX_MB * 1024 * 1024) throw new Error(`That image is over ${FLYER_MAX_MB} MB. Try a smaller copy.`);
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.width, im.height));
    const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read that image"))), "image/jpeg", 0.88));
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const sb = browserClient();
    const { error } = await sb.storage.from("flyers").upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error("Upload failed. Please try again.");
    return sb.storage.from("flyers").getPublicUrl(path).data.publicUrl;
  } finally { URL.revokeObjectURL(url); }
}

