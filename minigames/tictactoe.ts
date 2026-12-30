import { ButtonStyle, ComponentType, button, command, fail, noop, row } from '../../kit.ts';
import { randomInt } from 'node:crypto';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
type Mark = 'X' | 'O' | '';
const winner = (b: Mark[]) => LINES.map(([x, y, z]) => (b[x] && b[x] === b[y] && b[x] === b[z] ? b[x] : '')).find(Boolean);
function botMove(board: Mark[]): number {
  const free = board.flatMap((mark, i) => (mark ? [] : [i]));
  for (const mark of ['O', 'X'] as const) {
    const move = free.find((i) => winner(board.with(i, mark)) === mark);
    if (move !== undefined) return move;
  }
  return board[4] ? free[randomInt(free.length)] : 4;
}
const grid = (board: Mark[], over: boolean) =>
  [0, 3, 6].map((start) =>
    row(...[0, 1, 2].map((n) => {
      const i = start + n;
      const style = board[i] === 'X' ? ButtonStyle.Primary : board[i] === 'O' ? ButtonStyle.Danger : ButtonStyle.Secondary;
      return button(String(i), board[i] || '\u200B', style, over || !!board[i]);
    }))
  );
export default command({
  about: 'Tic-tac-toe against a member or the bot.',
  aliases: ['ttt'],
  usage: '[user]',
  cooldown: 10,
  async run({ message, client, author, args }) {
    const rival = args.done ? client.user : await args.user('challenge');
    if (rival.id === author.id || (rival.bot && rival.id !== client.user.id)) fail('Pick another member, or nobody to play me.');
    const board: Mark[] = Array(9).fill('');
    const players = { X: author.id, O: rival.id };
    let turn: 'X' | 'O' = 'X';
    const view = (status: string, over = false) => ({
      content: `❌ <@${players.X}> vs ⭕ <@${players.O}>\n${status}`,
      components: grid(board, over),
      allowedMentions: { users: [rival.id] }
    });
    const game = await message.channel.send(view(`<@${players.X}>'s turn.`));
    const collector = game.createMessageComponentCollector({ componentType: ComponentType.Button, idle: 60_000 });
    collector.on('collect', async (i) => {
      if (i.user.id !== players[turn]) return void i.reply({ content: 'It is not your turn.', flags: 'Ephemeral' }).catch(noop);
      if (board[Number(i.customId)]) return void i.deferUpdate().catch(noop);
      board[Number(i.customId)] = turn;
      turn = turn === 'X' ? 'O' : 'X';
      if (players[turn] === client.user.id && !winner(board) && board.includes('')) {
        board[botMove(board)] = turn;
        turn = 'X';
      }
      const won = winner(board);
      const over = !!won || !board.includes('');
      if (over) collector.stop('over');
      const status = won ? `<@${players[won as 'X' | 'O']}> wins!` : over ? "It's a draw!" : `<@${players[turn]}>'s turn.`;
      await i.update(view(status, over)).catch(noop);
    });
    collector.on('end', (_, reason) => {
      if (reason !== 'over') void game.edit(view('Game timed out.', true)).catch(noop);
    });
  }
});
