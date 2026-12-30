import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Sending or implying a topic that is not suitable for younger users and/or is against the rules by messages, emojis images or other means.',
  aliases: ['inap'],
  reason: 'Sending or implying a topic that is not suitable for younger users and/or is against the rules by messages, emojis images or other means.',
  days: 30
});
