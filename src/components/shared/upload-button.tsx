"use client";

import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/core/action-state";
import { Button } from "@/components/ui/button";
import { uploadErrorMessage, uploadToStorage, type UploadBucket } from "@/infrastructure/supabase/upload";

export function UploadButton({
  bucket,
  userId,
  accept,
  label,
  busyLabel,
  folder,
  onUploaded,
}: {
  bucket: UploadBucket;
  userId: string;
  accept: string;
  label: string;
  busyLabel: string;
  folder?: string;
  onUploaded: (result: { url: string; path: string }) => Promise<ActionState | void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const tu = useTranslations("upload");
  const [busy, setBusy] = useState(false);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadToStorage(bucket, userId, file, folder);
      const state = await onUploaded(result);
      if (state && state.status === "error") toast.error(state.message);
    } catch (e) {
      toast.error(uploadErrorMessage(e, tu));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => handle(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        <Upload /> {busy ? busyLabel : label}
      </Button>
    </>
  );
}
