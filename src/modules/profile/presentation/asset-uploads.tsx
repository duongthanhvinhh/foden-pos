"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { UploadButton } from "@/components/shared/upload-button";
import { setProfileAsset } from "./actions";

export function AssetUploads({ userId, avatarUrl, cvUrl }: { userId: string; avatarUrl: string | null; cvUrl: string | null }) {
  const t = useTranslations("profile");
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          <Image src={avatarUrl} alt="" width={64} height={64} className="size-16 rounded-full border object-cover" />
        ) : (
          <div className="size-16 rounded-full border bg-muted" />
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">{t("avatar")}</p>
          <UploadButton bucket="avatars" userId={userId} accept="image/*" label={t("uploadAvatar")} busyLabel={t("uploading")} onUploaded={({ url }) => setProfileAsset("avatar", url)} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{t("cv")}</p>
        <div className="flex items-center gap-3">
          <UploadButton bucket="documents" userId={userId} accept="application/pdf" label={t("uploadCv")} busyLabel={t("uploading")} onUploaded={({ url }) => setProfileAsset("cv", url)} />
          {cvUrl ? (
            <a href={cvUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary-strong underline-offset-4 hover:underline">
              PDF
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
