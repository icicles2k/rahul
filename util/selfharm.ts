import { HOTLINES, command, fail, sendDm, sendTemp } from '../../kit.ts';
export default command({
  about: 'Sends a member a suicide prevention message.',
  aliases: ['suicide', 'hotline'],
  usage: '<user>',
  access: 'staff',
  async run({ message, args }) {
    const user = await args.user('send the resources to');
    if (user.bot) fail('You cannot send this to a bot.');
    if (!(await sendDm(user, HOTLINES()))) fail('I cannot message this user.');
    await sendTemp(message, 'Resources sent.');
  }
});
