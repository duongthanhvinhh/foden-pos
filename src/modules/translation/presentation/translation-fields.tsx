"use client";

import { ChevronDown, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Field } from "@/components/shared/field";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContentLocale, TranslationView } from "../domain/translation";

export interface TranslatedFieldConfig {
  name: string;
  label: string;
  type?: "text" | "textarea" | "html";
}

/**
 * "Written in" selector plus the machine translation of each field, editable by hand.
 * Inputs: `tr.<field>` (current value) and hidden `tr_orig.<field>` (value when opened), so the
 * server can tell which translations the owner actually edited.
 */
export function TranslationFields({
  fields,
  contentLocale,
  views,
  aiEnabled,
  showWrittenIn = true,
}: {
  fields: readonly TranslatedFieldConfig[];
  /** Language of an existing item; new items default to the dashboard language. */
  contentLocale?: ContentLocale;
  views?: Record<string, TranslationView>;
  aiEnabled: boolean;
  /** Blog posts already have their own "Post language" field. */
  showWrittenIn?: boolean;
}) {
  const t = useTranslations("translation");
  const uiLocale = useLocale() === "vi" ? "vi" : "en";
  const [source, setSource] = useState<ContentLocale>(contentLocale ?? uiLocale);
  const target: ContentLocale = source === "en" ? "vi" : "en";
  const hasAny = fields.some((f) => views?.[f.name]);
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      {showWrittenIn ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="content-locale">{t("writtenIn")}</Label>
          <select
            id="content-locale"
            name="contentLocale"
            value={source}
            onChange={(e) => setSource(e.target.value as ContentLocale)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            {/* i18n-ignore: language names are shown in their own language */}
            <option value="en">English</option>
            {/* i18n-ignore: language name */}
            <option value="vi">Tiếng Việt</option>
          </select>
          <p className="text-xs text-muted-foreground">{t("writtenInHint", { language: t(`lang_${target}`) })}</p>
        </div>
      ) : null}

      <div className="rounded-lg border">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium"
        >
          <Languages className="size-4 text-primary" aria-hidden />
          <span className="flex-1">{t("section", { language: t(`lang_${target}`) })}</span>
          {!hasAny ? <span className="text-xs font-normal text-muted-foreground">{aiEnabled ? t("pending") : t("disabled")}</span> : null}
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {/* Rendered even when collapsed so unchanged values round-trip with the form. */}
        <div className={open ? "flex flex-col gap-4 border-t p-3" : "hidden"}>
          <p className="text-xs text-muted-foreground">{t("hint")}</p>
          {fields.map((f) => {
            const view = views?.[f.name];
            const id = `tr-${f.name}`;
            return (
              <div key={f.name} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <Label htmlFor={id}>{f.label}</Label>
                  {view ? (
                    view.stale && view.source === "manual" ? (
                      <Badge variant="warning">{t("stale")}</Badge>
                    ) : (
                      <Badge variant={view.source === "manual" ? "default" : "secondary"}>{view.source === "manual" ? t("manual") : t("auto")}</Badge>
                    )
                  ) : null}
                </div>
                <input type="hidden" name={`tr_orig.${f.name}`} value={view?.value ?? ""} />
                {f.type === "html" ? (
                  <RichTextEditor name={`tr.${f.name}`} initialHtml={view?.value ?? ""} placeholder={t("placeholder")} />
                ) : f.type === "textarea" ? (
                  <Textarea id={id} name={`tr.${f.name}`} defaultValue={view?.value ?? ""} rows={4} placeholder={t("placeholder")} />
                ) : (
                  <Input id={id} name={`tr.${f.name}`} defaultValue={view?.value ?? ""} placeholder={t("placeholder")} />
                )}
              </div>
            );
          })}
          {aiEnabled ? <Field name="retranslate" label={t("retranslate")} type="checkbox" /> : null}
        </div>
      </div>
    </div>
  );
}
