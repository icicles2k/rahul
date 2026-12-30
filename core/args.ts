import { ChannelType, type GuildMember, type GuildTextBasedChannel, type Message, type Role, type User } from 'discord.js';
import { fail, fetchMember, noop } from './discord.ts';
import { parseDuration } from './time.ts';
export class Args {
  private text: string;
  private readonly message: Message<true>;
  private readonly found = new Set<string>();
  public constructor(message: Message<true>, text: string, flags: string[] = []) {
    this.message = message;
    if (flags.length) {
      text = text.replace(/(?<=^|\s)(?:--|—)([a-z]+)(?=\s|$)/gi, (_, raw: string) => {
        const name = raw.toLowerCase();
        if (!flags.includes(name)) fail(`Unknown flag \`--${name}\`. Flags here: ${flags.map((f) => `--${f}`).join(' ')}`);
        this.found.add(name);
        return '';
      });
    }
    this.text = text.trim();
  }
  public flag(name: string): boolean {
    return this.found.has(name);
  }
  public prepend(word: string): void {
    this.text = `${word} ${this.text}`.trim();
  }
  /** Consumes the first or last word when it is one of these options, such as "server" or "all". */
  public option(...names: string[]): string | null {
    const words = this.text.split(/\s+/);
    for (const at of [0, words.length - 1]) {
      const word = words[at].toLowerCase();
      if (!names.includes(word)) continue;
      this.text = (at ? this.text.slice(0, -words[at].length) : this.text.slice(words[at].length)).trim();
      return word;
    }
    return null;
  }
  public get done(): boolean {
    return !this.text;
  }
  private peek(): string {
    return /^\S*/.exec(this.text)![0];
  }
  private skip(): void {
    this.text = this.text.slice(this.peek().length).trimStart();
  }
  public word(): string {
    const word = this.peek();
    this.skip();
    return word;
  }
  private take<T>(read: (word: string) => T | null | undefined): T | null {
    const value = this.done ? null : (read(this.peek()) ?? null);
    if (value !== null) this.skip();
    return value;
  }
  public int(min: number, max: number): number | null {
    return this.take((w) => (/^\d+$/.test(w) && Number(w) >= min && Number(w) <= max ? Number(w) : null));
  }
  public duration(): number | null {
    return this.take(parseDuration);
  }
  public channel(): GuildTextBasedChannel | null {
    return this.take((w) => {
      const channel = this.message.guild.channels.cache.get(/^(?:<#)?(\d{17,20})>?$/.exec(w)?.[1] ?? '');
      return channel?.type === ChannelType.GuildText || channel?.type === ChannelType.GuildAnnouncement ? channel : null;
    });
  }
  public rest(max = 500): string {
    const text = this.text;
    this.text = '';
    if (text.length > max) fail(`That text is too long (${max} characters at most).`);
    return text;
  }
  public reason(): string {
    return this.rest() || fail('You must provide a reason.');
  }
  public async user(verb: string): Promise<User> {
    const word = this.word() || fail(`You must provide a target to ${verb}.`);
    const id = /^(?:<@!?)?(\d{17,20})>?$/.exec(word)?.[1];
    const { client, guild } = this.message;
    if (id) return (await client.users.fetch(id).catch(noop)) ?? fail('You must provide a valid target.');
    const name = word.toLowerCase();
    const match = (m: GuildMember) => m.user.username.toLowerCase() === name;
    const member = guild.members.cache.find(match) ?? (await guild.members.fetch({ query: name, limit: 5 }).catch(noop))?.find(match);
    return member?.user ?? fail('You must provide a valid target.');
  }
  public async member(verb: string): Promise<GuildMember> {
    const user = await this.user(verb);
    return (await fetchMember(this.message.guild, user.id)) ?? fail('You must provide a valid ID as the member may not be in the server.');
  }
  public role(): Role {
    const text = this.rest(120) || fail('You must provide a role.');
    const id = /^(?:<@&)?(\d{17,20})>?$/.exec(text)?.[1];
    const { cache } = this.message.guild.roles;
    return (id ? cache.get(id) : cache.find((r) => r.name.toLowerCase() === text.toLowerCase())) ?? fail('I cannot find that role.');
  }
}
