"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { TranslationView } from "@/modules/translation/domain/translation";
import { TranslationFields, type TranslatedFieldConfig } from "@/modules/translation/presentation/translation-fields";
import { ActionButton, ConfirmButton } from "@/components/shared/action-button";
import { deleteCollectionItem, importSampleContent, saveCollectionItem } from "./actions";

export interface FieldConfig {
  name: string;
  label: string;
  type?: "text" | "url" | "number" | "date" | "textarea" | "select" | "checkbox" | "email";
  options?: { value: string; label: string }[];
  required?: boolean;
  full?: boolean;
  defaultValue?: string | number | boolean;
  hint?: string;
  /**
   * Adapts the field to the current value of another (select) field in the same form:
   * `show` lists the values for which it is visible; `labels` / `hints` override per value.
   * Hidden fields stay in the DOM so their values still submit.
   */
  dependsOn?: { field: string; show?: string[]; labels?: Record<string, string>; hints?: Record<string, string> };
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
  sample = false,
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
  /** Offer to copy the public site's sample items in while the collection is empty. */
  sample?: boolean;
}) {
  const t = useTranslations("common");
  const tp = useTranslations("profile");

  const form = (item?: Item) => <CollectionForm fields={fields} item={item} translation={translation} aiEnabled={aiEnabled} />;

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
        sample ? (
          <EmptyState
            title={tp("empty")}
            description={tp("sampleHint")}
            action={
              <ActionButton size="sm" variant="outline" action={() => importSampleContent(collection)}>
                {tp("useSample")}
              </ActionButton>
            }
          />
        ) : (
          <EmptyState title={tp("empty")} />
        )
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
              {item.isPublic === false ? <Badge variant="secondary">{t("private")}</Badge> : null}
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

function initialValue(f: FieldConfig, item?: Item): string {
  const v = item?.[f.name] ?? f.defaultValue ?? f.options?.[0]?.value ?? "";
  return String(v);
}

function CollectionForm({
  fields,
  item,
  translation,
  aiEnabled,
}: {
  fields: FieldConfig[];
  item?: Item;
  translation?: { fields: TranslatedFieldConfig[]; views: Record<string, Record<string, TranslationView>> };
  aiEnabled: boolean;
}) {
  // Values of the fields others depend on (e.g. `kind`), tracked so dependent fields update live.
  const watched = [...new Set(fields.flatMap((f) => (f.dependsOn ? [f.dependsOn.field] : [])))];
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(watched.map((name) => [name, initialValue(fields.find((f) => f.name === name)!, item)])),
  );

  return (
    <div
      className="contents"
      onChange={(e) => {
        const target = e.target as HTMLInputElement | HTMLSelectElement;
        if (watched.includes(target.name)) setValues((v) => ({ ...v, [target.name]: target.value }));
      }}
    >
      <FieldGrid>
        {fields.map((f) => {
          const current = f.dependsOn ? values[f.dependsOn.field] ?? "" : "";
          const hidden = f.dependsOn?.show ? !f.dependsOn.show.includes(current) : false;
          return (
            <Field
              key={f.name}
              name={f.name}
              label={f.dependsOn?.labels?.[current] ?? f.label}
              hint={f.dependsOn?.hints?.[current] ?? f.hint}
              type={f.type}
              options={f.options}
              required={f.required && !hidden}
              className={[f.full || f.type === "textarea" ? "sm:col-span-2" : "", hidden ? "hidden" : ""].join(" ").trim() || undefined}
              defaultValue={(item?.[f.name] as string | number | boolean | null | undefined) ?? f.defaultValue}
            />
          );
        })}
        {translation ? (
          <TranslationFields
            fields={translation.fields}
            contentLocale={item?.contentLocale as "en" | "vi" | undefined}
            views={item ? translation.views[item.id] : undefined}
            aiEnabled={aiEnabled}
          />
        ) : null}
      </FieldGrid>
    </div>
  );
}
