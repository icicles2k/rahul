import { command, env, fail, noop, truncate } from '../../kit.ts';
import { inspect } from 'node:util';
import * as db from '../../core/db.ts';
const AsyncFunction = (async () => {}).constructor as new (...args: string[]) => (...values: unknown[]) => Promise<unknown>;
export default command({
  about: 'Evaluates JavaScript.',
  usage: '<code>',
  access: 'manager',
  async run({ message, client, args }) {
    const source = args.rest(4000).replace(/^```(?:js|javascript|ts)?\n?/i, '').replace(/```$/, '').trim() || fail('You must provide some code to run.');
    const start = performance.now();
    let title = '**Result**';
    let output: string;
    try {
      // A single expression is returned; anything else runs as statements.
      let run;
      try {
        run = new AsyncFunction('message', 'client', 'db', `return (${source});`);
      } catch {
        run = new AsyncFunction('message', 'client', 'db', source);
      }
      const result = await run(message, client, db);
      output = typeof result === 'string' ? result : inspect(result, { depth: 1, maxArrayLength: 20 });
    } catch (error) {
      title = '**Error**';
      output = String(error);
    }
    for (const secret of [env.token, env.mongoUrl, env.redisUrl]) output = output.replaceAll(secret, '[redacted]');
    const shown = truncate(output.replace(/```/g, '`\u200b``'), 1800) || 'undefined';
    await message.channel.send({ content: `${title} (${(performance.now() - start).toFixed(1)}ms)\n\`\`\`js\n${shown}\n\`\`\``, allowedMentions: { parse: [] } }).catch(noop);
  }
});
