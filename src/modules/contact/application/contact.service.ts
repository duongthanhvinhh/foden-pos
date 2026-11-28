import { isLikelySpam, type ContactMessageInput, type ContactRepository } from "../domain/contact";

export class ContactService {
  constructor(
    private readonly repo: ContactRepository,
    private readonly ownerId: string,
  ) {}

  /** Spam is silently accepted (no signal to bots) but not stored. */
  async submit(input: ContactMessageInput, now = Date.now()): Promise<{ stored: boolean }> {
    if (isLikelySpam(input, now)) return { stored: false };
    const { name, email, subject, message } = input;
    await this.repo.submit(this.ownerId, { name, email, subject, message });
    return { stored: true };
  }

  inbox(limit?: number) {
    return this.repo.listInbox(limit);
  }

  markRead(id: string) {
    return this.repo.markRead(id);
  }

  delete(id: string) {
    return this.repo.delete(id);
  }
}
