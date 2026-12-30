import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Sending links that are not allowed.',
  reason: 'Sending links that are not allowed.',
  days: 30
});
