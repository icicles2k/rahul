import { assertCanModerate, command, respond } from '../../kit.ts';
export default command({
  about: "Changes a user's nickname.",
  aliases: ['nick'],
  usage: '<user> [nickname]',
  access: 'staff',
  flags: ['silent'],
  async run({ message, member: by, args }) {
    const member = await args.member('change the nickname of');
    assertCanModerate(by, member, 'change the nickname of', 'manageable', true);
    const nickname = args.rest(32);
    await member.setNickname(nickname || null, `Changed by ${by.user.username}`);
    await respond(message, args, nickname ? `Nickname set to \`${nickname}\`.` : `Nickname for **${member.user.username}** reset.`);
  }
});
