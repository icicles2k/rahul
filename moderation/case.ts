import { caseCard, command, fail, infractions, sendCard } from '../../kit.ts';
export default command({
  about: 'Shows the details of an infraction.',
  aliases: ['infractioninfo', 'punishinfo', 'caseinfo'],
  usage: '<id>',
  access: 'staff',
  async run({ message, guild, args }) {
    const id = args.word() || fail('You must provide an infraction ID.');
    const record = (await infractions.findOne({ _id: id, guildId: guild.id })) ?? fail('There was no infraction found with this ID.');
    await sendCard(message, caseCard(record, 'F'));
  }
});
