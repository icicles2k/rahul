import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Repeatedly reply-pinging members.',
  reason: 'Repeatedly reply-pinging members.',
  days: 30
});
