import { card, command, fail, noop, unix } from '../../kit.ts';
export default command({
  about: 'Decodes a Discord ID.',
  aliases: ['snowflake'],
  usage: '<id>',
  async run({ message, client, guild, args }) {
    const id = /\d{17,20}/.exec(args.word())?.[0] ?? fail('You must provide a Discord ID.');
    const value = BigInt(id);
    const created = Number((value >> 22n) + 1420070400000n);
    const channel = guild.channels.cache.get(id);
    const role = guild.roles.cache.get(id);
    const user = channel || role ? null : await client.users.fetch(id).catch(noop);
    const kind = channel ? `Channel <#${id}>` : role ? `Role <@&${id}>` : user ? `User <@${id}>` : id === guild.id ? 'This server' : 'Unknown';
    const embed = card({
      title: 'Snowflake',
      rows: [
        ['ID', id],
        ['Belongs to', kind],
        ['Created', `<t:${unix(created)}:F> (<t:${unix(created)}:R>)`],
        ['Worker', String((value >> 17n) & 31n), true],
        ['Process', String((value >> 12n) & 31n), true],
        ['Increment', String(value & 4095n), true]
      ]
    });
    await message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  }
});
