import { afkMap, announce, clearAfk, command, fail, isAdmin } from '../../kit.ts';
export default command({
  about: "Removes a user's AFK status.",
  usage: '<user>  or  all',
  access: 'staff',
  async run({ message, guild, member, args }) {
    if (args.option('all')) {
      if (!isAdmin(member)) fail('Only admins can clear everyone.');
      const count = await clearAfk(guild.id);
      return announce(message, `Cleared ${count} AFK status${count === 1 ? '' : 'es'}.`);
    }
    const user = await args.user('reset the AFK of');
    if (!(await afkMap(guild.id))[user.id]) fail('This user is not AFK.');
    await clearAfk(guild.id, user.id);
    await announce(message, `Removed the AFK status for <@${user.id}>.`);
  }
});
