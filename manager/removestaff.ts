import { announce, command, fail, logAction, removeFromTeam, who } from '../../kit.ts';
export default command({
  about: 'Removes a user from the staff list.',
  usage: '<user>',
  examples: ['1537241823267791008'],
  access: 'manager',
  async run({ message, guild, author, args }) {
    const user = await args.user('remove from staff');
    if (!removeFromTeam(user.id)) fail('That user is not on the staff list.');
    await announce(message, `Removed <@${user.id}> from the staff list.`);
    await logAction(guild, 'Staff Removed', [['User', who(user.id), true], ['Removed by', who(author.id), true]]);
  }
});
