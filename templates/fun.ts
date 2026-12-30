import { randomInt } from 'node:crypto';
import { command } from '../core/command.ts';
import { announce, fail } from '../core/discord.ts';
import { newId } from '../services/moderation.ts';
import { card, code } from '../ui.ts';
export const pick = <T>(list: T[]): T => list[randomInt(list.length)];
export const reply = (about: string, lines: string[]) =>
  command({
    about,
    usage: '[user]',
    access: 'staff',
    cooldown: 10,
    async run({ message, author, args }) {
      const target = args.done ? author : await args.user('pick');
      await message.channel.send({
        content: pick(lines).replaceAll('{user}', `<@${author.id}>`).replaceAll('{target}', `<@${target.id}>`),
        allowedMentions: { parse: [] }
      });
    }
  });
export const action = (verb: string, past: string, seconds = 900) =>
  command({
    about: `${verb[0].toUpperCase() + verb.slice(1)}s a member (just for fun).`,
    usage: '<user>',
    access: 'staff',
    cooldown: seconds,
    async run({ message, member: by, args }) {
      const member = await args.member(verb);
      if (member.id === by.id) fail(`You cannot ${verb} yourself.`);
      if (member.roles.highest.position > by.roles.highest.position) fail(`You cannot ${verb} the superior overlords.`);
      await announce(message, `**${member.user.username}** has been **${past}** | ${code(newId())}`);
    }
  });
export const picture = (animal: string, url: string, read: (data: any) => string) =>
  command({
    about: `Shows a random ${animal}.`,
    access: 'staff',
    cooldown: 10,
    async run({ message }) {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null);
      if (!response?.ok) fail(`Could not fetch a ${animal} right now. Try again soon.`);
      await message.channel.send({ embeds: [card({ title: `Random ${animal}`, image: read(await response.json()) })] });
    }
  });
