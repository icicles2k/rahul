import { command, showHistory } from '../../kit.ts';
export default command({
  about: 'Shows a user\'s automod warnings.',
  usage: '<user>',
  access: 'staff',
  run: (context) => showHistory(context, { types: ['WARN'], automod: true })
});
