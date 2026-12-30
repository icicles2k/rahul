import type { Message, PartialMessage } from 'discord.js';
import { env } from '../config.ts';
import { noop } from '../core/discord.ts';
import { truncate } from '../core/time.ts';
import { card, COLORS, type Row, where, who } from '../ui.ts';
type Any = Message | PartialMessage;
const loggable = (m: Any) =>
  !!env.messageLogChannel && m.inGuild() && !m.author?.bot && !m.webhookId && !m.system && !m.content?.toLowerCase().startsWith(env.prefix.toLowerCase());
async function log(message: Any, color: number, action: string, rows: Row[]): Promise<void> {
  const channel = await message.client.channels.fetch(env.messageLogChannel!).catch(noop);
  if (!channel?.isSendable()) return;
  const origin: Row[] = [
    ['Action', action],
    ['Author', message.author ? who(message.author.id) : 'Unknown (message was not cached)', true],
    ['Channel', where(message.channelId), true]
  ];
  await channel.send({ embeds: [card({ color, rows: [...origin, ...rows] })], allowedMentions: { parse: [] } }).catch(noop);
}
export async function logUpdate(before: Any, after: Any): Promise<void> {
  if (!loggable(after) || before.content === after.content || after.content === null) return;
  await log(after, COLORS.main, 'Message Updated', [
    ['Old Message', truncate(before.content || 'N/A', 1000)],
    ['New Message', truncate(after.content || 'N/A', 1000)],
    ['Jump', `[Jump to message](${after.url})`]
  ]);
}
export async function logDelete(message: Any): Promise<void> {
  if (!loggable(message)) return;
  await log(message, COLORS.danger, 'Message Deleted', [
    ['Message', truncate(message.content || 'N/A', 1000)],
    ['Attachments', [...message.attachments.values()].map((file) => file.name).join(', ')]
  ]);
}
