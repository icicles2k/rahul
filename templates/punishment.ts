// One engine for every warn / mute / kick / ban command and shortcut.
// --silent: no DM and no chat reply (still mod-logged).  --perm: the infraction never expires.
// --temp: a one-day ban.  --alts: also applies to every linked alt.
import { command, type Context } from '../core/command.ts';
import { exclusive, type Type } from '../core/db.ts';
import { assertCanModerate, confirm, Fail, fail, fetchMember, noop, send, sendTemp } from '../core/discord.ts';
import type { User } from 'discord.js';
import { DAY, MAX_TIMEOUT, parseDuration } from '../core/time.ts';
import { act, escalate, findAlts } from '../services/moderation.ts';
interface Options {
  type: Extract<Type, 'NOTE' | 'VERBAL' | 'WARN' | 'MUTE' | 'UNMUTE' | 'KICK' | 'BAN' | 'UNBAN'>;
  about: string;
  aliases?: string[];
  examples?: string[];
  /** Preset reason (makes it a shortcut). Text typed after the user replaces it. */
  reason?: string;
  /** Preset mute length, such as "2h". */
  time?: string;
  /** Days until the infraction stops counting. */
  days?: number;
}
const VERBS = { NOTE: 'Created a note for', VERBAL: 'Logged verbal for', WARN: 'Warned', MUTE: 'Muted', UNMUTE: 'Unmuted', KICK: 'Kicked', BAN: 'Banned', UNBAN: 'Unbanned' };
const CAPABILITY = { MUTE: 'moderatable', KICK: 'kickable', BAN: 'bannable' } as const;
export function punishment(o: Options) {
  const { type } = o;
  const word = type.toLowerCase();
  async function run({ message, client, guild, member: by, args }: Context) {
    const target = await args.user(word);
    let durationMs: number | undefined = args.flag('temp') ? DAY : undefined;
    if (type === 'MUTE') {
      durationMs = (o.time ? parseDuration(o.time) : args.duration()) ?? fail('You must provide a valid duration (eg. `10s`, `30m`, `6h`, `2d`).');
      if (durationMs > MAX_TIMEOUT) fail('You cannot set a duration longer than 28 days.');
    }
    const reason = o.reason ? args.rest() || o.reason : args.reason();
    let confirmed = false;

    const apply = async (user: User) => {
      const member = await fetchMember(guild, user.id);
      if (!member && type !== 'BAN' && type !== 'UNBAN') fail('You must provide a valid ID as the member may not be in the server.');
      if (member && type !== 'UNMUTE') assertCanModerate(by, member, word, CAPABILITY[type as keyof typeof CAPABILITY]);
      if (user.id === by.id) fail(`You cannot ${word} yourself.`);
      if (type === 'MUTE' && member!.isCommunicationDisabled()) fail('This target is already muted.');
      if (type === 'UNMUTE' && !member!.isCommunicationDisabled()) fail('This target is not muted.');
      if (type === 'BAN' || type === 'UNBAN') {
        const banned = await guild.bans.fetch({ user: user.id, force: true }).catch(noop);
        if (type === 'BAN' && banned) fail('This target is already banned.');
        if (type === 'UNBAN' && !banned) fail('The target is not banned.');
      }
      // A shortcut ban is a single word, so ask first (once, even with --alts).
      if (type === 'BAN' && o.reason && !confirmed) {
        if (!(await confirm(message, `Ban <@${user.id}>${args.flag('alts') ? ' and their alts' : ''} for: ${reason}`))) return sendTemp(message, 'Cancelled.');
        confirmed = true;
      }
      const run = () =>
        act(message, args, type, VERBS[type], {
          user,
          member,
          reason,
          durationMs,
          expiresInDays: args.flag('perm') ? 0 : o.days,
          deleteMessageSeconds: type === 'BAN' ? 86_400 : undefined,
          dm: !args.flag('silent')
        });
      if (type !== 'WARN') return run();
      const ran = await exclusive(`ladder:${user.id}`, async () => {
        await run();
        await escalate(member!, client.user);
      });
      if (!ran) fail('Whoops! Double warn prevented.');
    };

    await apply(target);
    if (!args.flag('alts') || (type === 'BAN' && o.reason && !confirmed)) return;
    // An alt that cannot be actioned is reported and skipped.
    for (const id of await findAlts(guild.id, target.id)) {
      try {
        await apply(await client.users.fetch(id));
      } catch (error) {
        if (!(error instanceof Fail)) throw error;
        await send(message, `Skipped alt <@${id}>: ${error.message}`);
      }
    }
  }
  return command({
    about: o.about,
    aliases: o.aliases,
    examples: o.examples,
    access: 'staff',
    usage: `<user>${type === 'MUTE' && !o.time ? ' <duration>' : ''}${o.reason ? ' [reason]' : ' <reason>'}`,
    flags: ['silent', 'alts', ...(['NOTE', 'VERBAL', 'WARN', 'MUTE'].includes(type) ? ['perm'] : []), ...(type === 'BAN' ? ['temp'] : [])],
    run
  });
}
