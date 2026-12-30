import { MAX_TIMEOUT, assertCanModerate, command, dmCard, duration, exclusive, fail, fetchMember, infractions, parseDuration, respond, sendDm, truncate } from '../../kit.ts';
export default command({
  about: "Changes the duration of a target's mute.",
  aliases: ['muteduration', 'mutetime'],
  usage: '<id> <duration> [reason]',
  examples: ['1537241823267791008 6h', '1537241823267791008 +30m'],
  access: 'staff',
  flags: ['silent'],
  async run({ message, guild, member: by, args }) {
    const id = args.word() || fail('You must provide an infraction ID.');
    const record = (await infractions.findOne({ _id: id, guildId: guild.id })) ?? fail('There was no infraction found with this ID.');
    if (record.type !== 'MUTE') fail('That infraction is not a mute.');
    const member = (await fetchMember(guild, record.userId)) ?? fail('The target may not be in the server.');
    assertCanModerate(by, member, 'change the mute of', 'moderatable');
    const raw = args.word() || fail('You must provide a new duration.');
    const sign = raw.startsWith('+') ? 1 : raw.startsWith('-') ? -1 : 0;
    const amount = parseDuration(sign ? raw.slice(1) : raw) ?? fail('You must provide a valid duration.');
    const reason = args.rest();
    if (!member.isCommunicationDisabled()) fail('This target is not muted.');
    const next = sign ? Math.max(0, member.communicationDisabledUntil!.getTime() - Date.now()) + sign * amount : amount;
    if (next < 1000) fail('You must set a duration greater than a second.');
    if (next > MAX_TIMEOUT) fail('You cannot set a duration longer than 28 days.');
    const ran = await exclusive(`duration:${member.id}`, async () => {
      await member.timeout(next, truncate(`Mute duration changed by ${by.user.username}${reason && `: ${reason}`}`, 512));
      await infractions.updateOne(
        { _id: record._id },
        { $set: { duration: Date.now() - record.createdAt.getTime() + next, endsAt: new Date(Date.now() + next), endNotified: false } }
      );
      await respond(message, args, `Updated duration for <@${member.id}>. (${duration(next)})`);
      if (!args.flag('silent')) await sendDm(member.user, dmCard(guild, 'DURATION', reason || 'No reason provided.', record._id, [['Expires', duration(next)]]));
    });
    if (!ran) fail('Whoops! Double duration change prevented.');
  }
});
