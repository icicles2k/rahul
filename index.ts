import { Client, Events, GatewayIntentBits, Options, Partials } from 'discord.js';
import { env } from './config.ts';
import { commands, handleCommand, loadCommands } from './core/command.ts';
import { connect, disconnect } from './core/db.ts';
import { handleAfk } from './listeners/afk.ts';
import { logDelete, logUpdate } from './listeners/message-log.ts';
import { automod } from './services/automod.ts';
import { startScheduler } from './services/scheduler.ts';
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Channel, Partials.Message],
  allowedMentions: { parse: ['users'], repliedUser: false },
  sweepers: { ...Options.DefaultSweeperSettings, messages: { interval: 300, lifetime: 900 }, users: { interval: 3600, filter: () => (user) => user.id !== user.client.user.id } },
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 100,
    GuildMemberManager: { maxSize: 200, keepOverLimit: (member) => member.id === member.client.user.id },
    ThreadManager: 0,
    GuildInviteManager: 0,
    ReactionManager: 0,
    PresenceManager: 0,
    VoiceStateManager: 0,
    GuildScheduledEventManager: 0
  })
});
const report = (error: unknown) => console.error(error);
process.on('unhandledRejection', report);
client.on(Events.Error, report);
client.on(Events.MessageCreate, async (message) => {
  if (!message.inGuild() || message.author.bot || message.webhookId || message.system) return;
  try {
    if (await automod(message)) return; // removed messages never run commands
    await Promise.all([handleAfk(message), handleCommand(message)]);
  } catch (error) {
    report(error);
  }
});
client.on(Events.MessageUpdate, (before, after) => void logUpdate(before, after).catch(report));
client.on(Events.MessageDelete, (message) => void logDelete(message).catch(report));
client.once(Events.ClientReady, (ready) => {
  console.log(`Logged in as ${ready.user.tag} with ${commands.size} commands.`);
  startScheduler(ready);
});
let stopping = false;
async function shutdown() {
  if (stopping) return; // Ctrl+C can deliver the signal twice
  stopping = true;
  await client.destroy();
  await disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
await Promise.all([connect(), loadCommands()]);
await client.login(env.token);
