"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

/**
 * Hero avatar (the owner's round crop). Clicking it opens the full, uncropped photo in a
 * lightbox; Esc or a click outside closes it.
 */
export function AvatarViewer({ src, fullSrc, name }: { src: string; fullSrc: string; name: string }) {
  const t = useTranslations("home");
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger
        aria-label={t("viewAvatar", { name })}
        className="group relative rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <Image
          src={src}
          alt={name}
          width={112}
          height={112}
          priority
          className="size-28 rounded-full border-4 border-background object-cover shadow-lg ring-1 ring-border transition-transform duration-200 group-hover:scale-105"
        />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <DialogPrimitive.Title className="sr-only">{name}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{t("avatarDescription", { name })}</DialogPrimitive.Description>
          {/* Natural aspect ratio: the whole photo, scaled down to fit the screen. */}
          <Image src={fullSrc} alt={name} width={2048} height={2048} sizes="90vw" loading="eager" className="h-auto max-h-[85dvh] w-auto max-w-[90vw] rounded-xl shadow-2xl" />
          <DialogPrimitive.Close className="absolute -top-3 -right-3 grid size-9 place-items-center rounded-full bg-background text-foreground shadow-lg ring-1 ring-border hover:bg-secondary">
            <X className="size-4" />
            <span className="sr-only">{t("closeAvatar")}</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
