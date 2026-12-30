import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Unsolicited advertising in DMs.',
  aliases: ['ad'],
  reason: 'Unsolicited advertising in DMs.',
  days: 30
});
