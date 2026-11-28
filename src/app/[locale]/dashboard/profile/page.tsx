import { Check, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton, ConfirmButton } from "@/components/shared/action-button";
import { Field, FieldGrid } from "@/components/shared/field";
import { ActionForm } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PersistentTabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAppContainer } from "@/infrastructure/container";
import { deleteMessage, markMessageRead } from "@/modules/contact/presentation/actions";
import { socialPlatforms } from "@/modules/profile/domain/profile";
import { saveProfile } from "@/modules/profile/presentation/actions";
import { AssetUploads } from "@/modules/profile/presentation/asset-uploads";
import { CollectionManager, type FieldConfig } from "@/modules/profile/presentation/collection-manager";

export default async function ProfilePage() {
  const t = await getTranslations("profile");
  const c = await getTranslations("common");
  const tc = await getTranslations("contact");
  const format = await getFormatter();
  const { profile, contact, user } = await getAppContainer();
  const [me, collections, inbox] = await Promise.all([profile.getProfile(), profile.listAllCollections(), contact.inbox(50)]);

  const visibility: FieldConfig[] = [
    { name: "sortOrder", label: c("sortOrder"), type: "number", defaultValue: 0 },
    { name: "isPublic", label: c("public"), type: "checkbox", defaultValue: true },
  ];
  const bilingual: FieldConfig[] = [
    { name: "title", label: c("title"), required: true },
    { name: "titleVi", label: c("titleVi") },
    { name: "description", label: c("description"), type: "textarea" },
    { name: "descriptionVi", label: c("descriptionVi"), type: "textarea" },
  ];

  const config = {
    educations: {
      primary: "institution",
      secondary: ["degree", "field", "startYear", "endYear"],
      fields: [
        { name: "institution", label: "Institution", required: true, full: true },
        { name: "degree", label: "Degree", required: true },
        { name: "field", label: "Field" },
        { name: "startYear", label: "Start year", type: "number" },
        { name: "endYear", label: "End year", type: "number" },
        { name: "status", label: c("status"), type: "select", options: [{ value: "completed", label: "Completed" }, { value: "in_progress", label: "In progress" }] },
        { name: "description", label: c("description"), type: "textarea" },
        ...visibility,
      ],
    },
    languages: {
      primary: "name",
      secondary: ["level", "certificate", "score", "target"],
      fields: [
        { name: "name", label: "Language", required: true },
        { name: "level", label: "Level" },
        { name: "certificate", label: "Certificate" },
        { name: "score", label: "Score" },
        { name: "target", label: "Target" },
        ...visibility,
      ],
    },
    certificates: {
      primary: "name",
      secondary: ["issuer", "issuedAt"],
      fields: [
        { name: "name", label: "Name", required: true, full: true },
        { name: "issuer", label: "Issuer" },
        { name: "issuedAt", label: "Issued", type: "date" },
        { name: "url", label: "URL", type: "url", full: true },
        ...visibility,
      ],
    },
    achievements: {
      primary: "title",
      secondary: ["achievedAt"],
      fields: [{ name: "title", label: c("title"), required: true, full: true }, { name: "achievedAt", label: c("date"), type: "date" }, { name: "description", label: c("description"), type: "textarea" }, ...visibility],
    },
    socialLinks: {
      primary: "platform",
      secondary: ["url"],
      fields: [
        { name: "platform", label: "Platform", type: "select", options: socialPlatforms.map((p) => ({ value: p, label: p })) },
        { name: "label", label: "Label" },
        { name: "url", label: "URL / email", required: true, full: true },
        ...visibility,
      ],
    },
    timelineEvents: {
      primary: "title",
      secondary: ["year", "titleVi"],
      fields: [{ name: "year", label: "Year", type: "number", required: true }, { name: "icon", label: "Icon (emoji)" }, ...bilingual, ...visibility],
    },
    interestAreas: {
      primary: "title",
      secondary: ["icon", "titleVi"],
      fields: [{ name: "icon", label: "Icon (emoji)", required: true }, { name: "progress", label: `${c("progress")} (optional)`, type: "number" }, ...bilingual, ...visibility],
    },
    focusAreas: {
      primary: "title",
      secondary: ["progress", "titleVi"],
      fields: [{ name: "progress", label: `${c("progress")} %`, type: "number", required: true, defaultValue: 0 }, ...bilingual, ...visibility],
    },
  } satisfies Record<keyof typeof collections, { primary: string; secondary: string[]; fields: FieldConfig[] }>;

  const keys = Object.keys(config) as (keyof typeof config)[];

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <PersistentTabs storageKey="profile" defaultValue="personal">
        <TabsList>
          <TabsTrigger value="personal">{t("personal")}</TabsTrigger>
          {keys.map((k) => (
            <TabsTrigger key={k} value={k}>
              {t(k)}
            </TabsTrigger>
          ))}
          <TabsTrigger value="messages">
            {t("messages")} {inbox.some((m) => !m.isRead) ? <Badge className="ml-1">{inbox.filter((m) => !m.isRead).length}</Badge> : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="flex flex-col gap-6">
          <Card>
            <CardContent className="pt-5">
              <AssetUploads userId={user.id} avatarUrl={me.avatarUrl} cvUrl={me.cvUrl} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("personal")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm action={saveProfile}>
                <FieldGrid>
                  <Field name="fullName" label={t("fullName")} defaultValue={me.fullName} required />
                  <Field name="headline" label={t("headline")} defaultValue={me.headline} required />
                  <Field name="tagline" label={t("tagline")} defaultValue={me.tagline} hint={t("taglineHint")} className="sm:col-span-2" />
                  <Field name="bio" label={t("bio")} type="textarea" defaultValue={me.bio} rows={6} />
                  <Field name="bioVi" label={t("bioVi")} type="textarea" defaultValue={me.bioVi} rows={6} />
                  <Field name="careerSummary" label={t("careerSummary")} type="textarea" defaultValue={me.careerSummary} />
                  <Field name="careerSummaryVi" label={t("careerSummaryVi")} type="textarea" defaultValue={me.careerSummaryVi} />
                  <Field name="email" label={t("email")} type="email" defaultValue={me.email} />
                  <Field name="phone" label={t("phone")} defaultValue={me.phone} />
                  <Field name="location" label={t("location")} defaultValue={me.location} />
                  <Field name="birthDate" label={t("birthDate")} type="date" defaultValue={me.birthDate} />
                  <Field name="isPublic" label={t("isPublic")} type="checkbox" defaultValue={me.isPublic} />
                </FieldGrid>
              </ActionForm>
            </CardContent>
          </Card>
        </TabsContent>

        {keys.map((k) => (
          <TabsContent key={k} value={k}>
            <CollectionManager
              collection={k}
              title={t(k)}
              fields={config[k].fields}
              primary={config[k].primary}
              secondary={config[k].secondary}
              items={collections[k] as unknown as ({ id: string } & Record<string, unknown>)[]}
            />
          </TabsContent>
        ))}

        <TabsContent value="messages">
          {inbox.length === 0 ? (
            <EmptyState title={tc("inboxEmpty")} />
          ) : (
            <Card className="divide-y">
              {inbox.map((m) => (
                <div key={m.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {m.name} <span className="font-normal text-muted-foreground">&lt;{m.email}&gt;</span> {!m.isRead ? <Badge className="ml-1">new</Badge> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">{format.dateTime(new Date(m.createdAt), { dateStyle: "medium", timeStyle: "short" })}{m.subject ? ` · ${m.subject}` : ""}</p>
                    <p className="mt-2 text-sm whitespace-pre-line">{m.message}</p>
                  </div>
                  <div className="flex gap-1">
                    {!m.isRead ? (
                      <ActionButton size="sm" variant="outline" action={markMessageRead.bind(null, m.id)}>
                        <Check /> {tc("markRead")}
                      </ActionButton>
                    ) : null}
                    <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteMessage.bind(null, m.id)}>
                      <Trash2 />
                    </ConfirmButton>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </TabsContent>
      </PersistentTabs>
    </>
  );
}
