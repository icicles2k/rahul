import { announce, command, fail, guildConfig, toDomain, updateConfig } from '../../kit.ts';
export default command({
  about: 'Removes a domain from the link whitelist.',
  usage: '<domain>',
  access: 'manager',
  async run({ message, guild, args }) {
    const domain = toDomain(args.word()) || fail('You must provide a domain.');
    if (!(await guildConfig(guild.id)).links.includes(domain)) fail('That domain is not on the whitelist.');
    await updateConfig(guild.id, { $pull: { links: domain } });
    await announce(message, `Removed \`${domain}\` from the link whitelist.`);
  }
});
