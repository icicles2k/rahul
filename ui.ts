/**
 * Every layout the bot shows lives in this file.
 * Change a colour, an emoji, a title or the order of fields here and all commands follow.
 */
import { type Client, EmbedBuilder, type Guild } from 'discord.js';
import { env } from './config.ts';
import type { Automod, Infraction, Type } from './core/db.ts';
import { duration, plural, truncate, unix } from './core/time.ts';
export const COLORS = {
  main: 0x5393c8,
  info: 0xa4bf8d,
  success: 0x10b77f,
  warning: 0xfcd44f,
  orange: 0xc58954,
  danger: 0xeb4034,
  black: 0x3b3b41
};
export const EMOJI = { automod: '<:uhoh:1579172266376302653>', on: '🟢', off: '🔴' };
export const TYPE_COLOR: Record<Type, number> = {
  UNBAN: COLORS.success,
  UNMUTE: COLORS.success,
  NOTE: COLORS.success,
  VERBAL: COLORS.warning,
  WARN: COLORS.warning,
  MUTE: COLORS.warning,
  KICK: COLORS.orange,
  FILESTRIKE: COLORS.orange,
  BAN: COLORS.danger
};
export type Row = [name: string, value: string | null | undefined | false, inline?: boolean];
export interface Card {
  color?: number;
  title?: string;
  text?: string;
  rows?: Row[];
  author?: Client | { name: string; iconURL?: string };
  image?: string;
  thumbnail?: string;
  footer?: string;
}
export function card({ color = COLORS.main, title, text, rows = [], author, image, thumbnail, footer }: Card): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(color);
  if (title) embed.setTitle(title);
  if (text) embed.setDescription(truncate(text, 4096));
  if (image) embed.setImage(image);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (footer) embed.setFooter({ text: footer });
  if (author) embed.setAuthor('user' in author ? { name: author.user!.username, iconURL: author.user!.displayAvatarURL() } : author);
  for (const [name, value, inline = false] of rows) if (value) embed.addFields({ name, value: truncate(value, 1024), inline });
  return embed;
}
export const who = (id: string) => `<@${id}> (${id})`;
export const where = (id: string) => `<#${id}> (${id})`;
export const code = (value: unknown) => `**\`${value}\`**`;
export const label = (type: Type | Automod['action']) => type[0] + type.slice(1).toLowerCase();
export function listPages(title: string, lines: string[], size = 10, color = COLORS.info): EmbedBuilder[] {
  return Array.from({ length: Math.ceil(lines.length / size) }, (_, i) =>
    card({ color, title, text: lines.slice(i * size, i * size + size).join('\n') })
  );
}
export function caseCard(i: Infraction, style: 'R' | 'F' = 'R'): EmbedBuilder {
  return card({
    color: TYPE_COLOR[i.type],
    rows: [
      ['Action', label(i.type) + (i.source === 'AUTOMOD' ? ' [Automod]' : '')],
      ['Moderator', who(i.moderatorId), true],
      ['Target', who(i.userId), true],
      ['Reason', i.reason],
      ['Message', i.content],
      ['Duration', i.duration != null && duration(i.duration)],
      ['Expires', i.expiresAt && `<t:${unix(i.expiresAt)}:${style}>`],
      ['ID', code(i._id), true],
      ['Date', `<t:${unix(i.createdAt)}:${style}>`, true],
      ['Log', i.log && `[Jump to mod-log](${i.log})`]
    ]
  });
}
export function actionLine(verb: string, userId: string, id: string, ms: number | undefined, alts: string[], url?: string): string {
  let line = `${verb} <@${userId}>.${ms ? ` (${duration(ms)})` : ''} (${url ? `[${code(id)}](<${url}>)` : code(id)})`;
  if (alts.length) {
    const shown = alts.slice(0, 3).map((alt) => `<@${alt}>`).join(', ');
    line += `\n-# This target has the following alts registered: ${shown}${alts.length > 3 ? ` and +${alts.length - 3}` : ''}`;
  }
  return line;
}
export function historyPages(
  user: { id: string; username: string; displayAvatarURL(): string },
  list: Infraction[],
  filter: string,
  moderators: Map<string, string>
): EmbedBuilder[] {
  return Array.from({ length: Math.ceil(list.length / 10) }, (_, page) =>
    card({
      author: { name: user.username, iconURL: user.displayAvatarURL() },
      text: `Showing all ${filter}infractions for <@${user.id}>.`,
      rows: list.slice(page * 10, page * 10 + 10).map((i) => [
        `ID: ${code(i._id)} | Moderator: ${moderators.get(i.moderatorId) ?? 'Hidden'}`,
        `**${label(i.type)}** - ${truncate(i.reason, 450)} - <t:${unix(i.createdAt)}:R>${i.expiresAt && i.expiresAt.getTime() <= Date.now() ? ' *(expired)*' : ''}${i.log ? ` [log](${i.log})` : ''}`
      ])
    })
  );
}
const DM = {
  WARN: { title: "You've been warned in {server}.", color: COLORS.warning, text: 'You received a warning, further infractions may result in an escalated punishment.' },
  MUTE: { title: "You've been muted in {server}.", color: COLORS.warning },
  UNMUTE: { title: "You've been unmuted in {server}.", color: COLORS.success, text: 'Your mute has elapsed, you may now resume chatting. Please follow the rules!' },
  KICK: { title: "You've been kicked from {server}.", color: COLORS.orange, text: 'You may rejoin the server, but further infractions may result in escalated punishments.' },
  BAN: { title: "You've been banned from {server}.", color: COLORS.danger },
  DURATION: { title: 'Your duration was updated in {server}.', color: COLORS.success },
  REASON: { title: 'Your reason was updated in {server}.', color: COLORS.success }
} satisfies Record<string, Card>;
export function dmCard(guild: Guild, key: keyof typeof DM, reason: string, id: string, extra: Row[] = []): EmbedBuilder {
  const base: Card = DM[key];
  return card({ ...base, title: base.title!.replace('{server}', guild.name), author: guild.client, rows: [['Reason', reason], ...extra, ['ID', code(id)]] });
}
export const strikeCard = (server: string, reason: string, left: number) =>
  card({
    color: left > 0 ? COLORS.warning : COLORS.danger,
    title: `You've received a strike from an Admin in ${server}.`,
    text: left > 0 ? `You have ${plural(left, 'more strike')} left before you get demoted.` : 'This was your final strike. You will now be demoted.',
    rows: [['Reason', reason]]
  });
export const eventCard = (server: string, title: string, reason: string, color = COLORS.warning) =>
  card({ color, title: `${title} in ${server}.`, rows: [['Reason', reason]] });
export const staffDm = (client: Client, server: string, text: string) =>
  card({ author: client, title: `You received a message from the ${server} moderators.`, text });
export const nicknameDm = (server: string, iconURL: string) =>
  card({
    color: COLORS.black,
    author: { name: 'Nickname Moderated', iconURL },
    text: `Your nickname has been moderated in ${server}. If you would like to change it, you can do so through **Edit Per-server Profile**.`,
    rows: [['Possible Reasons', '- Your name was not typeable on a standard English QWERTY keyboard.\n- Your name contained words that are not suitable for the server.\n- Your name was not mentionable.']]
  });
export const HOTLINES = () =>
  card({
    color: COLORS.warning,
    author: { name: 'Suicide and Self-Harm Preventions' },
    title: 'We want you to know you are never alone.',
    text: '__**Suicide/Self-Harm Immediate 24/7 Hotlines:**__\n[USA Suicide Hotline](https://988lifeline.org/)\nPhone Number: 988\n\n[International Suicide Hotlines](https://findahelpline.com)\nThese hotlines are made available to those that do not reside in the United States currently. Look up the number on the list that correlates to your residency and call it. It will connect you to your country\'s suicide hotline.'
  });
export const removalCard = (client: Client, title: string, rest: Card) => card({ color: COLORS.success, author: client, title, ...rest });
export const lockNotice = (client: Client, server: boolean, unlocking: boolean, reason: string) => {
  const place = server ? 'The server' : 'This channel';
  return card({
    author: client,
    title: `${server ? 'Server' : 'Channel'} ${unlocking ? 'Unlocked' : 'Locked'}`,
    text: unlocking ? `${place} was unlocked by a staff member.` : `${place} was locked by a staff member, **you are not muted!** More information will be sent shortly.`,
    rows: [['Reason', reason || 'No reason']]
  });
};
export function automodText(rules: { name: string; id: string; about: string; automod: Automod | null }[]): string {
  return rules
    .map(({ name, id, about, automod }) => {
      const lines = [`${name} (${about})`, `ID: ${id}`, `Status: ${automod ? 'On' : 'Off'}`];
      if (automod) {
        lines.push(`Action: ${label(automod.action)}`);
        if (automod.duration) lines.push(`Duration: ${duration(automod.duration)}`);
        lines.push(`Reason: ${automod.reason}`);
        if (automod.info) lines.push(`Additional Info: ${automod.info}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}
export interface HelpEntry { name: string; about: string; usage?: string | string[]; examples?: string[]; aliases?: string[]; flags?: string[]; cooldown?: number }
export const helpCard = (client: Client, groups: [string, string[]][]) =>
  card({
    color: COLORS.info,
    author: client,
    rows: groups.filter(([, names]) => names.length).map(([group, names]) => [`${group} (${names.length})`, names.map((n) => `**\`${n}\`**`).join(', ')]),
    footer: `Run "${env.prefix}help <command>" for information on a specific command.`
  });
export const commandCard = (client: Client, c: HelpEntry) => {
  const line = (rest = '') => `${env.prefix}${c.name} ${rest}`.trim();
  return card({
    author: client,
    title: env.prefix + c.name,
    text: c.about,
    rows: [
      ['Example', c.examples?.map(line).join('\n')],
      ['Usage', [c.usage ?? ''].flat().map(line).join('\n')],
      ['Flags', c.flags?.map((f) => `--${f}`).join(', ')],
      ['Aliases', c.aliases?.join(', ')],
      ['Cooldown', c.cooldown ? `${c.cooldown} seconds` : null]
    ]
  });
};
