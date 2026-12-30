import type { Message } from 'discord.js';
import { afkMap, clearAfk } from '../core/db.ts';
import { noop, remove } from '../core/discord.ts';
export async function handleAfk(message: Message<true>): Promise<void> {
  const statuses = await afkMap(message.guildId);
  const reply = (content: string) => message.reply({ content, allowedMentions: { parse: [], repliedUser: false } }).catch(noop);
  const own = statuses[message.author.id];
  if (own && Date.now() - own.since > 3000) {
    await clearAfk(message.guildId, message.author.id);
    const welcome = await reply('Welcome back! I removed your AFK.');
    if (welcome) setTimeout(() => void remove(welcome), 8000);
  }
  for (const user of message.mentions.users.values()) {
    const status = statuses[user.id];
    if (status && user.id !== message.author.id && !user.bot) await reply(`<@${user.id}> is currently AFK, reason: **${status.reason}**`);
  }
}
