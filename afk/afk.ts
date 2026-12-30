import { command, setAfk } from '../../kit.ts';
export default command({
  about: 'Sets you as AFK.',
  usage: '[reason]',
  examples: ['', 'Eating dinner'],
  cooldown: 5,
  async run({ message, guild, author, args }) {
    const reason = args.rest(100).replace(/\s+/g, ' ') || 'AFK';
    await setAfk(guild.id, author.id, reason);
    await message.reply({ content: `Marked you as AFK, reason: **${reason}**`, allowedMentions: { parse: [], repliedUser: false } });
  }
});
