import { command, fail, guildConfig, normalizeWord, remove, sendTemp, updateConfig } from '../../kit.ts';
export default command({
  about: 'Removes a word from the filter.',
  aliases: ['removeword'],
  usage: '<word>',
  access: 'manager',
  async run({ message, guild, args }) {
    const word = normalizeWord(args.rest()) || fail('You must provide a word.');
    await remove(message);
    const { severe, filtered } = await guildConfig(guild.id);
    if (!severe.includes(word) && !filtered.includes(word)) fail('That word is not on the filter.');
    await updateConfig(guild.id, { $pull: { severe: word, filtered: word } });
    await sendTemp(message, 'Removed word from the filter.', 5000);
  }
});
