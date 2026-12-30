import { type Rank, addToTeam, announce, command, fail, logAction, team, who } from '../../kit.ts';
export default command({
  about: 'Adds a user to the staff list.',
  usage: '<user> [admin|trial]',
  examples: ['1537241823267791008', '1537241823267791008 trial'],
  access: 'manager',
  async run({ message, guild, author, args }) {
    const option = args.option('admin', 'trial');
    const user = await args.user('add as staff');
    const rank: Rank = option === 'admin' ? 'admins' : option === 'trial' ? 'trialMods' : 'staff';
    if (user.bot) fail('You cannot add a bot.');
    if (Object.values(team).flat().includes(user.id)) fail('Already on the staff list. Use `removestaff` first to change their rank.');
    addToTeam(rank, user.id);
    const name = option === 'admin' ? 'an admin' : option === 'trial' ? 'a trial mod' : 'staff';
    await announce(message, `Added <@${user.id}> as ${name}.`);
    await logAction(guild, 'Staff Added', [['User', who(user.id), true], ['Added by', who(author.id), true], ['Rank', rank]]);
  }
});
