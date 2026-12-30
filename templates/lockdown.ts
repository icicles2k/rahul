import { ChannelType, type Guild, type GuildBasedChannel, type NewsChannel, PermissionFlagsBits, type TextChannel } from 'discord.js';
import { command } from '../core/command.ts';
import { exclusive, locks } from '../core/db.ts';
import { announce, confirm, fail, noop, sendTemp } from '../core/discord.ts';
import { logAction } from '../services/moderation.ts';
import { code, lockNotice, type Row, where, who } from '../ui.ts';
type Lockable = TextChannel | NewsChannel;
type Result = 'done' | 'skipped' | 'failed';
const isLockable = (c?: GuildBasedChannel | null): c is Lockable => c?.type === ChannelType.GuildText || c?.type === ChannelType.GuildAnnouncement;
async function lock(guild: Guild, channel: Lockable, by: string, reason: string): Promise<Result> {
  const { everyone } = guild.roles;
  if ((await locks.findOne({ _id: channel.id })) || !channel.permissionsFor(everyone).has(PermissionFlagsBits.SendMessages)) return 'skipped';
  if (!channel.manageable) return 'failed';
  const previous = channel.permissionOverwrites.cache.get(everyone.id)?.allow.has(PermissionFlagsBits.SendMessages) ? 'allow' : 'neutral';
  await locks.insertOne({ _id: channel.id, guildId: guild.id, previous, lockedBy: by });
  try {
    await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });
  } catch {
    await locks.deleteOne({ _id: channel.id });
    return 'failed';
  }
  return 'done';
}
async function unlock(guild: Guild, channel: Lockable, _by: string, reason: string): Promise<Result> {
  const record = await locks.findOne({ _id: channel.id });
  if (!record) return 'skipped';
  try {
    await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: record.previous === 'allow' ? true : null }, { reason });
  } catch {
    return 'failed';
  }
  await locks.deleteOne({ _id: channel.id });
  return 'done';
}
export function lockdown(name: 'lock' | 'unlock') {
  const unlocking = name === 'unlock';
  const Verb = unlocking ? 'Unlocked' : 'Locked';
  const change = unlocking ? unlock : lock;
  return command({
    about: `${unlocking ? 'Unlocks' : 'Locks'} a channel or the whole server.`,
    usage: '[channel] [reason]',
    examples: ['', '#general raid', 'server raid'],
    access: 'staff',
    async run({ message, client, guild, author, args }) {
      const server = !!args.option('server');
      const picked = server ? null : args.channel();
      const reason = args.rest();
      const audit = `${Verb} by ${author.username}${reason && `: ${reason}`}`.slice(0, 500);
      const notice = lockNotice(client, server, unlocking, reason);
      const log = (action: string, extra: Row) => logAction(guild, action, [['Moderator', who(author.id), true], extra, ['Reason', reason || 'No reason']]);
      if (!server) {
        const target = (picked ?? message.channel) as GuildBasedChannel;
        if (!isLockable(target)) fail(`That channel cannot be ${name}ed.`);
        let result: Result = 'skipped';
        if (!(await exclusive(`lock:${target.id}`, async () => (result = await change(guild, target, author.id, audit))))) fail('Already working on that channel.');
        if ((result as Result) === 'skipped') fail(unlocking ? 'That channel is not locked.' : 'That channel is already locked.');
        if ((result as Result) === 'failed') fail(`Failed to ${name} this channel.`);
        await target.send({ embeds: [notice] }).catch(noop);
        await announce(message, `${Verb} <#${target.id}>.`);
        return log(`Channel ${Verb}`, ['Channel', where(target.id), true]);
      }
      if (unlocking && !(await locks.findOne({ guildId: guild.id }))) fail('No channels are locked.');
      const warning = unlocking ? 'This will unlock EVERY channel locked by this bot.' : 'The ENTIRE server will go on lockdown.';
      if (!(await confirm(message, `${warning} Are you sure you want to continue?`))) return sendTemp(message, 'Cancelled.');
      const counts = { done: 0, skipped: 0, failed: 0 };
      const ran = await exclusive(`lockdown:${guild.id}`, async () => {
        const status = await message.reply(`${unlocking ? 'Unlocking' : 'Locking'} all channels..`);
        const channels = [...(await guild.channels.fetch()).values()].filter(isLockable);
        for (const channel of channels) {
          const result = await change(guild, channel, author.id, audit);
          counts[result]++;
          if (result === 'done') await channel.send({ embeds: [notice] }).catch(noop);
        }
        if (unlocking) await locks.deleteMany({ guildId: guild.id, _id: { $nin: channels.map((c) => c.id) } });
        await status.edit(counts.failed ? `${Verb} all channels except ${code(counts.failed)}. (Missing Permissions)` : `${Verb} all channels!`);
      });
      if (!ran) fail('Whoops! Double lockdown prevented.');
      await log(`Server ${Verb}`, ['Channels', code(counts.done), true]);
    }
  });
}
