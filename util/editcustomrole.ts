import { type Context, PermissionFlagsBits, type Role, command, fail, guildConfig, isAdmin, sendTemp, updateConfig } from '../../kit.ts';
const RISKY = [
  'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels', 'ManageMessages', 'ManageWebhooks', 'ManageNicknames',
  'BanMembers', 'KickMembers', 'ModerateMembers', 'MentionEveryone', 'ViewAuditLog'
] as const;
function assertCosmetic(role: Role): void {
  if (role.managed || role.id === role.guild.id || RISKY.some((p) => role.permissions.has(PermissionFlagsBits[p]))) {
    fail('Only cosmetic roles without moderation permissions can be custom roles.');
  }
  if (!role.editable) fail('I cannot edit that role. Move my role above it.');
}
async function assign({ message, guild, member: by, args }: Context) {
  if (!isAdmin(by)) fail('Only admins can assign custom roles.');
  const user = await args.user('assign a role to');
  const role = args.role();
  assertCosmetic(role);
  if (by.id !== guild.ownerId && role.position >= by.roles.highest.position) fail('That role is above yours.');
  await updateConfig(guild.id, { $set: { [`customRoles.${user.id}`]: role.id } });
  await sendTemp(message, `${user.username} can now edit the **${role.name}** role.`, 5000);
}
export default command({
  about: 'Edits your custom role.',
  aliases: ['ecr'],
  usage: '<name|color|icon> <value>  or  assign <user> <role>',
  examples: ['name Hala Madrid', 'color #ffffff', 'icon ⚽', 'assign 1537241823267791008 Madridistas'],
  cooldown: 5,
  async run(context) {
    const { message, guild, author, args } = context;
    const action = args.word().toLowerCase();
    if (action === 'assign') return assign(context);
    if (!['name', 'color', 'icon'].includes(action)) fail('Use `name`, `color` or `icon`.');
    const id = (await guildConfig(guild.id)).customRoles[author.id] ?? fail('You do not have a custom role.');
    const role = guild.roles.cache.get(id) ?? fail('Your custom role no longer exists.');
    assertCosmetic(role);
    const value = args.rest(100) || fail('You must provide a new value.');
    const reason = `Custom role edited by ${author.username}`;
    if (action === 'name') await role.edit({ name: value, reason });
    if (action === 'color') {
      const hex = /^#?([0-9a-f]{6})$/i.exec(value)?.[1] ?? fail('Give a hex colour such as `#ffffff`.');
      await role.edit({ colors: { primaryColor: parseInt(hex, 16) }, reason });
    }
    if (action === 'icon') await role.edit({ unicodeEmoji: value, reason }).catch(() => fail('Role icons need server boost level 2 and a standard emoji.'));
    await sendTemp(message, 'Your role was updated.', 5000);
  }
});
