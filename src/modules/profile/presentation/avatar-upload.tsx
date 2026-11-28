"use client";

import { Minus, Plus, RotateCw, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { toast } from "sonner";
import { cropImage, prepareOriginal } from "@/components/shared/crop-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UploadError, uploadErrorMessage, uploadToStorage } from "@/infrastructure/supabase/upload";
import { setProfileAsset } from "./actions";

/** The source can be large: the crop is 512×512 and the stored original is capped at 2048 px. */
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

/**
 * Pick a photo and choose the round crop shown as the avatar (pan + zoom + rotate). Both the
 * crop and the full photo are uploaded: visitors who open the avatar see the whole picture.
 */
export function AvatarUpload({ userId }: { userId: string }) {
  const t = useTranslations("profile");
  const tu = useTranslations("upload");
  const c = useTranslations("common");
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  // Free the object URL when the dialog closes or another file is picked.
  useEffect(() => () => {
    if (src) URL.revokeObjectURL(src);
  }, [src]);

  function pick(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error(t("avatarNotImage"));
    if (file.size > MAX_SOURCE_BYTES) return void toast.error(t("avatarTooLarge", { mb: MAX_SOURCE_BYTES / 1024 / 1024 }));
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setArea(null);
    setFile(file);
    setSrc(URL.createObjectURL(file));
  }

  async function save() {
    if (!src || !area || !file) return;
    setBusy(true);
    try {
      const [cropped, original] = await Promise.all([cropImage(src, area, 512, rotation), prepareOriginal(file, src, rotation)]);
      const [croppedUpload, originalUpload] = await Promise.all([
        uploadToStorage("avatars", userId, cropped),
        uploadToStorage("avatars", userId, original, "original"),
      ]);
      const state = await setProfileAsset("avatar", croppedUpload.url, originalUpload.url);
      if (state.status === "error") return void toast.error(state.message);
      toast.success(t("avatarSaved"));
      setSrc(null);
    } catch (e) {
      toast.error(e instanceof UploadError ? uploadErrorMessage(e, tu) : t("avatarFailed"));
    } finally {
      setBusy(false);
    }
  }

  const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 10) / 10));

  return (
    <>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <Upload /> {t("uploadAvatar")}
      </Button>

      <Dialog open={src !== null} onOpenChange={(open) => !open && !busy && setSrc(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("cropTitle")}</DialogTitle>
            <DialogDescription>{t("cropHint")}</DialogDescription>
          </DialogHeader>
          <div className="relative h-72 w-full bg-neutral-900 sm:h-80">
            {src ? (
              <Cropper
                image={src}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                minZoom={MIN_ZOOM}
                maxZoom={MAX_ZOOM}
                aspect={1}
                cropShape="round"
                showGrid={false}
                keyboardStep={10}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, pixels) => setArea(pixels)}
              />
            ) : null}
          </div>
          <div className="flex items-center gap-2 px-5 pt-4">
            <Button type="button" variant="ghost" size="icon" aria-label={t("zoomOut")} onClick={() => setZoom((z) => clampZoom(z - 0.2))}>
              <Minus />
            </Button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label={t("zoom")}
              className="h-2 flex-1 cursor-pointer accent-primary"
            />
            <Button type="button" variant="ghost" size="icon" aria-label={t("zoomIn")} onClick={() => setZoom((z) => clampZoom(z + 0.2))}>
              <Plus />
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label={t("rotate")} onClick={() => setRotation((r) => (r + 90) % 360)}>
              <RotateCw />
            </Button>
          </div>
          <div className="flex justify-end gap-2 p-5">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setSrc(null)}>
              {c("cancel")}
            </Button>
            <Button type="button" disabled={busy || !area} onClick={save}>
              {busy ? t("uploading") : t("cropSave")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
