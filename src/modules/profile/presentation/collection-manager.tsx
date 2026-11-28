"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/shared/action-button";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { TranslationView } from "@/modules/translation/domain/translation";
import { TranslationFields, type TranslatedFieldConfig } from "@/modules/translation/presentation/translation-fields";
import { deleteCollectionItem, saveCollectionItem } from "./actions";

export interface FieldConfig {
  name: string;
  label: string;
  type?: "text" | "url" | "number" | "date" | "textarea" | "select" | "checkbox" | "email";
  options?: { value: string; label: string }[];
  required?: boolean;
  full?: boolean;
  defaultValue?: string | number | boolean;
}

type Item = { id: string } & Record<string, unknown>;

/** Generic CRUD UI for any registered profile collection (configuration over code). */
export function CollectionManager({
  collection,
  title,
  fields,
  items,
  primary,
  secondary,
  translation,
  aiEnabled = false,
}: {
  collection: string;
  title: string;
  fields: FieldConfig[];
  items: Item[];
  primary: string;
  secondary?: string[];
  /** Present for collections whose text is published bilingually (written once, auto-translated). */
  translation?: { fields: TranslatedFieldConfig[]; views: Record<string, Record<string, TranslationView>> };
  aiEnabled?: boolean;
}) {
  const t = useTranslations("common");
  const tp = useTranslations("profile");

  const form = (item?: Item) => (
    <FieldGrid>
      {fields.map((f) => (
        <Field
          key={f.name}
          name={f.name}
          label={f.label}
          type={f.type}
          options={f.options}
          required={f.required}
          className={f.full || f.type === "textarea" ? "sm:col-span-2" : undefined}
          defaultValue={(item?.[f.name] as string | number | boolean | null | undefined) ?? f.defaultValue}
        />
      ))}
      {translation ? (
        <TranslationFields
          fields={translation.fields}
          contentLocale={item?.contentLocale as "en" | "vi" | undefined}
          views={item ? translation.views[item.id] : undefined}
          aiEnabled={aiEnabled}
        />
      ) : null}
    </FieldGrid>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <FormDialog
          title={`${t("add")} · ${title}`}
          action={saveCollectionItem}
          hidden={{ __collection: collection }}
          wide
          trigger={
            <Button size="sm" variant="outline">
              <Plus /> {t("add")}
            </Button>
          }
        >
          {form()}
        </FormDialog>
      </div>
      {items.length === 0 ? (
        <EmptyState title={tp("empty")} />
      ) : (
        <Card className="divide-y">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{String(item[primary] ?? "")}</p>
                {secondary?.length ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {secondary.map((k) => item[k]).filter((v) => v !== null && v !== undefined && v !== "").join(" · ")}
                  </p>
                ) : null}
              </div>
              {item.isPublic === false ? <Badge variant="secondary">private</Badge> : null}
              <FormDialog
                title={`${t("edit")} · ${title}`}
                action={saveCollectionItem}
                hidden={{ __collection: collection, id: item.id }}
                wide
                trigger={
                  <Button size="icon" variant="ghost" aria-label={t("edit")}>
                    <Pencil />
                  </Button>
                }
              >
                {form(item)}
              </FormDialog>
              <ConfirmButton size="icon" variant="ghost" aria-label={t("delete")} action={() => deleteCollectionItem(collection, item.id)}>
                <Trash2 />
              </ConfirmButton>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
