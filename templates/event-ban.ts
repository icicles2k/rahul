import type { GuildMember } from 'discord.js';
import { env } from '../config.ts';
import { fail } from '../core/discord.ts';
export const EVENT_STRIKE_LIMIT = 3;
export function eventRole(member: GuildMember): string {
  const id = env.eventBanRole ?? fail('Set EVENT_BAN_ROLE_ID in .env first.');
  const role = member.guild.roles.cache.get(id) ?? fail('The event ban role no longer exists.');
  if (!role.editable) fail('I cannot manage the event ban role. Move my role above it.');
  return id;
}
