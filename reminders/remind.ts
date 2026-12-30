import { DAY, card, command, fail, reminders, sendTemp, truncate, unix } from '../../kit.ts';
import { randomBytes } from 'node:crypto';
export default command({
  about: 'Reminds you about something later.',
  aliases: ['remindme', 'reminder'],
  usage: '<time> <text>  or  list  or  cancel <id>',
  examples: ['2h check the match', 'list', 'cancel 1A2B3C'],
  async run({ message, guild, author, args }) {
    const mine = { guildId: guild.id, userId: author.id };
    const ms = args.duration();
    if (ms) {
      if (ms > 365 * DAY) fail('Reminders can be at most a year away.');
      if ((await reminders.countDocuments(mine)) >= 10) fail('You already have 10 reminders.');
      const text = args.rest(300) || 'No message';
      const at = new Date(Date.now() + ms);
      const _id = randomBytes(3).toString('hex').toUpperCase();
      await reminders.insertOne({ _id, ...mine, channelId: message.channelId, text, at });
      return message.reply({ content: `Okay, reminding you <t:${unix(at)}:R>. (\`${_id}\`)`, allowedMentions: { parse: [] } });
    }
    const action = args.word().toLowerCase();
    if (action === 'cancel') {
      const { deletedCount } = await reminders.deleteOne({ ...mine, _id: args.word().toUpperCase() });
      return sendTemp(message, deletedCount ? 'Reminder cancelled.' : 'No reminder of yours has that ID.');
    }
    if (action !== 'list') fail('Give a time such as `10m`, `2h` or `3d`, then your text.');
    const list = await reminders.find(mine).sort({ at: 1 }).toArray();
    const lines = list.map((r) => `\`${r._id}\` <t:${unix(r.at)}:R> ${truncate(r.text, 100)}`);
    await message.channel.send({ embeds: [card({ title: 'Your reminders', text: lines.join('\n') || 'You have none.' })], allowedMentions: { parse: [] } });
  }
});
