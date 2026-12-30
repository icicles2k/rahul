import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Chaining lyrics, words or phrases.',
  reason: 'Chaining lyrics, words or phrases.',
  days: 30
});
