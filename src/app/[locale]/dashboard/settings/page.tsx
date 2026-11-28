import { getTranslations } from "next-intl/server";
import { Field, FieldGrid } from "@/components/shared/field";
import { ActionForm } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppContainer } from "@/infrastructure/container";
import { saveSettings } from "@/modules/settings/presentation/actions";
import { TranslateAllButton } from "@/modules/translation/presentation/translate-all-button";

const timezones = ["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "UTC"];

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const { prefs, user, aiConfigured } = await getAppContainer();
  const tt = await getTranslations("translation");
  const zones = timezones.includes(prefs.timezone) ? timezones : [prefs.timezone, ...timezones];

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardContent className="pt-5">
            <ActionForm action={saveSettings}>
              <FieldGrid>
                <Field name="timezone" label={t("timezone")} type="select" defaultValue={prefs.timezone} options={zones.map((z) => ({ value: z, label: z }))} /* i18n-ignore: IANA time zone names */ />
                <Field name="locale" label={t("locale")} type="select" defaultValue={prefs.locale} options={[{ value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }]} /> {/* i18n-ignore: language names are shown in their own language */}
                <Field name="weeklyStudyGoalMinutes" label={t("weeklyStudyGoal")} type="number" min={0} defaultValue={prefs.weeklyStudyGoalMinutes} />
                <Field name="monthlyReadingGoal" label={t("monthlyReadingGoal")} type="number" min={0} defaultValue={prefs.monthlyReadingGoal} />
                <Field name="weeklySportGoalSessions" label={t("weeklySportGoal")} type="number" min={0} defaultValue={prefs.weeklySportGoalSessions} />
                <Field name="aiEnabled" label={t("aiEnabled")} type="checkbox" defaultValue={prefs.aiEnabled} className="self-end pb-2" />
              </FieldGrid>
            </ActionForm>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-6">
        <Card>
          <CardHeader><CardTitle>{tt("translateAll")}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>{tt("translateAllHint")}</p>
            {!aiConfigured ? <p className="text-warning">{tt("disabled")}</p> : null}
            <TranslateAllButton aiEnabled={aiConfigured} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("account")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>{t("signedInAs", { email: user.email ?? "" })}</p>
            <p>{aiConfigured ? t("geminiConfigured") : t("geminiNotConfigured")}</p>
          </CardContent>
        </Card>
        </div>
      </div>
    </>
  );
}
