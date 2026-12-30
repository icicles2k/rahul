import { command, showHistory } from '../../kit.ts';
export default command({
  about: 'Shows a user\'s verbals.',
  usage: '<user>',
  access: 'staff',
  run: (context) => showHistory(context, { types: ['VERBAL'] })
});
