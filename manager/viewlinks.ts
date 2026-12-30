import { command, showPending } from '../../kit.ts';
export default command({
  about: 'Shows the links waiting for approval.',
  aliases: ['pendinglinks'],
  access: 'admin',
  run: ({ message }) => showPending(message, 'link')
});
