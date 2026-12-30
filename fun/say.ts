import { announce, command, fail } from '../../kit.ts';
export default command({
  about: 'Makes the bot say something.',
  usage: '<text>',
  access: 'staff',
  async run({ message, author, args }) {
    const text = args.rest(1900) || fail('What should I say?');
    console.log(`say used by ${author.username} (${author.id}): ${text}`);
    await announce(message, text);
  }
});
