import { announce, clearAlts, command, confirm, eventStrikes, fail, findAlts, infractions, isManager, plural, sendTemp, strikes } from '../../kit.ts';
export default command({
  about: "Deletes a user's whole record.",
  usage: '<user>',
  access: 'admin',
  async run({ message, guild, author, args }) {
    const user = await args.user('wipe the record of');
    if (user.id === author.id && !isManager(user.id)) fail('You cannot wipe your own record.');
    const filter = { guildId: guild.id, userId: user.id };
    const [records, staff, events, alts] = await Promise.all([
      infractions.countDocuments(filter),
      strikes.countDocuments(filter),
      eventStrikes.countDocuments(filter),
      findAlts(guild.id, user.id)
    ]);
    if (!records && !staff && !events && !alts.length) fail('This user has no record to wipe.');
    const summary = `${plural(records, 'infraction')}, ${plural(staff, 'staff strike')}, ${plural(events, 'event strike')} and ${plural(alts.length, 'alt link')}`;
    if (!(await confirm(message, `This permanently deletes **${summary}** for <@${user.id}>. Are you sure you want to continue?`))) return sendTemp(message, 'Cancelled.');
    await Promise.all([infractions.deleteMany(filter), strikes.deleteMany(filter), eventStrikes.deleteMany(filter), clearAlts(guild.id, user.id)]);
    await announce(message, `Wiped the record of <@${user.id}>.`);
  }
});
