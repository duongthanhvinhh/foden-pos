"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ActionForm } from "@/components/shared/form-dialog";
import { Field } from "@/components/shared/field";
import { sendContactMessage } from "./actions";

export function ContactForm() {
  const t = useTranslations("contact");
  const [renderedAt] = useState(() => Date.now());
  const [version, setVersion] = useState(0);
  return (
    <ActionForm
      key={version}
      action={sendContactMessage}
      submitLabel={t("send")}
      successMessage={t("sent")}
      onSuccess={() => setVersion((v) => v + 1)}
      hidden={{ renderedAt: String(renderedAt) }}
    >
      <p className="text-sm text-muted-foreground">{t("anonymousHint")}</p>
      <Field name="subject" label={t("subject")} required />
      <Field name="message" label={t("message")} type="textarea" rows={5} required />
      {/* Honeypot: hidden from humans and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website{/* i18n-ignore: honeypot, hidden from people */}
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
    </ActionForm>
  );
}
