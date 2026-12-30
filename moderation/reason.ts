import { code, command, dmCard, fail, infractions, noop, remove, sendDm } from '../../kit.ts';
export default command({
  about: 'Changes the reason of an infraction.',
  usage: '<id> <reason>',
  access: 'staff',
  flags: ['silent'],
  async run({ message, client, guild, args }) {
    const id = args.word() || fail('You must provide an infraction ID.');
    const record = (await infractions.findOne({ _id: id, guildId: guild.id })) ?? fail('There was no infraction found with this ID.');
    const reason = args.reason();
    await infractions.updateOne({ _id: record._id }, { $set: { reason } });
    if (!args.flag('silent')) await message.channel.send(`Reason changed. (${code(record._id)})`);
    else await remove(message);
    const user = record.type === 'NOTE' || args.flag('silent') ? null : await client.users.fetch(record.userId).catch(noop);
    if (user) await sendDm(user, dmCard(guild, 'REASON', reason, record._id));
  }
});
