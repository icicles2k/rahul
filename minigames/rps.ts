import { ComponentType, button, command, fail, noop, row } from '../../kit.ts';
import { randomInt } from 'node:crypto';
const MOVES = { rock: '🪨', paper: '📄', scissors: '✂️' };
type Move = keyof typeof MOVES;
const BEATS: Record<Move, Move> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
export default command({
  about: 'Rock, paper, scissors against a member or the bot.',
  usage: '[user]',
  cooldown: 10,
  async run({ message, client, author, args }) {
    const rival = args.done ? client.user : await args.user('challenge');
    if (rival.id === author.id || (rival.bot && rival.id !== client.user.id)) fail('Pick another member, or nobody to play me.');
    const game = await message.channel.send({
      content: `<@${author.id}> vs <@${rival.id}>: pick your move!`,
      components: [row(...Object.entries(MOVES).map(([move, emoji]) => button(move, `${emoji} ${move}`)))],
      allowedMentions: { users: [rival.id] }
    });
    const picks = new Map<string, Move>();
    if (rival.id === client.user.id) picks.set(rival.id, Object.keys(MOVES)[randomInt(3)] as Move);
    const collector = game.createMessageComponentCollector({ componentType: ComponentType.Button, time: 45_000 });
    collector.on('collect', async (i) => {
      const playing = i.user.id === author.id || i.user.id === rival.id;
      if (!playing || picks.has(i.user.id)) return void i.reply({ content: playing ? 'You already picked.' : 'This is not your game.', flags: 'Ephemeral' }).catch(noop);
      picks.set(i.user.id, i.customId as Move);
      await i.reply({ content: `You picked ${i.customId}.`, flags: 'Ephemeral' }).catch(noop);
      if (picks.size === 2) collector.stop();
    });
    collector.on('end', () => {
      const a = picks.get(author.id);
      const b = picks.get(rival.id);
      let content = 'Game timed out.';
      if (a && b) {
        const result = a === b ? "It's a draw!" : `<@${BEATS[a] === b ? author.id : rival.id}> wins!`;
        content = `<@${author.id}> ${MOVES[a]} vs ${MOVES[b]} <@${rival.id}>\n${result}`;
      }
      void game.edit({ content, components: [], allowedMentions: { parse: [] } }).catch(noop);
    });
  }
});
