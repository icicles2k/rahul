import { allowed, command, commandCard, commands, fail, findCommand, helpCard } from '../../kit.ts';
const ORDER = ['Events', 'Util', 'Fun', 'Manager', 'Moderation', 'Alts', 'Shortcuts', 'Minigames', 'Reminders', 'Lockdowns', 'Afk'];
export default command({
  about: 'Shows all available commands.',
  usage: '[command]',
  async run({ message, client, member, args }) {
    const visible = [...commands.values()].filter((c) => allowed(member, c.access));
    if (args.done) {
      const groups = ORDER.map((group): [string, string[]] => [group, visible.filter((c) => c.category === group).map((c) => c.name).sort()]);
      return message.channel.send({ embeds: [helpCard(client, groups)] });
    }
    const target = findCommand(args.word());
    if (!target || !allowed(member, target.access)) return fail('This command does not exist.');
    await message.channel.send({ embeds: [commandCard(client, target)] });
  }
});
