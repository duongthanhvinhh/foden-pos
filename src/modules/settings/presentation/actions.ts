"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction } from "@/infrastructure/http/create-action";
import { userSettingsInputSchema } from "../domain/settings";

export const saveSettings = createFormAction(
  userSettingsInputSchema,
  async (input) => void (await (await getAppContainer()).settings.save(input)),
  { name: "settings.save", revalidate: ["/dashboard", "/dashboard/settings"] },
);
