import { command, commands, duration, infractions, redis } from '../../kit.ts';
import { version as djs } from 'discord.js';
import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { version: string };
export default command({
  about: "Shows the bot's statistics.",
  access: 'staff',
  async run({ message, client, guild }) {
    const start = performance.now();
    await redis.ping();
    const redisMs = Math.round(performance.now() - start);
    const punishments = await infractions.countDocuments({ guildId: guild.id, type: { $in: ['WARN', 'MUTE', 'KICK', 'FILESTRIKE', 'BAN'] } });
    const stats = {
      uptime: duration(client.uptime),
      gatewayPing: `${Math.round(client.ws.ping)}ms`,
      redisPing: `${redisMs}ms`,
      memory: `${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB`,
      commands: commands.size,
      totalPunishments: punishments,
      botVersion: `v${version}`,
      nodeVersion: process.version,
      discordJsVersion: `v${djs}`
    };
    await message.channel.send(`\`\`\`json\n${JSON.stringify(stats, null, 2)}\n\`\`\``);
  }
});
