import { card, command } from '../../kit.ts';
export default command({
  about: 'Returns the avatar of a user.',
  aliases: ['av'],
  usage: '[user]',
  async run({ message, author, args }) {
    const user = args.done ? author : await args.user('look up');
    const small = user.displayAvatarURL();
    await message.channel.send({ embeds: [card({ author: { name: user.username, iconURL: small }, image: user.displayAvatarURL({ size: 4096 }) })] });
  }
});
