import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, type EmbedBuilder, type Guild, type GuildMember, type Message, type MessageCreateOptions, type User } from 'discord.js';
import { env, team } from '../config.ts';
export class Fail extends Error {}
export function fail(message: string): never {
  throw new Fail(message);
}
export const noop = () => null;
export const isManager = (id: string) => env.managers.includes(id);
export const isAdmin = (m: GuildMember) => isManager(m.id) || team.admins.includes(m.id);
export const isStaff = (m: GuildMember) => isAdmin(m) || team.staff.includes(m.id) || team.trialMods.includes(m.id);
export const isTrialMod = (m: GuildMember) => !isAdmin(m) && team.trialMods.includes(m.id);
export const fetchMember = (guild: Guild, id: string): Promise<GuildMember | null> => guild.members.fetch(id).catch(noop);
export function assertCanModerate(
  by: GuildMember,
  target: GuildMember,
  verb: string,
  capability?: 'moderatable' | 'manageable' | 'bannable' | 'kickable',
  allowBots = false
): void {
  if (target.user.bot && !allowBots) fail(`You cannot ${verb} a bot.`);
  if (target.id === by.id) fail(`You cannot ${verb} yourself.`);
  if (target.id === target.guild.ownerId) fail(`You cannot ${verb} the owner of this server.`);
  if (by.id !== by.guild.ownerId && target.roles.highest.position >= by.roles.highest.position) fail(`You cannot ${verb} this target because they're a staff member.`);
  if (capability && !target[capability]) fail(`I cannot ${verb} this target.`);
}
export const remove = (message: Message) => message.delete().catch(noop);
export async function send(message: Message, content: string | MessageCreateOptions): Promise<Message | null> {
  if (!message.channel.isSendable()) return null;
  return message.channel.send(typeof content === 'string' ? { content, allowedMentions: { parse: [] } } : { allowedMentions: { parse: [] }, ...content });
}
export const sendCard = (message: Message, card: EmbedBuilder) => send(message, { embeds: [card] });
export async function announce(message: Message, content: string): Promise<void> {
  await remove(message);
  await send(message, content);
}
export async function respond(message: Message, args: { flag(name: string): boolean }, content: string): Promise<void> {
  await remove(message);
  if (!args.flag('silent')) await send(message, content);
}
export async function sendTemp(message: Message, content: string, ms = 3000): Promise<void> {
  const reply = await send(message, content).catch(noop);
  setTimeout(() => {
    void remove(message);
    if (reply) void remove(reply);
  }, ms).unref();
}
export const sendDm = (user: User, card: EmbedBuilder): Promise<boolean> =>
  user.send({ embeds: [card] }).then(() => true, () => false);
export const button = (id: string, label: string, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
export const row = (...buttons: ButtonBuilder[]) => new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons);
export async function confirm(message: Message<true>, question: string): Promise<boolean> {
  const prompt = await message.channel.send({
    content: question,
    components: [row(button('yes', 'Confirm', ButtonStyle.Danger), button('no', 'Cancel'))],
    allowedMentions: { parse: [] }
  });
  try {
    const click = await prompt.awaitMessageComponent({
      componentType: ComponentType.Button,
      time: 30_000,
      filter: (i) => {
        if (i.user.id === message.author.id) return true;
        void i.reply({ content: 'This is not your prompt.', flags: 'Ephemeral' }).catch(noop);
        return false;
      }
    });
    await click.deferUpdate();
    return click.customId === 'yes';
  } catch {
    return false;
  } finally {
    void remove(prompt);
  }
}
export async function paginate(message: Message<true>, pages: EmbedBuilder[]): Promise<void> {
  let page = 0;
  const view = () => ({
    embeds: [pages.length > 1 ? pages[page].setFooter({ text: `Page ${page + 1} of ${pages.length}` }) : pages[page]],
    components: pages.length > 1 ? [row(button('prev', '<', ButtonStyle.Primary, page === 0), button('next', '>', ButtonStyle.Primary, page === pages.length - 1))] : [],
    allowedMentions: { parse: [] as never[] }
  });
  const reply = await message.channel.send(view());
  if (pages.length < 2) return;
  const collector = reply.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60_000 });
  collector.on('collect', async (i) => {
    if (i.user.id !== message.author.id) return void i.reply({ content: 'This is not your component.', flags: 'Ephemeral' }).catch(noop);
    page = Math.min(Math.max(page + (i.customId === 'next' ? 1 : -1), 0), pages.length - 1);
    await i.update(view()).catch(noop);
  });
  collector.on('end', () => void reply.edit({ components: [] }).catch(noop));
}
