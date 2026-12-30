import { announce, command, eventRole, eventStrikes, fail, logAction, who } from '../../kit.ts';
export default command({
  about: 'Lifts an event ban and clears event strikes.',
  usage: '<user> [reason]',
  access: 'staff',
  async run({ message, guild, member: by, args }) {
    const member = await args.member('unban from events');
    const reason = args.rest() || 'No reason';
    const role = eventRole(member);
    if (!member.roles.cache.has(role)) fail('This target is not event banned.');
    await member.roles.remove(role, `Event unban by ${by.user.username}`);
    await eventStrikes.updateMany({ guildId: guild.id, userId: member.id }, { $set: { cleared: true } });
    await announce(message, `Removed the event ban for <@${member.id}>.`);
    await logAction(guild, 'Event Unban', [['User', who(member.id), true], ['Moderator', who(by.id), true], ['Reason', reason]]);
  }
});
