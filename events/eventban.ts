import { COLORS, announce, assertCanModerate, command, eventCard, eventRole, fail, logAction, sendDm, who } from '../../kit.ts';
export default command({
  about: 'Bans a member from events.',
  usage: '<user> <reason>',
  access: 'staff',
  async run({ message, guild, member: by, args }) {
    const member = await args.member('event ban');
    assertCanModerate(by, member, 'event ban');
    const reason = args.reason();
    const role = eventRole(member);
    if (member.roles.cache.has(role)) fail('This target is already event banned.');
    await member.roles.add(role, `Event ban by ${by.user.username}: ${reason}`.slice(0, 500));
    await sendDm(member.user, eventCard(guild.name, "You've been banned from events", reason, COLORS.danger));
    await announce(message, `Event banned <@${member.id}>.`);
    await logAction(guild, 'Event Ban', [['User', who(member.id), true], ['Moderator', who(by.id), true], ['Reason', reason]]);
  }
});
