import { assertCanModerate, command, nicknameDm, respond, sendDm, truncate } from '../../kit.ts';
import { randomInt } from 'node:crypto';
export default command({
  about: "Moderates a target's nickname.",
  aliases: ['mod', 'modnick'],
  usage: '<user> [reason]',
  access: 'staff',
  flags: ['silent'],
  async run({ message, guild, member: by, args }) {
    const member = await args.member('moderate the nickname of');
    assertCanModerate(by, member, 'moderate the nickname of', 'manageable');
    const reason = args.rest();
    const nickname = `Moderated Nickname ${Array.from({ length: 7 }, () => String.fromCharCode(65 + randomInt(26))).join('')}`;
    await member.setNickname(nickname, truncate(`Nickname moderated by ${by.user.username}${reason && `: ${reason}`}`, 512));
    await respond(message, args, `Moderated name to \`${nickname}\`.`);
    if (!args.flag('silent')) await sendDm(member.user, nicknameDm(guild.name, member.displayAvatarURL()));
  }
});
