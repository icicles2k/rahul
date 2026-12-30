import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Sending scam links or messages.',
  reason: 'Sending scam links or messages.',
  days: 30
});
