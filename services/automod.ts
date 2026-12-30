import type { GuildMember, Message } from 'discord.js';
import { type Automod, type Config, guildConfig, infractions } from '../core/db.ts';
import { fetchMember, isStaff, noop, remove } from '../core/discord.ts';
import { DAY, HOUR, MINUTE, plural } from '../core/time.ts';
import { EMOJI as ICONS, type Row } from '../ui.ts';
import { countWarns, punish } from './moderation.ts';
const LIMITS = { duplicates: 3, burst: 5, burstMs: 5000, mentions: 5, capsLetters: 12, capsRatio: 0.7, invisible: 5, emojis: 7, lines: 6, chars: 2000 };
const ESCALATE = { recentMs: 5 * MINUTE, recentWarns: 2, recentMute: 4 * HOUR, activeWarns: 3, activeMute: 6 * HOUR, severeMute: 6 * HOUR, monthlyMutes: 5, month: 30 * DAY };
export const RULES = {
  scam: { id: '3623211225398948819', about: 'Scam messages and look-alike domains', reason: 'Sending a scam message.', notice: 'you are not allowed to send scam messages. Continuing will result in a mute.' },
  spam: { id: '4601313819007898364', about: 'Message bursts', reason: 'Sending messages too fast.', notice: 'slow down, you are sending messages too fast.' },
  duplicate: { id: '2491147238305859966', about: 'Duplicate messages', reason: 'Sending duplicate messages.', notice: 'you are not allowed to send duplicate messages.' },
  mentions: { id: '4671861156790275477', about: 'Mention spam', reason: 'Mention spam.', notice: 'you are not allowed to mention that many people at once.' },
  invisible: { id: '2517636730588517398', about: 'Zalgo and invisible characters', reason: 'Sending zalgo or invisible characters.', notice: 'you are not allowed to send zalgo or invisible characters.' },
  caps: { id: '3382254378653361382', about: 'Excessive capital letters', reason: 'Excessive capital letters.', notice: 'please do not shout with excessive capital letters.' },
  emoji: { id: '6989723514038002284', about: 'Excessive emojis', reason: 'Excessive emojis.', notice: 'you are not allowed to send excessive emojis.' },
  walltext: { id: '5487072818846419838', about: 'Walls of text', reason: 'Sending "walls" of spam or chaining messages.', notice: 'you are not allowed to send walls of text.' },
  severe: { id: '7205271907539083617', about: 'Severe words', reason: 'Use of racist and or homophobic terms.', notice: 'you are not allowed to send prohibited words.' },
  filtered: { id: '5329942548435580082', about: 'Filtered words', reason: 'Use of prohibited words.', notice: 'you are not allowed to send prohibited words.' },
  links: { id: '5087509712243424917', about: 'Links that are not on the whitelist', reason: 'Sending a link that is not allowed.', notice: 'you are not allowed to send that link.' }
};
export type Kind = keyof typeof RULES;
export const findRule = (id: string) => (Object.keys(RULES) as Kind[]).find((kind) => RULES[kind].id === id);
export function automodFor(config: Config, kind: Kind): Automod | null {
  const saved = config.automods[kind];
  if (saved !== undefined) return saved;
  const off = kind === 'links' ? !config.linkFilter : config.disabled.includes(kind === 'severe' || kind === 'filtered' ? 'words' : kind);
  if (off) return null;
  const strict = kind === 'severe' || kind === 'scam';
  return { action: strict ? 'MUTE' : 'WARN', duration: strict ? ESCALATE.severeMute : DAY, reason: RULES[kind].reason };
}
const SCAM_DOMAINS = [
  /\b(?:dlscord|disc0rd|discorcl|discrod|dicsord|d1scord|dscord|discorb)\.[a-z]{2,}/i,
  /discord[-.]?(?:gifts?|nitro|promo|airdrop|app)\.(?!com\b|gg\b|net\b|media\b)[a-z]{2,}/i,
  /st[e3]amcomm?un(?:l|nn|it[yi])[a-z]*\.[a-z]{2,}/i,
  /steam(?:gift|nitro|powered)[a-z]*\.[a-z]{2,}/i
];
const SCAM_PHRASES = [
  /free\s+(?:discord\s+)?nitro/i,
  /(?:nitro|steam)[^\n]{0,40}(?:gift|giveaway|airdrop)/i,
  /(?:gift|giveaway|airdrop)[^\n]{0,40}(?:nitro|steam)/i,
  /claim\s+(?:your|the|a)\s+(?:gift|reward|prize|nitro|airdrop)/i,
  /you(?:'|\u2019)?ve\s+been\s+(?:gifted|selected|chosen)/i,
  /(?:wallet|seed\s+phrase)[^\n]{0,30}(?:verify|connect|validate)/i
];
const HAS_LINK = /https?:\/\/|\b[a-z0-9-]+\.(?:com|net|org|gg|gift|xyz|ru|click|link|app|co|io)\b/i;
const INVISIBLE = /[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD\u180E]/gu;
const EMOJI = /<a?:\w+:\d+>|\p{Extended_Pictographic}/gu;
const SWAPS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };
const ALWAYS_ALLOWED = ['discord.com', 'discord.gg', 'discordapp.com', 'discordapp.net'];
export const linkedDomains = (text: string): string[] =>
  [...text.matchAll(/(?:https?:\/\/|\bwww\.|\bdiscord\.gg\/)[^\s<>|)]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|gg|gift|xyz|ru|click|link|app|co|io)\b/gi)].map(([raw]) => toDomain(raw)).filter(Boolean);
export function toDomain(input: string): string {
  try {
    return new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}
export const isAllowedDomain = (domain: string, links: string[]) =>
  [...ALWAYS_ALLOWED, ...links].some((ok) => domain === ok || domain.endsWith(`.${ok}`));
export const scamDomain = (text: string) => SCAM_DOMAINS.some((r) => r.test(text));
export const normalizeWord = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036F\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/[013457@$]/g, (c) => SWAPS[c] ?? c)
    .replace(/\s+/g, ' ')
    .trim();
const patterns = new WeakMap<string[], RegExp>();
function hasWord(text: string, words: string[]): boolean {
  if (!words.length) return false;
  let pattern = patterns.get(words);
  if (!pattern) patterns.set(words, (pattern = new RegExp(`(?<![a-z])(?:${words.join('|')})(?:s|es|z|ing|ed|er|ers)?(?![a-z])`)));
  return pattern.test(text);
}
const recent = new Map<string, { text: string; at: number }[]>();
export function prune(): void {
  for (const [key, list] of recent) if (Date.now() - list[list.length - 1].at > MINUTE) recent.delete(key);
}
function track(message: Message<true>): { spam: boolean; duplicate: boolean } {
  const key = `${message.guildId}:${message.author.id}`;
  const now = Date.now();
  const list = (recent.get(key) ?? []).filter((m) => now - m.at <= MINUTE);
  const text = message.content;
  const duplicate = !!text.trim() && list.filter((m) => m.text === text).length >= LIMITS.duplicates;
  list.push({ text, at: now });
  recent.set(key, list);
  const spam = list.filter((m) => now - m.at <= LIMITS.burstMs).length >= LIMITS.burst;
  if (spam) recent.delete(key);
  return { spam, duplicate };
}
export function detect(message: Message<true>, config: Config): Kind | null {
  const { content } = message;
  const on = (kind: Kind) => !!automodFor(config, kind);
  const hit = (kind: Kind): Kind => kind;
  const plain = content.normalize('NFKC');
  const scam = scamDomain(plain) || ((HAS_LINK.test(plain) || message.mentions.everyone) && SCAM_PHRASES.some((r) => r.test(plain)));
  if (on('scam') && scam) return hit('scam');
  const { spam, duplicate } = track(message);
  if (on('spam') && spam) return hit('spam');
  if (on('duplicate') && duplicate) return hit('duplicate');
  if (on('mentions') && message.mentions.users.size + message.mentions.roles.size > LIMITS.mentions) return hit('mentions');
  if (on('invisible') && (/\p{M}{4,}/u.test(content) || (content.match(INVISIBLE) ?? []).length >= LIMITS.invisible)) return hit('invisible');
  const letters = content.replace(/https?:\/\/\S+|<[@#:][^>]+>|:\w+:/g, '').replace(/[^\p{L}]/gu, '');
  if (on('caps') && letters.length >= LIMITS.capsLetters && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length >= LIMITS.capsRatio) return hit('caps');
  if (on('emoji') && (content.match(EMOJI) ?? []).length > LIMITS.emojis) return hit('emoji');
  if (on('walltext') && (content.split('\n').length > LIMITS.lines || content.length > LIMITS.chars)) return hit('walltext');
  if (on('links') && linkedDomains(plain).some((d) => !isAllowedDomain(d, config.links))) return hit('links');
  const text = normalizeWord(content);
  if (on('severe') && hasWord(text, config.severe)) return hit('severe');
  if (on('filtered') && hasWord(text, config.filtered)) return hit('filtered');
  return null;
}
const busy = new Set<string>();
export async function automod(message: Message<true>): Promise<boolean> {
  const member = message.member ?? (await fetchMember(message.guild, message.author.id));
  if (!member || isStaff(member)) return false;
  const config = await guildConfig(message.guildId);
  const kind = detect(message, config);
  if (!kind) return false;
  await enforce(message, member, kind, automodFor(config, kind)!);
  return true;
}
async function enforce(message: Message<true>, member: GuildMember, kind: Kind, rule: Automod): Promise<void> {
  await remove(message);
  if (busy.has(member.id)) return;
  busy.add(member.id);
  try {
    const { action, info } = rule; // info only appears in the DM
    const warning = kind !== 'scam' && (action === 'WARN' || action === 'MUTE') ? ' Continuing will result in a mute.' : '';
    const sent = await message.channel
      .send({ content: `${ICONS.automod} <@${member.id}>, ${RULES[kind].notice}${warning}`, allowedMentions: { parse: [], users: [member.id] } })
      .catch(noop);
    if (sent) setTimeout(() => void remove(sent), 5000);
    const tagged = (text: string) => (text.startsWith('[Automod]') ? text : `[Automod] ${text}`);
    const base = { guild: message.guild, user: member.user, member, moderator: message.client.user, source: 'AUTOMOD' as const };
    const offence = { ...base, content: message.content, reason: tagged(rule.reason), dmRows: info ? [['Additional Information', info] as Row] : [] };
    const expiresInDays = (rule.duration ?? DAY) / DAY;
    if (action === 'MUTE') return await mute(offence, rule.duration ?? ESCALATE.severeMute);
    if (action === 'VERBAL') return void (await punish('VERBAL', { ...offence, expiresInDays }));
    if (action === 'KICK' || action === 'BAN') {
      if (!(action === 'KICK' ? member.kickable : member.bannable)) return void console.warn(`Automod cannot ${action.toLowerCase()} ${member.id} due to hierarchy.`);
      return void (await punish(action, offence));
    }
    await punish('WARN', { ...offence, expiresInDays });
    const escalated = (text: string) => ({ ...base, content: message.content, reason: tagged(text) });
    if ((await countWarns(member.guild.id, member.id, ESCALATE.recentMs)) >= ESCALATE.recentWarns) {
      await mute(escalated(`Exceeding ${plural(ESCALATE.recentWarns, 'warn')} within 5 minutes.`), ESCALATE.recentMute);
    } else if ((await countWarns(member.guild.id, member.id)) >= ESCALATE.activeWarns) {
      await mute(escalated(`Exceeding ${ESCALATE.activeWarns} warnings.`), ESCALATE.activeMute);
    } else if ((await monthlyMutes(member)) >= ESCALATE.monthlyMutes) {
      await ban(base);
    }
  } finally {
    busy.delete(member.id);
  }
}
type Base = Omit<Parameters<typeof punish>[1], 'reason'> & { member: GuildMember };
const monthlyMutes = (member: GuildMember) =>
  infractions.countDocuments({
    guildId: member.guild.id,
    userId: member.id,
    type: 'MUTE',
    source: 'AUTOMOD',
    createdAt: { $gte: new Date(Date.now() - ESCALATE.month) }
  });
async function mute(o: Base & { reason: string }, durationMs: number): Promise<void> {
  if (!o.member.moderatable) return void console.warn(`Failed to auto-mute ${o.member.id} due to hierarchy issues.`);
  const left = ESCALATE.monthlyMutes - (await monthlyMutes(o.member)) - 1;
  const info =
    left > 0
      ? `You have ${plural(left, 'more automute')} left this month before you get banned.`
      : 'This was your last automute this month. Your next violation will get you banned.';
  const extra = [...(o.dmRows ?? []).map(([, value]) => value), info].filter(Boolean).join('\n');
  await punish('MUTE', { ...o, durationMs, dmRows: [['Additional Information', extra]] });
  if (left <= 0) await ban(o);
}
async function ban(o: Base): Promise<void> {
  if (!o.member.bannable) return void console.warn(`Failed to auto-ban ${o.member.id} due to hierarchy.`);
  await punish('BAN', { ...o, content: undefined, reason: `[Automod] Exceeding ${ESCALATE.monthlyMutes} automod mutes within a month.` });
}
