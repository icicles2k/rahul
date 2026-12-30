import { command, fail, suggest, toDomain } from '../../kit.ts';
export default command({
  about: 'Adds a domain to the link whitelist.',
  usage: '<domain>',
  examples: ['youtube.com'],
  access: 'staff',
  async run({ message, args }) {
    const domain = toDomain(args.word());
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) fail('Provide a domain such as `youtube.com`.');
    await suggest(message, 'link', domain);
  }
});
