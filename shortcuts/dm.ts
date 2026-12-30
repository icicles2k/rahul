import { punishment } from '../../kit.ts';
export default punishment({
  type: 'WARN',
  about: 'Warns for: Direct messaging members without their permission.',
  reason: 'Direct messaging members without their permission.',
  days: 30
});
