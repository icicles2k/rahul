import { ActivityType, type Client } from 'discord.js';
import { infractions, redis, reminders, sweep } from '../core/db.ts';
import { fetchMember, noop, sendDm } from '../core/discord.ts';
import { duration, MINUTE } from '../core/time.ts';
import { dmCard } from '../ui.ts';
import { prune } from './automod.ts';
import { punish } from './moderation.ts';
const STATUSES = [
  'Playing Minecraft', 'Playing Roblox', 'Playing FM26', 'Watching over the server', 'Watching YouTube', 'Watching Netflix',
  'Watching The Middle', 'Listening to commands', 'Listening to Spotify', 'Listening to Playboi Carti', "Listening to ewosi's new music"
];
async function notifyEndedMutes(client: Client<true>): Promise<void> {
  const due = await infractions
    .find({ type: 'MUTE', endNotified: false, endsAt: { $lte: new Date() }, guildId: { $in: [...client.guilds.cache.keys()] } })
    .limit(50)
    .toArray();
  for (const record of due) {
    const guild = client.guilds.cache.get(record.guildId)!;
    const member = await fetchMember(guild, record.userId);
    if (member?.isCommunicationDisabled()) continue;
    const { modifiedCount } = await infractions.updateOne({ _id: record._id, endNotified: false }, { $set: { endNotified: true } });
    if (modifiedCount && member) await sendDm(member.user, dmCard(guild, 'UNMUTE', '[Auto] Mute Cleared', record._id));
  }
}
async function sendReminders(client: Client<true>): Promise<void> {
  const due = await reminders.find({ at: { $lte: new Date() } }).limit(50).toArray();
  for (const reminder of due) {
    if (!(await reminders.deleteOne({ _id: reminder._id })).deletedCount) continue;
    const content = `<@${reminder.userId}> reminder: ${reminder.text}`;
    const channel = await client.channels.fetch(reminder.channelId).catch(noop);
    const sent = channel?.isSendable() && (await channel.send({ content, allowedMentions: { users: [reminder.userId] } }).catch(noop));
    if (!sent) await client.users.send(reminder.userId, { content }).catch(noop);
  }
}
async function announceReboot(client: Client<true>): Promise<void> {
  const marker = await redis.get('reboot');
  if (!marker) return;
  const { channelId, startedAt } = JSON.parse(marker) as { channelId: string; startedAt: number };
  const channel = await client.channels.fetch(channelId).catch(noop);
  if (channel?.isSendable() && (await redis.del('reboot'))) await channel.send(`Rebooted in ${duration(Date.now() - startedAt)}.`);
}
async function endTempBans(client: Client<true>): Promise<void> {
  const due = await infractions.find({ type: 'BAN', endNotified: false, endsAt: { $lte: new Date() } }).limit(20).toArray();
  for (const record of due) {
    const guild = client.guilds.cache.get(record.guildId);
    const user = guild && (await client.users.fetch(record.userId).catch(noop));
    if (!user) continue;
    await punish('UNBAN', { guild, user, moderator: client.user, reason: 'Temporary ban ended.', source: record.source }).catch(async (error) => {
      console.warn(`Could not lift the temporary ban on ${record.userId}:`, error.message);
      await infractions.updateOne({ _id: record._id }, { $set: { endNotified: true } });
    });
  }
}
function every(ms: number, job: () => unknown): void {
  const run = async () => {
    try {
      await job();
    } catch (error) {
      console.error('Scheduled job failed:', error);
    }
    setTimeout(run, ms); // waits for the job first, so runs never overlap
  };
  void run();
}
export function startScheduler(client: Client<true>): void {
  let status = 0;
  every(MINUTE / 2, () => client.user.setActivity({ name: 'Custom Status', type: ActivityType.Custom, state: STATUSES[status++ % STATUSES.length] }));
  every(10_000, () => sendReminders(client));
  every(MINUTE, () => notifyEndedMutes(client));
  every(MINUTE / 4, () => endTempBans(client));
  every(MINUTE, () => {
    prune();
    sweep();
  });
  announceReboot(client).catch((error) => console.error('Reboot notice failed:', error));
}
