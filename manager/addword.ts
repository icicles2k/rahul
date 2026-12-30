import { command, fail, normalizeWord, suggest } from '../../kit.ts';
export default command({
  about: 'Adds a word to the filter.',
  usage: '[severe] <word>',
  examples: ['badword', 'severe another bad phrase'],
  access: 'staff',
  async run({ message, args }) {
    const severe = !!args.option('severe');
    const word = normalizeWord(args.rest());
    if (!/^[a-z0-9 ]{2,40}$/.test(word)) fail('Provide a word or phrase of 2 to 40 letters, numbers and spaces.');
    await suggest(message, 'word', word, severe);
  }
});
