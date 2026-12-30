import { AttachmentBuilder, type Automod, type Kind, MAX_TIMEOUT, RULES, announce, automodFor, automodText, command, fail, findRule, guildConfig, isAdmin, label, logAction, send, updateConfig, who } from '../../kit.ts';
const ACTIONS = ['VERBAL', 'WARN', 'MUTE', 'KICK', 'BAN'] as const;
const EXAMPLE = RULES.filtered.id;
function action(word: string): Automod['action'] {
  return ACTIONS.find((a) => a === word.toUpperCase()) ?? fail(`The action must be one of: ${ACTIONS.map(label).join(', ')}.`);
}
function checkLength(rule: Automod): void {
  if (rule.action === 'MUTE' && (rule.duration ?? 0) > MAX_TIMEOUT) fail('A mute can last at most 28 days.');
}
export default command({
  about: 'Manages the server automods.',
  aliases: ['automod'],
  usage: [
    'create [rule_id] [action] (duration) [reason]',
    'set_action [automod_id] [action]',
    'set_duration [automod_id] (duration)',
    'set_reason [automod_id] [reason]',
    'set_additional_info [automod_id] [additional_info]',
    'delete [automod_id]'
  ],
  examples: [
    `create ${EXAMPLE} Warn 1d [Automod] Saying "t*rkey"`,
    `set_action ${EXAMPLE} Ban`,
    `set_duration ${EXAMPLE} 1d`,
    `set_reason ${EXAMPLE} T*rkey Usage`,
    `set_additional_info ${EXAMPLE} Do not say that word here!`,
    `delete ${EXAMPLE}`
  ],
  access: 'staff',
  async run({ message, guild, member, args }) {
    const config = await guildConfig(guild.id);
    const sub = args.word().toLowerCase();
    if (!sub) {
      const rules = (Object.keys(RULES) as Kind[]).map((name) => ({ name, ...RULES[name], automod: automodFor(config, name) }));
      return send(message, { files: [new AttachmentBuilder(Buffer.from(automodText(rules)), { name: 'automods.txt' })] });
    }
    if (!isAdmin(member)) fail('Only admins can change automods.');
    if (!['create', 'set_action', 'set_duration', 'set_reason', 'set_additional_info', 'delete'].includes(sub)) fail('Unknown option. See `help automods`.');
    const id = args.word() || fail('You must provide an ID. Run `automods` to see them.');
    const name = findRule(id) ?? fail('No rule has that ID. Run `automods` to see them.');
    const current = automodFor(config, name);
    let next: Automod | null = null;
    if (sub === 'create') {
      const type = action(args.word());
      next = { action: type, duration: args.duration(), reason: args.reason() };
    } else {
      if (!current) fail('That rule has no automod yet. Use `create` first.');
      if (sub === 'set_action') next = { ...current!, action: action(args.word()) };
      if (sub === 'set_duration') {
        const duration = args.duration();
        if (!duration && !args.done) fail('Give a duration such as `10m`, `6h` or `1d`, or leave it empty for the default.');
        next = { ...current!, duration };
      }
      if (sub === 'set_reason') next = { ...current!, reason: args.reason() };
      if (sub === 'set_additional_info') next = { ...current!, info: args.rest() || fail('You must provide the additional information.') };
    }
    if (next) checkLength(next);
    await updateConfig(guild.id, { $set: { [`automods.${name}`]: next } });
    const done = sub === 'create' ? 'Created' : sub === 'delete' ? 'Deleted' : 'Updated';
    await announce(message, `${done} the **${name}** automod. (\`${id}\`)`);
    await logAction(guild, `Automod ${done}`, [['Rule', `${name} (${id})`], ['Changed by', who(member.id)]]);
  }
});
