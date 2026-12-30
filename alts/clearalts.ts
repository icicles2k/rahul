import { announce, clearAlts, code, command, fail, logAction, plural, who } from '../../kit.ts';
export default command({
  about: 'Unlinks a target from their alts.',
  usage: '<user>',
  access: 'admin',
  async run({ message, guild, author, args }) {
    const user = await args.user('clear the alts of');
    const count = await clearAlts(guild.id, user.id);
    if (!count) fail(`<@${user.id}> has no alt accounts linked.`);
    await announce(message, `Removed ${plural(count, 'alt')}.`);
    await logAction(guild, 'Alts Cleared', [['User', who(user.id), true], ['Moderator', who(author.id), true], ['Alts', code(count)]]);
  }
});
