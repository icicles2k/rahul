import { command, showHistory } from '../../kit.ts';
export default command({
  about: 'Shows a user\'s notes.',
  usage: '<user>',
  access: 'staff',
  run: (context) => showHistory(context, { types: ['NOTE'] })
});
