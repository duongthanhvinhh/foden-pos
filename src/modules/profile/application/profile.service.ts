import { NotFoundError } from "@/core/errors";
import {
  profileCollectionKeys,
  type CollectionEntity,
  type CollectionInput,
  type CollectionRepositoryFactory,
  type Profile,
  type ProfileCollectionKey,
  type ProfileInput,
  type ProfileRepository,
  type PublicPortfolio,
} from "../domain/profile";

export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly collections: CollectionRepositoryFactory,
    private readonly userId: string,
  ) {}

  async getProfile(): Promise<Profile> {
    const profile = await this.profiles.get(this.userId);
    if (!profile) throw new NotFoundError("Profile");
    return profile;
  }

  updateProfile(input: ProfileInput): Promise<Profile> {
    return this.profiles.update(this.userId, input);
  }

  setAvatar(url: string | null): Promise<Profile> {
    return this.profiles.update(this.userId, { avatarUrl: url });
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
    private readonly ownerId: string,
  ) {}

  async get(): Promise<PublicPortfolio> {
    const list = <K extends ProfileCollectionKey>(key: K) =>
      this.collections(key).list({
        where: { userId: this.ownerId },
        orderBy: [{ field: "sortOrder" }, { field: "createdAt" }],
      } as never) as Promise<CollectionEntity<K>[]>;

    const [profile, educations, languages, certificates, achievements, socialLinks, timelineEvents, interestAreas, focusAreas] =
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
      ]);
    return { profile, educations, languages, certificates, achievements, socialLinks, timelineEvents: timelineEvents.sort((a, b) => a.year - b.year), interestAreas, focusAreas };
  }
}
