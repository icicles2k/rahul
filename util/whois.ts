import { type Row, card, command, findAlts, truncate, unix } from '../../kit.ts';
export default command({
  about: 'Returns detailed information on a user.',
  aliases: ['ui'],
  usage: '[user]',
  async run({ message, guild, member: self, args }) {
    const member = args.done ? self : await args.member('look up');
    const { user } = member;
    const roles = member.roles.cache.filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position).map(String).join(', ');
    const alts = await findAlts(guild.id, member.id);
    const gap: Row = ['\u200B', '\u200B', true];
    const embed = card({
      color: member.roles.highest.color,
      author: { name: user.username, iconURL: user.displayAvatarURL() },
      thumbnail: user.displayAvatarURL(),
      text: `<@${member.id}>`,
      rows: [
        ['Username', user.username, true],
        ['ID', member.id, true],
        gap,
        ['Creation Date', `<t:${unix(user.createdTimestamp)}:F>`, true],
        ['Server Join Date', member.joinedTimestamp ? `<t:${unix(member.joinedTimestamp)}:F>` : 'Unknown', true],
        gap,
        ['Roles', truncate(roles, 1024) || 'No roles found.'],
        ['Alts', alts.map((id) => `<@${id}>`).join(', ')]
      ]
    });
    await message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  }
});
