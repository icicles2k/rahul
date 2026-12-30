import { command } from '../../kit.ts';
export default command({
  about: 'Shows how many members are in the server.',
  aliases: ['members'],
  async run({ message, guild }) {
    await message.reply(`There are currently ${guild.memberCount} members in **${guild.name}**!`);
  }
});
