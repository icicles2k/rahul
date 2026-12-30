import { command, fail, pick } from '../../kit.ts';
export default command({
  about: 'uwu-fies some text.',
  usage: '<text>',
  access: 'staff',
  cooldown: 10,
  async run({ message, args }) {
    const text = args.rest(900) || fail('Give me something to uwu-fy.');
    const out = text
      .replace(/[rl]/g, 'w')
      .replace(/[RL]/g, 'W')
      .replace(/n([aeiou])/g, 'ny$1')
      .replace(/N([aeiouAEIOU])/g, 'Ny$1');
    await message.channel.send({ content: `${out} ${pick(['uwu', 'owo', '>w<', '^w^'])}`, allowedMentions: { parse: [] } });
  }
});
