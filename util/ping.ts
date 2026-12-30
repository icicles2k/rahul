import { command } from '../../kit.ts';
export default command({
  about: 'Returns the latency and websocket heartbeat.',
  access: 'staff',
  async run({ message, client }) {
    const start = performance.now();
    const sent = await message.channel.send('Pinging...');
    await sent.edit(`Pong! (trip took **${Math.round(performance.now() - start)}ms**) (gateway latency: **${Math.round(client.ws.ping)}ms**)`);
  }
});
