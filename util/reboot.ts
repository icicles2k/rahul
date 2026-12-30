import { command, disconnect, redis } from '../../kit.ts';
export default command({
  about: 'Restarts the bot.',
  aliases: ['restart'],
  access: 'admin',
  async run({ message, client, author }) {
    console.log(`Reboot requested by ${author.username} (${author.id}).`);
    await message.channel.send('Rebooting...');
    await redis.set('reboot', JSON.stringify({ channelId: message.channelId, startedAt: Date.now() }), 'EX', 300);
    await client.destroy();
    await disconnect();
    process.exit(42); // start.js launches the bot again
  }
});
