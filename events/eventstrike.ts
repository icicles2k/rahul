import { EVENT_STRIKE_LIMIT, announce, assertCanModerate, command, eventCard, eventRole, eventStrikes, exclusive, fail, logAction, newId, sendDm, who } from '../../kit.ts';
export default command({
  about: 'Gives an event strike. Three strikes is an event ban.',
  usage: '<user> <reason>',
  access: 'staff',
  async run({ message, guild, member: by, args }) {
    const member = await args.member('strike');
    assertCanModerate(by, member, 'strike');
    const reason = args.reason();
    const filter = { guildId: guild.id, userId: member.id, cleared: false };
    const ran = await exclusive(`eventstrike:${member.id}`, async () => {
      await eventStrikes.insertOne({ _id: newId(), ...filter, issuerId: by.id, reason, createdAt: new Date() });
      const count = await eventStrikes.countDocuments(filter);
      const banned = count >= EVENT_STRIKE_LIMIT;
      if (banned) await member.roles.add(eventRole(member), `Reached ${EVENT_STRIKE_LIMIT} event strikes`);
      await sendDm(member.user, eventCard(guild.name, `Event strike ${count}/${EVENT_STRIKE_LIMIT}${banned ? ' (event banned)' : ''}`, reason));
      await announce(message, `Event strike ${count}/${EVENT_STRIKE_LIMIT} for <@${member.id}>.${banned ? ' They are now event banned.' : ''}`);
      await logAction(guild, 'Event Strike', [['User', who(member.id), true], ['Moderator', who(by.id), true], ['Reason', reason]]);
    });
    if (!ran) fail('Whoops! Double strike prevented.');
  }
});
