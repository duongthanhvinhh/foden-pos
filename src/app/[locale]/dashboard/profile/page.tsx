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
import { focusModeValue, focusView, socialPlatforms } from "@/modules/profile/domain/profile";
import { saveProfile } from "@/modules/profile/presentation/actions";
import { AssetUploads } from "@/modules/profile/presentation/asset-uploads";
import { CollectionManager, type FieldConfig } from "@/modules/profile/presentation/collection-manager";
import type { TranslationView } from "@/modules/translation/domain/translation";
import { TranslationFields, type TranslatedFieldConfig } from "@/modules/translation/presentation/translation-fields";

export default async function ProfilePage() {
  const t = await getTranslations("profile");
  const c = await getTranslations("common");
  const tc = await getTranslations("contact");
  const format = await getFormatter();
  const { profile, contact, user, translations, goals, learning } = await getAppContainer();
  const [me, collections, inbox, focusLinks, goalList, tracks] = await Promise.all([
    profile.getProfile(),
    profile.listAllCollections(),
    contact.inbox(50),
    profile.focusLinksById(),
    goals.list(),
    learning.listTracks(),
  ]);
  // "Kind" choices for a focus area: manual target, ongoing, or a target synced from a goal / track.
  const focusModes = [
    { value: "target", label: t("focusModeManual") },
    ...goalList.filter((g) => g.status !== "archived").map((g) => ({ value: `goal:${g.id}`, label: t("focusModeGoal", { name: g.title }) })),
    ...tracks.map((tr) => ({ value: `learning_track:${tr.id}`, label: t("focusModeTrack", { name: tr.name }) })),
    { value: "ongoing", label: t("focusKindOngoing") },
  ];
  const syncedHint = t("focusSyncedHint");
  const aiEnabled = translations.enabled;
  const byLocale = (i: { contentLocale: "en" | "vi" }) => i.contentLocale;

  const visibility: FieldConfig[] = [
    { name: "sortOrder", label: c("sortOrder"), type: "number", defaultValue: 0 },
    { name: "isPublic", label: c("public"), type: "checkbox", defaultValue: true },
  ];
  const textFields: FieldConfig[] = [
    { name: "title", label: c("title"), required: true },
    { name: "description", label: c("description"), type: "textarea" },
  ];
  const titleDescription: TranslatedFieldConfig[] = [
    { name: "title", label: c("title") },
    { name: "description", label: c("description"), type: "textarea" },
  ];

  // Machine/manual translations shown in each translatable form.
  const [profileViews, educationViews, achievementViews, timelineViews, interestViews, focusViews] = await Promise.all([
    translations.views("profile", [me], ["headline", "bio", "careerSummary"], byLocale),
    translations.views("education", collections.educations, ["degree", "field", "description"], byLocale),
    translations.views("achievement", collections.achievements, ["title", "description"], byLocale),
    translations.views("timeline_event", collections.timelineEvents, ["title", "description"], byLocale),
    translations.views("interest_area", collections.interestAreas, ["title", "description"], byLocale),
    translations.views("focus_area", collections.focusAreas, ["title", "description", "currentLabel", "targetLabel"], byLocale),
  ]);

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
      translation: {
        fields: [{ name: "degree", label: "Degree" }, { name: "field", label: "Field" }, { name: "description", label: c("description"), type: "textarea" }] as TranslatedFieldConfig[],
        views: educationViews,
      },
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
      translation: { fields: titleDescription, views: achievementViews },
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
      secondary: ["year"],
      fields: [{ name: "year", label: "Year", type: "number", required: true }, { name: "icon", label: "Icon (emoji)" }, ...textFields, ...visibility],
      sample: true,
      translation: { fields: titleDescription, views: timelineViews },
    },
    interestAreas: {
      primary: "title",
      secondary: ["icon"],
      fields: [{ name: "icon", label: "Icon (emoji)", required: true }, { name: "progress", label: `${c("progress")} (optional)`, type: "number" }, ...textFields, ...visibility],
      sample: true,
      translation: { fields: titleDescription, views: interestViews },
    },
    focusAreas: {
      primary: "title",
      secondary: ["summary"],
      // List line: "Có đích · 6.5 → 7.5 · 55%", "Đồng bộ Mục tiêu · 40%" or "Liên tục · now → next".
      items: collections.focusAreas.map((a) => {
        const v = focusView(a, focusLinks[a.id]);
        const arrow = (from: string, to: string) => [from, to].filter(Boolean).join(" → ");
        const kindLabel = v.kind === "ongoing" ? t("focusKindOngoing") : v.synced === "goal" ? t("focusSyncedGoal") : v.synced === "learning_track" ? t("focusSyncedTrack") : t("focusKindTarget");
        const summary = v.kind === "target" ? [kindLabel, arrow(v.from, v.to), `${v.progress}%`] : [kindLabel, arrow(v.now, v.next)];
        return { ...a, mode: focusModeValue(a), summary: summary.filter(Boolean).join(" · ") };
      }),
      fields: [
        { name: "title", label: c("title"), required: true },
        {
          name: "mode",
          label: t("focusKind"),
          type: "select",
          defaultValue: "target",
          options: focusModes,
          full: true,
          dependsOn: {
            field: "mode",
            hints: Object.fromEntries(focusModes.map((m) => [m.value, m.value === "target" ? t("focusKindTargetHint") : m.value === "ongoing" ? t("focusKindOngoingHint") : syncedHint])),
          },
        },
        {
          name: "currentLabel",
          label: t("focusNow"),
          dependsOn: { field: "mode", show: ["target", "ongoing"], hints: { target: t("focusNowTargetHint"), ongoing: t("focusNowOngoingHint") } },
        },
        {
          name: "targetLabel",
          label: t("focusGoal"),
          dependsOn: {
            field: "mode",
            show: ["target", "ongoing"],
            labels: { target: t("focusGoal"), ongoing: t("focusNext") },
            hints: { target: t("focusGoalHint"), ongoing: t("focusNextHint") },
          },
        },
        {
          name: "progress",
          label: `${c("progress")} %`,
          type: "number",
          required: true,
          defaultValue: 0,
          hint: t("focusProgressHint"),
          dependsOn: { field: "mode", show: ["target"] },
        },
        { name: "description", label: c("description"), type: "textarea" },
        ...visibility,
      ],
      sample: true,
      translation: {
        fields: [
          { name: "title", label: c("title") },
          { name: "currentLabel", label: t("focusNow") },
          { name: "targetLabel", label: `${t("focusGoal")} / ${t("focusNext")}` },
          { name: "description", label: c("description"), type: "textarea" },
        ] as TranslatedFieldConfig[],
        views: focusViews,
      },
    },
  } satisfies Record<
    keyof typeof collections,
    { primary: string; secondary: string[]; fields: FieldConfig[]; items?: unknown[]; sample?: boolean; translation?: { fields: TranslatedFieldConfig[]; views: Record<string, Record<string, TranslationView>> } }
  >;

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
                  <Field name="bio" label={t("bio")} type="textarea" defaultValue={me.bio} rows={6} className="sm:col-span-2" />
                  <Field name="careerSummary" label={t("careerSummary")} type="textarea" defaultValue={me.careerSummary} className="sm:col-span-2" />
                  <Field name="email" label={t("email")} type="email" defaultValue={me.email} />
                  <Field name="phone" label={t("phone")} defaultValue={me.phone} />
                  <Field name="location" label={t("location")} defaultValue={me.location} />
                  <Field name="birthDate" label={t("birthDate")} type="date" defaultValue={me.birthDate} />
                  <Field name="isPublic" label={t("isPublic")} type="checkbox" defaultValue={me.isPublic} />
                  <TranslationFields
                    fields={[
                      { name: "headline", label: t("headline") },
                      { name: "bio", label: t("bio"), type: "textarea" },
                      { name: "careerSummary", label: t("careerSummary"), type: "textarea" },
                    ]}
                    contentLocale={me.contentLocale}
                    views={profileViews[me.id]}
                    aiEnabled={aiEnabled}
                  />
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
              translation={(config[k] as { translation?: { fields: TranslatedFieldConfig[]; views: Record<string, Record<string, TranslationView>> } }).translation}
              sample={(config[k] as { sample?: boolean }).sample}
              aiEnabled={aiEnabled}
              items={((config[k] as { items?: unknown[] }).items ?? collections[k]) as unknown as ({ id: string } & Record<string, unknown>)[]}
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
                      {m.subject ?? tc("noSubject")} {!m.isRead ? <Badge className="ml-1">new</Badge> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format.dateTime(new Date(m.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                      {/* Messages from before the form became anonymous still carry a sender. */}
                      {m.name || m.email ? ` · ${[m.name, m.email && `<${m.email}>`].filter(Boolean).join(" ")}` : ` · ${tc("anonymous")}`}
                    </p>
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
