import { code, command, confirm, fail, infractions, isAdmin, noop, plural, removalCard, remove, respond, sendDm, sendTemp } from '../../kit.ts';
export default command({
  about: 'Removes an infraction record.',
  aliases: ['rminfraction', 'removeinfraction', 'removepunish'],
  usage: '<id>  or  <user> all',
  flags: ['silent'],
  access: 'staff',
  async run({ message, client, guild, member, args }) {
    const senior = isAdmin(member);
    const quiet = args.flag('silent');
    if (args.option('all')) {
      if (!senior) fail('You cannot remove all infractions.');
      const user = await args.user('remove infractions from');
      const filter = { guildId: guild.id, userId: user.id };
      const total = await infractions.countDocuments(filter);
      if (!total) fail('This user has no strikes.');
      if (!(await confirm(message, `This will permanently delete ${code(total)} infraction(s). Are you sure you want to continue?`))) return sendTemp(message, 'Cancelled.');
      const { deletedCount } = await infractions.deleteMany(filter);
      await respond(message, args, `Removed ${code(deletedCount)} infraction${deletedCount === 1 ? '' : 's'}.`);
      const text = `${plural(deletedCount, 'infraction')} removed from your data. If you have any queries about other punishments, please DM an Admin.`;
      if (!quiet) await sendDm(user, removalCard(client, `Your infractions were removed in ${guild.name}.`, { text }));
      return;
    }
    const id = args.word() || fail('You must provide an infraction ID.');
    const record = (await infractions.findOne({ _id: id, guildId: guild.id })) ?? fail('There was no infraction found with this ID.');
    if (!senior && !(await confirm(message, 'This will permanently delete this infraction. If a higher up has given you permission, press Confirm within **`30 seconds`**.'))) {
      return sendTemp(message, 'Cancelled or timed out.');
    }
    await infractions.deleteOne({ _id: record._id });
    if (!args.flag('silent')) await message.channel.send('Infraction removed.');
    else await remove(message);
    const user = quiet || record.type === 'NOTE' ? null : await client.users.fetch(record.userId).catch(noop);
    if (user) await sendDm(user, removalCard(client, `One of your infractions was removed in ${guild.name}.`, { rows: [['ID', code(record._id)]] }));
  }
});
