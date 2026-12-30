import { announce, command, fail, sendDm, staffDm } from '../../kit.ts';
export default command({
  about: 'Sends a target a private message.',
  usage: '<user> <message>',
  access: 'staff',
  async run({ message, client, guild, args }) {
    const user = await args.user('message');
    if (user.bot) fail('You cannot send a message to a bot.');
    const text = args.rest(1800) || fail('You must provide a message to send.');
    if (!(await sendDm(user, staffDm(client, guild.name, text)))) fail('I cannot message this target.');
    await announce(message, `<@${user.id}>, check your DMs.`);
  }
});
