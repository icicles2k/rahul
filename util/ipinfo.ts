import { card, command, fail } from '../../kit.ts';
import { isIP } from 'node:net';
export default command({
  about: 'Shows the country and network of an IP address.',
  usage: '<ip>',
  access: 'manager',
  cooldown: 10,
  async run({ message, args }) {
    const ip = args.word();
    if (!isIP(ip)) fail('You must provide a valid IP address.');
    await message.delete().catch(() => null);
    const response = await fetch(`https://ipwho.is/${ip}`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
    const data = (await response?.json().catch(() => null)) as null | {
      success: boolean;
      country?: string;
      region?: string;
      type?: string;
      connection?: { isp?: string; asn?: number };
    };
    if (!data?.success) return fail('No information found for that address.');
    const embed = card({
      title: 'IP information',
      rows: [
        ['Version', data.type, true],
        ['Country', data.country, true],
        ['Region', data.region, true],
        ['Provider', data.connection?.isp],
        ['ASN', data.connection?.asn ? `AS${data.connection.asn}` : null]
      ]
    });
    await message.channel.send({ embeds: [embed] });
  }
});
