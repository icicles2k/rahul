import type { Context } from '../core/command.ts';
import { infractions, type Type } from '../core/db.ts';
import { fail, isStaff, noop, paginate } from '../core/discord.ts';
import { historyPages } from '../ui.ts';
export async function showHistory({ message, client, member, author, args }: Context, filter: { types?: Type[]; automod?: boolean; hideMods?: boolean }) {
  const { types = [], automod, hideMods } = filter;
  const staff = isStaff(member);
  const target = args.done ? author : await args.user('view');
  if (!staff && target.id !== author.id) fail('You can only view your own infractions.');
  const list = await infractions
    .find({ guildId: message.guildId, userId: target.id, ...(automod && { source: 'AUTOMOD' as const }), ...(types.length && { type: { $in: types } }) })
    .sort({ createdAt: 1 })
    .toArray();
  const words = [automod && 'automod', types.map((t) => t.toLowerCase()).join('/')].filter(Boolean).join(' ');
  const label = words && `${words} `;
  if (!list.length) return message.reply(`${target.id === author.id ? 'You have' : `${target.username} has`} no ${label}strikes.`);
  const names = new Map<string, string>();
  if (staff && !hideMods) {
    await Promise.all([...new Set(list.map((i) => i.moderatorId))].map(async (id) => names.set(id, (await client.users.fetch(id).catch(noop))?.username ?? 'Unknown')));
  }
  await paginate(message, historyPages(target, list, label, names));
}
