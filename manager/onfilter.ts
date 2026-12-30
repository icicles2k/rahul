import { COLORS, command, fail, guildConfig, listPages, paginate } from '../../kit.ts';
export default command({
  about: 'Shows every word on the filter.',
  aliases: ['filterlist', 'words'],
  access: 'manager',
  async run({ message, guild }) {
    const { severe, filtered } = await guildConfig(guild.id);
    const pages = ([['Severe', severe], ['Filtered', filtered]] as const).flatMap(([label, words]) =>
      listPages(`${label} (${words.length})`, [...words].sort().map((word) => `||${word}||`), 30, COLORS.warning)
    );
    if (!pages.length) fail('The filter list is empty.');
    await paginate(message, pages);
  }
});
