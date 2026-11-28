import type { ContentLocale } from "@/modules/translation/domain/translation";
import type { FocusArea, InterestArea, TimelineEvent } from "@/modules/profile/domain/profile";

/**
 * Sample portfolio content: shown on the public site until the owner fills the database (and for
 * builds without Supabase), and importable from the dashboard as a starting point to edit.
 * Static, so it carries both languages itself.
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

type FocusDefault =
  | { kind: "target"; title: Bi; progress: number; from: Bi; to: Bi }
  | { kind: "ongoing"; title: Bi; now: Bi; next: Bi };

const focusAreas: FocusDefault[] = [
  { kind: "ongoing", title: ["AI Integration", "Tích hợp AI"], now: ["Bringing AI into everyday engineering work", "Đưa AI vào công việc kỹ thuật hằng ngày"], next: ["Ship an internal AI tool", "Ra mắt một công cụ AI nội bộ"] },
  { kind: "target", title: ["Master's Degree", "Thạc sĩ"], progress: 30, from: ["Year 1", "Năm 1"], to: ["Graduate", "Tốt nghiệp"] },
  { kind: "target", title: ["IELTS", "IELTS"], progress: 55, from: ["6.5", "6.5"], to: ["7.5", "7.5"] },
  { kind: "target", title: ["Chinese", "Tiếng Trung"], progress: 25, from: ["HSK 2", "HSK 2"], to: ["HSK 4", "HSK 4"] },
  { kind: "ongoing", title: ["Career Growth", "Phát triển sự nghiệp"], now: ["Software Engineer", "Kỹ sư phần mềm"], next: ["Senior / Tech Lead", "Senior / Tech Lead"] },
  { kind: "ongoing", title: ["Sports & Health", "Thể thao & Sức khỏe"], now: ["Training 3 times a week", "Tập 3 buổi mỗi tuần"], next: ["Keep it up for 6 months", "Duy trì liên tục 6 tháng"] },
  { kind: "target", title: ["Reading", "Đọc sách"], progress: 40, from: ["10 books", "10 cuốn"], to: ["24 books this year", "24 cuốn trong năm"] },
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
  focusAreas.map((f, i) => ({
    ...stamp,
    id: id(20 + i),
    title: pick(f.title, locale),
    description: "",
    contentLocale: locale,
    kind: f.kind,
    progress: f.kind === "target" ? f.progress : 0,
    currentLabel: pick(f.kind === "target" ? f.from : f.now, locale),
    targetLabel: pick(f.kind === "target" ? f.to : f.next, locale),
    source: "manual" as const,
    sourceId: null,
  }));

export const defaultTimeline = (locale: ContentLocale): TimelineEvent[] =>
  timeline.map(([year, title, icon], i) => ({ ...stamp, id: id(40 + i), year, icon, title: pick(title, locale), description: "", contentLocale: locale }));
