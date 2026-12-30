import { command } from '../core/command.ts';
import { assertCanModerate, fail, respond } from '../core/discord.ts';
import { logAction } from '../services/moderation.ts';
import { who } from '../ui.ts';
export function roleChange(adding: boolean, aliases?: string[]) {
  const verb = adding ? 'add' : 'remove';
  return command({
    about: adding ? 'Adds a role to a user.' : 'Removes a role from a user.',
    aliases,
    usage: '<user> <role>',
    examples: ['1537241823267791008 Madridistas'],
    access: 'staff',
    flags: ['silent'],
    async run({ message, guild, member: by, args }) {
      const member = await args.member(`${verb} a role on`);
      assertCanModerate(by, member, `${verb} a role on`, 'manageable', true);
      const role = args.role();
      if (role.id === guild.id || role.managed) fail(`You cannot ${verb} this role.`);
      if (member.roles.cache.has(role.id) === adding) fail(`This user ${adding ? 'already has' : 'does not have'} the **${role.name}** role.`);
      if (by.id !== guild.ownerId && role.position >= by.roles.highest.position) fail(`You cannot ${verb} this role due to hierarchy issues.`);
      if (!role.editable) fail(`I cannot ${verb} this role due to hierarchy issues.`);
      await member.roles[verb](role, `Role ${verb} by ${by.user.username}`);
      await respond(message, args, `${adding ? 'Added' : 'Removed'} the **${role.name}** role ${adding ? 'to' : 'from'} <@${member.id}>.`);
      await logAction(guild, adding ? 'Role Added' : 'Role Removed', [
        ['User', who(member.id), true],
        ['Moderator', who(by.id), true],
        ['Role', `<@&${role.id}> (${role.id})`]
      ]);
    }
  });
}
