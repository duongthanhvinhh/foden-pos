import type { ContentLocale } from "@/modules/translation/domain/translation";
import type { FocusArea, InterestArea, TimelineEvent } from "@/modules/profile/domain/profile";

/**
 * Fallback portfolio content shown until the owner fills the database (and for builds
 * without Supabase). Static, so it carries both languages itself.
 */
const stamp = { createdAt: "", updatedAt: "", sortOrder: 0, isPublic: true };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Bi = readonly [en: string, vi: string];
const pick = (text: Bi, locale: ContentLocale) => (locale === "vi" ? text[1] : text[0]);

const interestAreas: [string, Bi, Bi][] = [
  ["🤖", ["AI & Human Productivity", "AI & Năng suất con người"], ["Exploring how AI can amplify human capability, improve knowledge management and simplify everyday decision-making.", "Khám phá cách AI nâng cao năng lực con người, cải thiện quản lý tri thức và đơn giản hóa việc ra quyết định hằng ngày."]],
  ["🎓", ["Learning & Education", "Học tập & Giáo dục"], ["Pursuing a Master's degree while continuously developing professional and personal skills.", "Theo đuổi bằng Thạc sĩ đồng thời liên tục phát triển kỹ năng chuyên môn và cá nhân."]],
  ["🌏", ["Languages & Global Communication", "Ngoại ngữ & Giao tiếp toàn cầu"], ["Improving IELTS and Chinese for broader opportunities and global communication.", "Nâng cao IELTS và tiếng Trung để mở rộng cơ hội và giao tiếp toàn cầu."]],
  ["💼", ["Technology & Leadership", "Công nghệ & Lãnh đạo"], ["Interested in the intersection of software engineering, IT governance, digital transformation and leadership.", "Quan tâm đến giao điểm giữa kỹ thuật phần mềm, quản trị CNTT, chuyển đổi số và lãnh đạo."]],
  ["🏅", ["Sports & Well-being", "Thể thao & Sức khỏe"], ["Staying active through sports while building discipline, resilience and maintaining a healthy lifestyle.", "Duy trì vận động qua thể thao, rèn luyện kỷ luật, sự bền bỉ và lối sống lành mạnh."]],
  ["🚀", ["Building Better Systems", "Xây dựng hệ thống tốt hơn"], ["Creating systems that improve productivity, learning and long-term personal growth.", "Tạo ra các hệ thống cải thiện năng suất, việc học và sự phát triển cá nhân dài hạn."]],
];

const focusAreas: [Bi, number][] = [
  [["AI Integration", "Tích hợp AI"], 45],
  [["Master's Degree", "Thạc sĩ"], 30],
  [["IELTS", "IELTS"], 55],
  [["Chinese", "Tiếng Trung"], 25],
  [["Career Growth", "Phát triển sự nghiệp"], 60],
  [["Sports & Health", "Thể thao & Sức khỏe"], 50],
  [["Reading", "Đọc sách"], 40],
];

const timeline: [number, Bi, string][] = [
  [2017, ["Entered university", "Vào đại học"], "🎒"],
  [2021, ["Graduated", "Tốt nghiệp"], "🎓"],
  [2022, ["Software Engineer", "Kỹ sư phần mềm"], "💼"],
  [2024, ["Master's Degree", "Thạc sĩ"], "📘"],
  [2025, ["AI Exploration", "Khám phá AI"], "🤖"],
];

export const defaultInterestAreas = (locale: ContentLocale): InterestArea[] =>
  interestAreas.map(([icon, title, description], i) => ({
    ...stamp, id: id(i + 1), icon, title: pick(title, locale), description: pick(description, locale), progress: null, contentLocale: locale,
  }));

export const defaultFocusAreas = (locale: ContentLocale): FocusArea[] =>
  focusAreas.map(([title, progress], i) => ({ ...stamp, id: id(20 + i), title: pick(title, locale), description: "", progress, contentLocale: locale }));

export const defaultTimeline = (locale: ContentLocale): TimelineEvent[] =>
  timeline.map(([year, title, icon], i) => ({ ...stamp, id: id(40 + i), year, icon, title: pick(title, locale), description: "", contentLocale: locale }));
