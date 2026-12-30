import { command, pick } from '../../kit.ts';
const HOMES = ['The Bernabéu car park', "Behind the Camp Nou's spare goalposts", "Mum's basement, Fantasy Island", 'A bench in FM26'];
const PASSWORDS = ['hunter2', 'ilovewhoppers', 'password123', 'siuuuu'];
const SEARCHES = ['how to do a bicycle kick', 'is cereal a soup', 'how to get a girlfriend in FC26', 'why am I offside'];
export default command({
  about: 'A very fake "dox" (joke).',
  usage: '<user>',
  access: 'staff',
  cooldown: 30,
  async run({ message, args }) {
    const user = await args.user('pretend to dox');
    await message.channel.send({
      content: [
        `🕵️ **Totally fake file on <@${user.id}>**`,
        `IP: \`127.0.0.1\``,
        `Address: ${pick(HOMES)}`,
        `Password: \`${pick(PASSWORDS)}\``,
        `Last search: "${pick(SEARCHES)}"`,
        '-# All of this is made up.'
      ].join('\n'),
      allowedMentions: { parse: [] }
    });
  }
});
