import { COLORS, MAX_TIMEOUT, type Step, announce, card, command, duration, fail, guildConfig, isAdmin, logAction, sendCard, updateConfig, who } from '../../kit.ts';
const describe = (s: Step) => `**${s.warns}** active warnings: ${s.action === 'MUTE' ? `mute for ${duration(s.duration ?? 0)}` : s.action.toLowerCase()}`;
export default command({
  about: 'Shows or edits what happens at a number of active warnings.',
  aliases: ['escalation', 'ladder'],
  usage: '[add|remove] [warnings] [mute|kick|ban] [duration]',
  examples: ['', 'add 3 mute 1h', 'add 5 kick', 'remove 3'],
  access: 'staff',
  async run({ message, guild, member, args }) {
    const action = args.word().toLowerCase() || 'list';
    const { escalations } = await guildConfig(guild.id);
    if (action === 'list') {
      const text = [...escalations].sort((a, b) => a.warns - b.warns).map(describe).join('\n');
      return sendCard(message, card({ color: COLORS.warning, title: 'Warning Ladder', text: text || 'The ladder is empty, so nothing happens automatically.' }));
    }
    if (!isAdmin(member)) fail('Only admins can change the ladder.');
    if (!['add', 'remove', 'rm'].includes(action)) fail('Use `add`, `remove`, or nothing to show the ladder.');
    const warns = args.int(1, 20) ?? fail('Give a number of warnings from 1 to 20.');
    const others = escalations.filter((s) => s.warns !== warns);
    let text: string;
    if (action === 'add') {
      const type = args.word().toUpperCase();
      if (type !== 'MUTE' && type !== 'KICK' && type !== 'BAN') return fail('The punishment must be `mute`, `kick` or `ban`.');
      let ms: number | null = null;
      if (type === 'MUTE') {
        ms = args.duration() ?? fail('A mute needs a duration.');
        if (ms > MAX_TIMEOUT) fail('A mute can last at most 28 days.');
      }
      const step: Step = { warns, action: type, duration: ms };
      await updateConfig(guild.id, { $set: { escalations: [...others, step] } });
      text = `Saved: ${describe(step)}.`;
    } else {
      if (others.length === escalations.length) fail(`There is no step for ${warns} warnings.`);
      await updateConfig(guild.id, { $set: { escalations: others } });
      text = `Removed the step for **${warns}** warnings.`;
    }
    await announce(message, text);
    await logAction(guild, 'Warning Ladder Changed', [['Change', text], ['Changed by', who(member.id)]]);
  }
});
