import { readdirSync } from 'node:fs';
import type { Client, Guild, GuildMember, Message, User } from 'discord.js';
import { env } from '../config.ts';
import { Args } from './args.ts';
import { cooldown, refund } from './db.ts';
import { Fail, fetchMember, isAdmin, isManager, isStaff, noop, remove, sendTemp } from './discord.ts';
import { duration } from './time.ts';
export type Access = 'everyone' | 'staff' | 'admin' | 'manager';
export interface Context {
  message: Message<true>;
  client: Client<true>;
  guild: Guild;
  author: User;
  member: GuildMember;
  args: Args;
}
export interface Spec {
  about: string;
  usage?: string | string[];
  examples?: string[];
  aliases?: string[];
  access?: Access;
  cooldown?: number;
  flags?: string[];
  run(context: Context): unknown;
}
export interface Command extends Spec {
  name: string;
  category: string;
}
export const command = (spec: Spec) => spec;
export const commands = new Map<string, Command>();
const lookup = new Map<string, Command>();
export const findCommand = (name: string) => lookup.get(name.toLowerCase());
export async function loadCommands(): Promise<void> {
  const root = new URL('../commands/', import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  await Promise.all(
    files.map(async (path) => {
      const [folder, file] = path.split(/[\\/]/);
      const { default: spec } = (await import(new URL(`${folder}/${file}`, root).href)) as { default: Spec };
      const item: Command = { ...spec, name: file.slice(0, -3), category: folder[0].toUpperCase() + folder.slice(1) };
      for (const key of [item.name, ...(item.aliases ?? [])]) {
        if (lookup.has(key)) throw new Error(`"${key}" is used by both ${lookup.get(key)!.name} and ${item.name}`);
        lookup.set(key, item);
      }
      commands.set(item.name, item);
    })
  );
}
export const allowed = (member: GuildMember, access: Access = 'everyone') =>
  access === 'everyone' || isManager(member.id) || (access === 'staff' && isStaff(member)) || (access === 'admin' && isAdmin(member));
export async function handleCommand(message: Message<true>): Promise<void> {
  const { content } = message;
  if (!content.toLowerCase().startsWith(env.prefix.toLowerCase())) return;
  const body = content.slice(env.prefix.length).trimStart();
  const name = /^\S*/.exec(body)![0];
  const item = findCommand(name);
  if (!item) return;
  const member = message.member ?? (await fetchMember(message.guild, message.author.id));
  if (!member) return;
  if (!allowed(member, item.access)) return void (await remove(message));
  const key = `${item.name}:${member.id}`;
  if (item.cooldown && !isManager(member.id)) {
    const left = await cooldown(key, item.cooldown);
    if (left) return sendTemp(message, `Command on cooldown. Try again in **${duration(left)}**.`);
  }
  try {
    const args = new Args(message, body.slice(name.length), item.flags);
    await item.run({ message, client: message.client as Client<true>, guild: message.guild, author: message.author, member, args });
  } catch (error) {
    if (item.cooldown) await refund(key);
    if (error instanceof Fail) return sendTemp(message, error.message);
    console.error(`Command ${item.name} failed:`, error);
    await sendTemp(message, 'Something went wrong while running this command.', 10_000).catch(noop);
  }
}
