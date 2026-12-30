import { announce, command, fail, fetchMember, findAlts, linkAlts, logAction, noop, truncate, who } from '../../kit.ts';
export default command({
  about: 'Lists or links the alts of a target.',
  aliases: ['alts'],
  usage: '<user> [alt]',
  access: 'staff',
  async run({ message, guild, author, args }) {
    const user = await args.user('look up the alts of');
    if (!args.done) {
      const other = await args.user('link');
      if (other.id === user.id) fail('You cannot link an account to itself.');
      if (!(await linkAlts(guild.id, user.id, other.id))) fail('Those accounts are already linked.');
      await announce(message, `Linked <@${other.id}> to <@${user.id}> as an alt.`);
      return logAction(guild, 'Account Linked', [['User', who(user.id)], ['Alt', who(other.id)], ['Moderator', who(author.id)]]);
    }
    const alts = await findAlts(guild.id, user.id);
    if (!alts.length) fail(`<@${user.id}> has no alt accounts linked.`);
    const lines = await Promise.all(
      alts.map(async (id) => {
        const status = (await fetchMember(guild, id)) ? 'in server' : (await guild.bans.fetch({ user: id, force: true }).catch(noop)) ? 'banned' : 'not in server';
        return `<@${id}> (\`${id}\`): ${status}`;
      })
    );
    await message.channel.send({ content: truncate(`Alts of <@${user.id}>:\n-# ${lines.join(', ')}`, 2000), allowedMentions: { parse: [] } });
  }
});
