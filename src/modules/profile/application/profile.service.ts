import { NotFoundError } from "@/core/errors";
import type { TranslationService } from "@/modules/translation/application/translation.service";
import type { ContentLocale } from "@/modules/translation/domain/translation";
import {
  profileCollectionKeys,
  type CollectionEntity,
  type CollectionInput,
  type CollectionRepositoryFactory,
  type FocusLink,
  type FocusLinkReader,
  type Profile,
  type ProfileCollectionKey,
  type ProfileInput,
  type ProfileRepository,
  type PublicPortfolio,
} from "../domain/profile";

const byFocusId = (links: FocusLink[]) => Object.fromEntries(links.map((l) => [l.focusId, l]));

export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly collections: CollectionRepositoryFactory,
    private readonly userId: string,
    private readonly focusLinks?: FocusLinkReader,
  ) {}

  /** Live goal/track data for the owner's synced focus areas, by focus area id. */
  async focusLinksById(): Promise<Record<string, FocusLink>> {
    return this.focusLinks ? byFocusId(await this.focusLinks.forOwner(this.userId)) : {};
  }

  async getProfile(): Promise<Profile> {
    const profile = await this.profiles.get(this.userId);
    if (!profile) throw new NotFoundError("Profile");
    return profile;
  }

  updateProfile(input: ProfileInput): Promise<Profile> {
    return this.profiles.update(this.userId, input);
  }

  /** `url` is the cropped avatar; `originalUrl` the full photo it was cropped from. */
  setAvatar(url: string | null, originalUrl: string | null = null): Promise<Profile> {
    return this.profiles.update(this.userId, { avatarUrl: url, avatarOriginalUrl: originalUrl });
  }

  setCv(url: string | null): Promise<Profile> {
    return this.profiles.update(this.userId, { cvUrl: url });
  }

  listCollection<K extends ProfileCollectionKey>(key: K): Promise<CollectionEntity<K>[]> {
    return this.collections(key).list({ orderBy: [{ field: "sortOrder" }, { field: "createdAt" }] } as never);
  }

  async listAllCollections(): Promise<{ [K in ProfileCollectionKey]: CollectionEntity<K>[] }> {
    const entries = await Promise.all(profileCollectionKeys.map(async (k) => [k, await this.listCollection(k)] as const));
    return Object.fromEntries(entries) as { [K in ProfileCollectionKey]: CollectionEntity<K>[] };
  }

  saveCollectionItem<K extends ProfileCollectionKey>(key: K, id: string | null, input: CollectionInput<K>) {
    const repo = this.collections(key);
    return id ? repo.update(id, input) : repo.create(input);
  }

  deleteCollectionItem(key: ProfileCollectionKey, id: string): Promise<void> {
    return this.collections(key).delete(id);
  }
}

/** Read model for the public site (anonymous client, scoped to the owner, RLS: is_public). */
export class PortfolioQuery {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly collections: CollectionRepositoryFactory,
    private readonly translations: TranslationService,
    private readonly ownerId: string,
    private readonly focusLinks?: FocusLinkReader,
  ) {}

  /** Portfolio as shown to a visitor in `locale`: machine/manual translations applied, originals as fallback. */
  async get(locale: ContentLocale): Promise<PublicPortfolio> {
    const list = <K extends ProfileCollectionKey>(key: K) =>
      this.collections(key).list({
        where: { userId: this.ownerId },
        orderBy: [{ field: "sortOrder" }, { field: "createdAt" }],
      } as never) as Promise<CollectionEntity<K>[]>;

    const [profile, educations, languages, certificates, achievements, socialLinks, timelineEvents, interestAreas, focusAreas, links] =
      await Promise.all([
        this.profiles.get(this.ownerId),
        list("educations"),
        list("languages"),
        list("certificates"),
        list("achievements"),
        list("socialLinks"),
        list("timelineEvents"),
        list("interestAreas"),
        list("focusAreas"),
        this.focusLinks ? this.focusLinks.forOwner(this.ownerId) : Promise.resolve([]),
      ]);

    const byLocale = <T extends { contentLocale: ContentLocale }>(item: T) => item.contentLocale;
    const [localProfile, localEducations, localAchievements, localTimeline, localInterests, localFocus, localLinks] = await Promise.all([
      profile ? this.translations.localize("profile", [profile], locale, byLocale).then((r) => r[0] ?? profile) : Promise.resolve(null),
      this.translations.localize("education", educations, locale, byLocale),
      this.translations.localize("achievement", achievements, locale, byLocale),
      this.translations.localize("timeline_event", timelineEvents, locale, byLocale),
      this.translations.localize("interest_area", interestAreas, locale, byLocale),
      this.translations.localize("focus_area", focusAreas, locale, byLocale),
      this.localizeTrackLevels(links, locale),
    ]);

    return {
      profile: localProfile,
      educations: localEducations,
      languages,
      certificates,
      achievements: localAchievements,
      socialLinks,
      timelineEvents: localTimeline.sort((a, b) => a.year - b.year),
      interestAreas: localInterests,
      focusAreas: localFocus,
      focusLinks: byFocusId(localLinks),
    };
  }

  /** A focus area synced to a learning track shows the track's level labels in the reader's language. */
  private async localizeTrackLevels(links: FocusLink[], locale: ContentLocale): Promise<FocusLink[]> {
    const tracks = links.flatMap((l) => (l.track?.id ? [{ ...l.track, id: l.track.id }] : []));
    if (tracks.length === 0) return links;
    const local = new Map(
      (await this.translations.localize("learning_track", tracks, locale, (t) => t.contentLocale ?? "en")).map((t) => [t.id, t]),
    );
    return links.map((l) => {
      const track = l.track?.id ? local.get(l.track.id) : undefined;
      return track ? { ...l, track } : l;
    });
  }
}
