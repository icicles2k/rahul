import { randomBytes } from 'node:crypto';
import type { Message } from 'discord.js';
import { guildConfig, pending, updateConfig } from '../core/db.ts';
import { fail, isManager, remove, sendTemp } from '../core/discord.ts';
export async function suggest(message: Message<true>, kind: 'word' | 'link', value: string, severe = false): Promise<void> {
  const { guildId, author } = message;
  await remove(message);
  const list = kind === 'link' ? 'links' : severe ? 'severe' : 'filtered';
  const config = await guildConfig(guildId);
  const exists = kind === 'link' ? config.links.includes(value) : config.severe.includes(value) || config.filtered.includes(value);
  if (exists) fail(`That ${kind} is already on the list.`);
  if (isManager(author.id)) {
    await updateConfig(guildId, { $addToSet: { [list]: value } });
    return sendTemp(message, `Added the ${kind}.`, 5000);
  }
  if (await pending.findOne({ guildId, word: value })) fail(`That ${kind} is already waiting for approval.`);
  const _id = randomBytes(4).toString('hex').toUpperCase();
  await pending.insertOne({ _id, guildId, word: value, kind, severe, suggestedBy: author.id, createdAt: new Date() });
  await sendTemp(message, `Sent the ${kind} for approval. (${_id})`, 5000);
}
