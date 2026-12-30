import { automodFor, command, fail, guildConfig, listPages, paginate } from '../../kit.ts';
export default command({
  about: 'Shows every whitelisted link domain.',
  aliases: ['links'],
  access: 'staff',
  async run({ message, guild }) {
    const config = await guildConfig(guild.id);
    const { links } = config;
    if (!links.length) fail('The link whitelist is empty. Add one with `addlink`.');
    const lines = [...links].sort().map((domain) => `\`${domain}\``);
    await paginate(message, listPages(`Whitelisted links (filter ${automodFor(config, 'links') ? 'on' : 'off'})`, lines, 20));
  }
});
