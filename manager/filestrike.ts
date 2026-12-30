import { announce, assertCanModerate, command, exclusive, fail, isManager, isStaff, logAction, newId, removeFromTeam, sendDm, strikeCard, strikes, who } from '../../kit.ts';
const LIMIT = 3;
export default command({
  about: 'Files a strike against a staff member.',
  aliases: ['strike'],
  usage: '<member> <reason>',
  access: 'admin',
  async run({ message, guild, member: by, args }) {
    const member = await args.member('strike');
    assertCanModerate(by, member, 'strike');
    if (isManager(member.id)) fail('You cannot strike a bot manager.');
    if (!isStaff(member)) fail('This target is not a staff member.');
    const reason = args.reason();
    const filter = { guildId: guild.id, userId: member.id, cleared: false };
    const ran = await exclusive(`strike:${member.id}`, async () => {
      await strikes.insertOne({ _id: newId(), ...filter, issuerId: by.id, reason, createdAt: new Date() });
      const count = await strikes.countDocuments(filter);
      if (count >= LIMIT) {
        removeFromTeam(member.id);
        await strikes.updateMany(filter, { $set: { cleared: true } });
      }
      await sendDm(member.user, strikeCard(guild.name, reason, LIMIT - count));
      await announce(message, `Logged strike ${count}/${LIMIT} for <@${member.id}>.${count >= LIMIT ? ' They have been removed from the staff list.' : ''}`);
      await logAction(guild, 'Staff Strike', [['Staff', who(member.id), true], ['Issued by', who(by.id), true], ['Reason', reason]]);
    });
    if (!ran) fail('Whoops! Double strike prevented.');
  }
});
