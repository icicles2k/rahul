import { COLORS, card, command, fail, guildConfig, isAllowedDomain, noop, scamDomain, toDomain } from '../../kit.ts';
import { lookup } from 'node:dns';
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) {
  blocked.addSubnet(net, bits);
}
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const isPublic = (ip: string) => (isIP(ip) === 4 ? !blocked.check(ip) : globalV6.check(ip, 'ipv6'));
const safeLookup: LookupFunction = (host, options, done) => {
  lookup(host, { ...options, all: true }, (error, list) => {
    if (error) return done(error, '', 4);
    if (list.some((a) => !isPublic(a.address))) return done(new Error('private address'), '', 4);
    if (options.all) return (done as (e: null, l: typeof list) => void)(null, list);
    done(null, list[0].address, list[0].family);
  });
};
function head(url: URL): Promise<{ status: number; location?: string }> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(url.protocol) || url.port || (isIP(host) && !isPublic(host))) return Promise.reject(new Error('blocked'));
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? https : http;
    send(url, { method: 'HEAD', lookup: safeLookup, signal: AbortSignal.timeout(5000) }, (response) => {
      response.resume();
      resolve({ status: response.statusCode ?? 0, location: response.headers.location });
    })
      .on('error', reject)
      .end();
  });
}
export default command({
  about: 'Checks where a link or invite really goes.',
  usage: '<link>',
  access: 'staff',
  cooldown: 5,
  async run({ message, client, guild, args }) {
    const input = args.word().replace(/^<|>$/g, '') || fail('You must provide a link.');
    await message.delete().catch(noop);
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    } catch {
      return fail('That is not a valid link.');
    }
    const hops = [url.href];
    let status: number | string = 'Unreachable';
    for (let i = 0; i < 5; i++) {
      const result = await head(url).catch(() => null);
      if (!result) break;
      status = result.status;
      if (!result.location || result.status < 300 || result.status >= 400) break;
      try {
        url = new URL(result.location, url);
      } catch {
        break;
      }
      hops.push(url.href);
    }
    const invite = /(?:discord\.gg|discord(?:app)?\.com\/invite)\/([\w-]+)/i.exec(url.href)?.[1];
    const server = invite ? await client.fetchInvite(invite).catch(noop) : null;
    const domain = toDomain(url.href);
    const scam = hops.some((hop) => scamDomain(hop));
    const listed = isAllowedDomain(domain, (await guildConfig(guild.id)).links);
    const embed = card({
      color: scam ? COLORS.danger : listed ? COLORS.success : COLORS.warning,
      title: scam ? 'Likely scam link' : 'Link information',
      rows: [
        ['Domain', `\`${domain}\``, true],
        ['Status', String(status), true],
        ['Whitelisted', listed ? 'Yes' : 'No', true],
        ['Path', hops.map((hop, i) => `${i + 1}. \`${hop.slice(0, 180)}\``).join('\n')],
        ['Invite', server?.guild && `${server.guild.name} (${server.memberCount ?? '?'} members)`]
      ]
    });
    await message.channel.send({ embeds: [embed] });
  }
});
