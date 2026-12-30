import { randomInt } from 'node:crypto';
import type { Guild, GuildMember, Message, User } from 'discord.js';
import { env } from '../config.ts';
import { altGroups, exclusive, guildConfig, type Infraction, infractions, type Type } from '../core/db.ts';
import { fail, noop, respond, sendDm } from '../core/discord.ts';
import { DAY, duration, truncate } from '../core/time.ts';
import { actionLine, card, caseCard, dmCard, type Row } from '../ui.ts';
export interface Punish {
  guild: Guild;
  user: User;
  member?: GuildMember | null;
  moderator: User;
  reason: string;
  source?: 'MANUAL' | 'AUTOMOD';
  content?: string;
  durationMs?: number;
  expiresInDays?: number;
  deleteMessageSeconds?: number;
  dmRows?: Row[];
  dm?: boolean;
}
export const newId = () => `${randomInt(1, 10)}${Array.from({ length: 18 }, () => randomInt(10)).join('')}`;
const DEFAULT_EXPIRY: Partial<Record<Type, number>> = { WARN: 30, VERBAL: 1, MUTE: 30 };
const APPLY: Partial<Record<Type, (o: Punish, audit: string) => Promise<unknown>>> = {
  MUTE: (o, audit) => o.member!.timeout(o.durationMs!, audit),
  UNMUTE: (o, audit) => o.member!.timeout(null, audit),
  KICK: (o, audit) => o.member!.kick(audit),
  BAN: (o, audit) => o.guild.members.ban(o.user.id, { reason: audit, deleteMessageSeconds: o.deleteMessageSeconds ?? 0 }),
  UNBAN: (o, audit) => o.guild.members.unban(o.user.id, audit)
};
export async function modLog(guild: Guild, message: ReturnType<typeof card>): Promise<string | undefined> {
  try {
    const channel = await guild.channels.fetch(env.modLogChannel);
    if (channel?.isSendable()) return (await channel.send({ embeds: [message], allowedMentions: { parse: [] } })).url;
  } catch (error) {
    console.warn(`Could not post to the mod-log in guild ${guild.id}:`, error);
  }
}
export const logAction = (guild: Guild, action: string, rows: Row[]) => modLog(guild, card({ rows: [['Action', action], ...rows] }));
export async function punish(type: Type, o: Punish): Promise<Infraction> {
  const days = o.expiresInDays ?? DEFAULT_EXPIRY[type];
  const expiresAt = days ? new Date(Date.now() + days * DAY) : null;
  const record: Infraction = {
    _id: newId(),
    guildId: o.guild.id,
    type,
    source: o.source ?? 'MANUAL',
    userId: o.user.id,
    moderatorId: o.moderator.id,
    reason: o.reason,
    content: o.content,
    duration: o.durationMs,
    endsAt: o.durationMs ? new Date(Date.now() + o.durationMs) : null,
    endNotified: false,
    createdAt: new Date(),
    expiresAt,
    purgeAt: expiresAt && env.retentionDays ? new Date(expiresAt.getTime() + env.retentionDays * DAY) : null
  };
  // A newer ban or unban cancels any pending temporary ban.
  if (type === 'BAN' || type === 'UNBAN') await infractions.updateMany({ guildId: o.guild.id, userId: o.user.id, type: 'BAN' }, { $set: { endNotified: true } });
  await infractions.insertOne(record);
  const notify = async () => {
    if (o.dm === false || type === 'NOTE' || type === 'VERBAL' || type === 'UNBAN' || type === 'FILESTRIKE' || (type === 'BAN' && !o.member)) return;
    const lasts = o.durationMs ?? (type === 'WARN' && days ? days * DAY : 0);
    const rows: Row[] = [...(o.dmRows ?? []), ['Expires', !!lasts && duration(lasts)]];
    await sendDm(o.user, dmCard(o.guild, type, o.reason, record._id, rows));
  };
  const dmFirst = type === 'KICK' || type === 'BAN'; // afterwards we may no longer be able to reach them
  if (dmFirst) await notify();
  try {
    await APPLY[type]?.(o, truncate(`${o.reason} (by ${o.moderator.username})`, 512));
  } catch (error) {
    await infractions.deleteOne({ _id: record._id });
    throw error;
  }
  if (type === 'UNMUTE') await infractions.updateMany({ guildId: o.guild.id, userId: o.user.id, type: 'MUTE' }, { $set: { endNotified: true } });
  if (!dmFirst) void notify().catch(console.warn); // no need to keep the moderator waiting
  if (type !== 'NOTE') {
    record.log = await modLog(o.guild, caseCard(record));
    if (record.log) void infractions.updateOne({ _id: record._id }, { $set: { log: record.log } }).catch(console.warn);
  }
  return record;
}
export async function act(message: Message<true>, args: { flag(name: string): boolean }, type: Type, verb: string, options: Omit<Punish, 'guild' | 'moderator'>): Promise<Infraction> {
  let record!: Infraction;
  const ran = await exclusive(`${type}:${options.user.id}`, async () => {
    const [saved, alts] = await Promise.all([
      punish(type, { ...options, guild: message.guild, moderator: message.author }),
      findAlts(message.guildId, options.user.id).catch(() => [])
    ]);
    record = saved;
    await respond(message, args, actionLine(verb, options.user.id, record._id, options.durationMs, alts, record.log)).catch(noop);
  });
  if (!ran) fail(`Whoops! Double ${type.toLowerCase()} prevented.`);
  return record;
}
export const notExpired = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });
export const countWarns = (guildId: string, userId: string, sinceMs?: number) =>
  infractions.countDocuments({ guildId, userId, type: 'WARN', ...(sinceMs ? { createdAt: { $gte: new Date(Date.now() - sinceMs) } } : notExpired()) });
export async function escalate(member: GuildMember, moderator: User): Promise<void> {
  const warns = await countWarns(member.guild.id, member.id);
  const step = (await guildConfig(member.guild.id)).escalations.find((s) => s.warns === warns);
  if (!step) return;
  const possible = { MUTE: member.moderatable, KICK: member.kickable, BAN: member.bannable }[step.action];
  if (!possible) return void console.warn(`Escalation cannot ${step.action.toLowerCase()} ${member.id} due to hierarchy issues.`);
  await punish(step.action, {
    guild: member.guild,
    user: member.user,
    member,
    moderator,
    reason: `Accumulating ${warns} warnings within 30 days.`,
    durationMs: step.action === 'MUTE' ? (step.duration ?? undefined) : undefined
  });
}
export async function findAlts(guildId: string, userId: string): Promise<string[]> {
  const group = await altGroups.findOne({ guildId, ids: userId });
  return group?.ids.filter((id) => id !== userId) ?? [];
}
export async function linkAlts(guildId: string, a: string, b: string): Promise<boolean> {
  const groups = await altGroups.find({ guildId, ids: { $in: [a, b] } }).toArray();
  if (groups.some((g) => g.ids.includes(a) && g.ids.includes(b))) return false;
  const ids = [...new Set([a, b, ...groups.flatMap((g) => g.ids)])];
  await altGroups.deleteMany({ _id: { $in: groups.map((g) => g._id) } });
  await altGroups.insertOne({ guildId, ids });
  return true;
}
export async function clearAlts(guildId: string, userId: string): Promise<number> {
  const count = (await findAlts(guildId, userId)).length;
  if (count > 1) await altGroups.updateOne({ guildId, ids: userId }, { $pull: { ids: userId } });
  else await altGroups.deleteOne({ guildId, ids: userId });
  return count;
}
