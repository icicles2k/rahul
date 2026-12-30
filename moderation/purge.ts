import { DAY, MINUTE, PermissionFlagsBits, code, command, fail, logAction, plural, remove, sendTemp, where, who } from '../../kit.ts';
export default command({
  about: 'Deletes messages in a channel.',
  aliases: ['clear', 'prune'],
  usage: '<amount> [channel] [user]',
  examples: ['20', '50 #general', '15 1537241823267791008'],
  access: 'staff',
  flags: ['silent'],
  async run({ message, guild, member, args }) {
    const amount = args.int(1, 100) ?? fail('You can delete between 1 and 100 messages.');
    const channel = args.channel() ?? message.channel;
    const userId = args.done ? null : (await args.user('purge')).id;
    if (!('bulkDelete' in channel)) return fail('I cannot delete messages in that channel.');
    if (!channel.permissionsFor(member)?.has(PermissionFlagsBits.ViewChannel)) fail('You cannot view that channel.');
    const me = guild.members.me ?? (await guild.members.fetchMe());
    if (!channel.permissionsFor(me)?.has(['ViewChannel', 'ReadMessageHistory', 'ManageMessages'])) fail('I do not have permission to delete messages.');
    const cutoff = Date.now() - 14 * DAY + MINUTE; // Discord cannot bulk delete older messages
    const found = (await channel.messages.fetch({ limit: 100 }))
      .filter((m) => m.id !== message.id && !m.pinned && m.createdTimestamp > cutoff && (!userId || m.author.id === userId))
      .first(amount);
    if (!found.length) fail('There are no messages for me to delete.');
    await remove(message);
    const { size } = await channel.bulkDelete(found, true);
    if (!args.flag('silent')) await sendTemp(message, `Deleted ${plural(size, 'message')} in <#${channel.id}>.`);
    await logAction(guild, 'Messages Purged', [['Moderator', who(member.id), true], ['Channel', where(channel.id), true], ['Messages', code(size)]]);
  }
});
