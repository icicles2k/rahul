import { type Type, command, showHistory } from '../../kit.ts';
const FILTERS: Record<string, Type> = { warns: 'WARN', notes: 'NOTE', verbals: 'VERBAL' };
export default command({
  about: "Shows a user's infractions.",
  aliases: ['warns', 'modlogs', 'infractions', 'punishments', 'cases', 'h', 'hist', 'history'],
  usage: '[user] [warns|notes|verbals] [automod] [hidemods]',
  run(context) {
    const chosen: string[] = [];
    for (let word; (word = context.args.option(...Object.keys(FILTERS), 'automod', 'hidemods')); ) chosen.push(word);
    return showHistory(context, {
      types: chosen.flatMap((w) => FILTERS[w] ?? []),
      automod: chosen.includes('automod'),
      hideMods: chosen.includes('hidemods')
    });
  }
});
