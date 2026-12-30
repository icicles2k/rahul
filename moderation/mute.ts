import { punishment } from '../../kit.ts';
export default punishment({
  type: 'MUTE',
  about: 'Mutes a target.',
  aliases: ['m', 'shut', 'stfu', 'timeout'],
  examples: ['792168652563808306 6h 3 strikes']
});
