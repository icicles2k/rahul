import { command } from '../core/command.ts';
import { guildConfig, pending, updateConfig } from '../core/db.ts';
import { announce, confirm, fail, sendTemp } from '../core/discord.ts';
import { plural } from '../core/time.ts';
export function review(kind: 'word' | 'link', approve: boolean, all = false) {
  const verb = approve ? 'Approve' : 'Deny';
  return command({
    about: `${verb}s ${all ? `every suggested ${kind}` : `a suggested ${kind}`}.`,
    usage: all ? undefined : '<id>',
    access: 'admin',
    async run({ message, args }) {
      const { guildId } = message;
      const id = all ? null : args.word().toUpperCase() || fail(`You must provide the ID of the ${kind}.`);
      const entries = await pending.find({ guildId, kind: kind === 'link' ? 'link' : { $ne: 'link' }, ...(id && { _id: id }) }).toArray();
      if (!entries.length) fail(all ? `There are no ${kind}s waiting.` : `No ${kind} was found with that ID.`);
      if (all && !(await confirm(message, `${verb} all ${plural(entries.length, `suggested ${kind}`)}?`))) return sendTemp(message, 'Cancelled.');
      if (approve && kind === 'link') await updateConfig(guildId, { $addToSet: { links: { $each: entries.map((e) => e.word) } } });
      if (approve && kind === 'word') {
        const { severe, filtered } = await guildConfig(guildId);
        const fresh = entries.filter((e) => !severe.includes(e.word) && !filtered.includes(e.word));
        await updateConfig(guildId, {
          $addToSet: {
            severe: { $each: fresh.filter((e) => e.severe).map((e) => e.word) },
            filtered: { $each: fresh.filter((e) => !e.severe).map((e) => e.word) }
          }
        });
      }
      await pending.deleteMany({ _id: { $in: entries.map((e) => e._id) } });
      await announce(message, `${approve ? 'Approved' : 'Denied'} ${plural(entries.length, kind)}.`);
    }
  });
}
