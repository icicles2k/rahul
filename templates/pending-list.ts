import type { Message } from 'discord.js';
import { pending } from '../core/db.ts';
import { fail, paginate } from '../core/discord.ts';
import { listPages } from '../ui.ts';
export async function showPending(message: Message<true>, kind: 'word' | 'link'): Promise<void> {
  const list = await pending.find({ guildId: message.guildId, kind: kind === 'link' ? 'link' : { $ne: 'link' } }).sort({ createdAt: 1 }).toArray();
  if (!list.length) fail(`There are no ${kind}s waiting for approval.`);
  const lines = list.map((e) =>
    kind === 'word' ? `\`${e._id}\` ||${e.word}|| (${e.severe ? 'severe' : 'filtered'}) by <@${e.suggestedBy}>` : `\`${e._id}\` \`${e.word}\` by <@${e.suggestedBy}>`
  );
  await paginate(message, listPages(`${kind === 'word' ? 'Words' : 'Links'} waiting for approval (${list.length})`, lines, 8));
}
