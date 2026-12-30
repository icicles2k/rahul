import { command, fail, punishment } from '../../kit.ts';
export default command({
  about: 'Warns a target for breaking a numbered rule.',
  usage: '<user> <rule number>',
  examples: ['792168652563808306 3'],
  access: 'staff',
  flags: punishment({ type: 'WARN', about: '' }).flags,
  async run(context) {
    const { args } = context;
    const target = args.word() || fail('You must provide a target to warn.');
    const number = args.int(1, 100) ?? fail('You must provide a rule number.');
    const warn = punishment({ type: 'WARN', about: '', reason: `Breaking rule ${number}.` });
    args.prepend(target);
    await warn.run(context);
  }
});
