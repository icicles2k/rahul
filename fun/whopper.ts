import { reply } from '../../kit.ts';
export default reply('Serves someone a Whopper.', [
  '🍔 {target} has been served a Whopper.',
  '🍔 One Whopper for {target}, extra pickles.',
  '👑 {user} bought {target} a Whopper. Respect.'
]);
