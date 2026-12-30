import { command, showPending } from '../../kit.ts';
export default command({
  about: 'Shows the words waiting for approval.',
  aliases: ['pendingwords'],
  access: 'admin',
  run: ({ message }) => showPending(message, 'word')
});
