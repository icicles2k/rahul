import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Sending NSFW content.',
  reason: 'Sending NSFW content.',
  days: 30
});
