import "server-only";
import { cache } from "react";
import { systemClock } from "@/core/clock";
import { UnauthorizedError } from "@/core/errors";
import { GeminiLanguageModel, UnavailableLanguageModel } from "@/infrastructure/ai/gemini";
import { LlmTranslator } from "@/infrastructure/ai/llm-translator";
import { createLogger } from "@/infrastructure/logger";
import { env, isSupabaseConfigured } from "@/infrastructure/env";
import { sanitizeRichText } from "@/infrastructure/html/sanitize";
import { claimsToUser } from "@/infrastructure/supabase/middleware";
import { createSupabasePublicClient, createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { AssistantService, InsightService } from "@/modules/ai/application/assistant.service";
import { ToolExecutor } from "@/modules/ai/application/tools";
import { createAiConversationRepository, SupabaseAiInsightRepository, SupabaseAiMessageRepository } from "@/modules/ai/infrastructure/ai.repository";
import { SnapshotService } from "@/modules/analytics/application/snapshot.service";
import { BlogService } from "@/modules/blog/application/blog.service";
import { createBlogCategoryRepository, SupabaseBlogImageRepository, SupabaseBlogRepository, SupabasePublicBlogReader } from "@/modules/blog/infrastructure/blog.repository";
import { CalendarService } from "@/modules/calendar/application/calendar.service";
import { createCalendarEventRepository } from "@/modules/calendar/infrastructure/event.repository";
import { ContactService } from "@/modules/contact/application/contact.service";
import { SupabaseContactRepository } from "@/modules/contact/infrastructure/contact.repository";
import { GoalService } from "@/modules/goals/application/goal.service";
import { createGoalProgressRepository, createGoalRepository } from "@/modules/goals/infrastructure/goal.repository";
import { HabitService } from "@/modules/habits/application/habit.service";
import { createHabitRepository, SupabaseHabitLogRepository, SupabaseLinkedActivityReader } from "@/modules/habits/infrastructure/habit.repository";
import { KnowledgeService } from "@/modules/knowledge/application/knowledge.service";
import { createNoteCategoryRepository, SupabaseNoteRepository } from "@/modules/knowledge/infrastructure/note.repository";
import { LearningService } from "@/modules/learning/application/learning.service";
import {
  createLearningLogRepository,
  createLearningSubjectRepository,
  createLearningTrackRepository,
  fetchPublicStudyMinutes,
} from "@/modules/learning/infrastructure/learning.repository";
import { PortfolioQuery, ProfileService } from "@/modules/profile/application/profile.service";
import { SupabaseFocusLinkReader, SupabaseProfileRepository, supabaseCollectionRepositories } from "@/modules/profile/infrastructure/profile.repository";
import { ReadingService } from "@/modules/reading/application/reading.service";
import { createBookNoteRepository, createBookRepository } from "@/modules/reading/infrastructure/book.repository";
import { SettingsService } from "@/modules/settings/application/settings.service";
import { SupabaseSettingsRepository } from "@/modules/settings/infrastructure/settings.repository";
import { SportService } from "@/modules/sports/application/sport.service";
import { TranslationService } from "@/modules/translation/application/translation.service";
import { SupabaseTranslationRepository } from "@/modules/translation/infrastructure/translation.repository";
import {
  createSportMetricRepository,
  createSportRepository,
  createSportSessionRepository,
} from "@/modules/sports/infrastructure/sport.repository";

const translationLog = createLogger("translation");
const reportTranslationError = (error: unknown) => translationLog.warn("translation failed (content was saved)", { error });

/**
 * Composition root for authenticated requests. Memoised per request via React `cache`,
 * so every Server Component / Action in one request shares the same instances.
 */
export const getAppContainer = cache(async () => {
  const db = await createSupabaseServerClient();
  // Verified locally (asymmetric signing key), so no Auth-server round trip per request.
  const { data } = await db.auth.getClaims();
  const user = claimsToUser(data?.claims);
  if (!user) throw new UnauthorizedError();

  const settings = new SettingsService(new SupabaseSettingsRepository(db), user.id);
  const prefs = await settings.get();
  const clock = systemClock(prefs.timezone);

  const goals = new GoalService(createGoalRepository(db), createGoalProgressRepository(db), clock);
  const calendar = new CalendarService(createCalendarEventRepository(db), clock);
  const learning = new LearningService(createLearningTrackRepository(db), createLearningSubjectRepository(db), createLearningLogRepository(db), clock);
  const habits = new HabitService(createHabitRepository(db), new SupabaseHabitLogRepository(db), clock, new SupabaseLinkedActivityReader(db));
  const reading = new ReadingService(createBookRepository(db), createBookNoteRepository(db), clock);
  const sports = new SportService(createSportRepository(db), createSportMetricRepository(db), createSportSessionRepository(db), clock);
  const profile = new ProfileService(new SupabaseProfileRepository(db), supabaseCollectionRepositories(db), user.id, new SupabaseFocusLinkReader(db));
  const blog = new BlogService(new SupabaseBlogRepository(db), createBlogCategoryRepository(db), sanitizeRichText, clock);
  const knowledge = new KnowledgeService(new SupabaseNoteRepository(db), createNoteCategoryRepository(db), sanitizeRichText);
  const snapshot = new SnapshotService({ goals, learning, habits, sports, reading, calendar, settings, clock });
  const contact = new ContactService(new SupabaseContactRepository(db), user.id);

  const { GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TRANSLATION_MODEL } = env();
  // Assistant/insights: the main model, falling back to the lite one when overloaded.
  const gemini = GEMINI_API_KEY ? new GeminiLanguageModel(GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TRANSLATION_MODEL) : null;
  const translationModel = GEMINI_API_KEY ? new GeminiLanguageModel(GEMINI_API_KEY, GEMINI_TRANSLATION_MODEL, GEMINI_MODEL) : null;
  const model = gemini ?? new UnavailableLanguageModel();
  const translations = new TranslationService(
    new SupabaseTranslationRepository(db),
    translationModel ? new LlmTranslator(translationModel) : null,
    sanitizeRichText,
    reportTranslationError,
  );

  // Synchronous: the owner's name is only needed when sending a message, not to render the page.
  const assistant = () =>
    new AssistantService({
      model,
      conversations: createAiConversationRepository(db),
      messages: new SupabaseAiMessageRepository(db),
      tools: new ToolExecutor({ snapshot, calendar, goals, learning, habits, sports, reading, clock, monthlyReadingGoal: prefs.monthlyReadingGoal }),
      clock,
      ownerName: () => profile.getProfile().then((me) => me.fullName ?? "", () => ""),
      aiEnabled: prefs.aiEnabled,
    });
  const insights = new InsightService({ model, insights: new SupabaseAiInsightRepository(db), snapshot, clock });

  return {
    db,
    user,
    prefs,
    clock,
    aiConfigured: Boolean(GEMINI_API_KEY),
    settings,
    profile,
    goals,
    calendar,
    learning,
    habits,
    reading,
    sports,
    blog,
    blogImages: new SupabaseBlogImageRepository(db),
    knowledge,
    snapshot,
    contact,
    assistant,
    insights,
    translations,
  };
});

export type AppContainer = Awaited<ReturnType<typeof getAppContainer>>;

/** Anonymous composition root for public pages; null when Supabase isn't configured (e.g. CI build). */
export const getPublicContainer = cache(() => {
  if (!isSupabaseConfigured()) return null;
  let ownerId: string;
  try {
    ownerId = env().SITE_OWNER_ID;
  } catch {
    return null;
  }
  const db = createSupabasePublicClient();
  // Read-only: anonymous visitors see stored translations of public content; nothing is translated here.
  const translations = new TranslationService(new SupabaseTranslationRepository(db), null, sanitizeRichText);
  return {
    ownerId,
    portfolio: new PortfolioQuery(new SupabaseProfileRepository(db), supabaseCollectionRepositories(db), translations, ownerId, new SupabaseFocusLinkReader(db)),
    blog: new SupabasePublicBlogReader(db, ownerId, translations),
    studyMinutes: (days: number) => fetchPublicStudyMinutes(db, ownerId, days),
    contact: new ContactService(new SupabaseContactRepository(db), ownerId),
  };
});
