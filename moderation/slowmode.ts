import { command, confirm, fail, isTrialMod, plural, send, sendTemp } from '../../kit.ts';
export default command({
  about: 'Sets the slowmode of the current channel.',
  aliases: ['sm'],
  usage: '[seconds]',
  examples: ['30', '+10', '0'],
  access: 'staff',
  flags: ['silent'],
  async run({ message, member, author, args }) {
    const { channel } = message;
    if (!('setRateLimitPerUser' in channel)) return fail('Slowmode cannot be changed in this channel.');
    const current = channel.rateLimitPerUser ?? 0;
    const input = args.word();
    if (!input) return send(message, `The current slowmode is **${plural(current, 'second')}**.`);
    if (!/^[+-]?\d+$/.test(input)) fail('Please provide a valid number of seconds.');
    const seconds = /^[+-]/.test(input) ? current + Number(input) : Number(input);
    if (seconds < 0 || seconds > 21_600) fail('The slowmode must be between 0 and 21600 seconds.');
    const trialNotice = "You are restricted to `45 seconds` as a trial moderator. If you've received permission from a higher up, press Confirm within `30 seconds`.";
    if (seconds > 45 && isTrialMod(member) && !(await confirm(message, trialNotice))) return sendTemp(message, 'Cancelled or timed out.');
    await channel.setRateLimitPerUser(seconds, `Slowmode changed by ${author.username}`);
    if (!args.flag('silent')) await send(message, seconds ? `Slowmode set to \`${seconds}\` ${seconds === 1 ? 'second' : 'seconds'}.` : 'Slowmode has been turned off, good luck!');
  }
});
