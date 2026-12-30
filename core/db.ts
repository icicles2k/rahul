import { Redis } from 'ioredis';
import { type Collection, MongoClient } from 'mongodb';
import { env } from '../config.ts';
export type Type = 'UNBAN' | 'UNMUTE' | 'NOTE' | 'VERBAL' | 'WARN' | 'MUTE' | 'KICK' | 'FILESTRIKE' | 'BAN';
export interface Infraction {
  _id: string;
  guildId: string;
  type: Type;
  source: 'MANUAL' | 'AUTOMOD';
  userId: string;
  moderatorId: string;
  reason: string;
  content?: string | null;
  duration?: number | null;
  endsAt?: Date | null;
  endNotified: boolean;
  createdAt: Date;
  expiresAt?: Date | null;
  purgeAt?: Date | null;
  log?: string;
}
export interface Step { warns: number; action: 'MUTE' | 'KICK' | 'BAN'; duration?: number | null }
export interface Automod {
  action: 'VERBAL' | 'WARN' | 'MUTE' | 'KICK' | 'BAN';
  duration?: number | null;
  reason: string;
  info?: string | null;
}
export interface Config {
  automods: Record<string, Automod | null>;
  _id: string;
  disabled: string[];
  severe: string[];
  filtered: string[];
  escalations: Step[];
  linkFilter: boolean;
  links: string[];
  customRoles: Record<string, string>;
}
export interface Pending { _id: string; guildId: string; word: string; kind?: 'word' | 'link'; severe?: boolean; suggestedBy: string; createdAt: Date }
export interface Strike { _id: string; guildId: string; userId: string; issuerId: string; reason: string; cleared: boolean; createdAt: Date }
export interface Reminder { _id: string; guildId: string; channelId: string; userId: string; text: string; at: Date }
const mongo = new MongoClient(env.mongoUrl, { appName: 'football-utilities', serverSelectionTimeoutMS: 10_000 });
const database = mongo.db(new URL(env.mongoUrl).pathname.slice(1) || 'fu');
export let infractions: Collection<Infraction>;
export let configs: Collection<Config>;
export let pending: Collection<Pending>;
export let strikes: Collection<Strike>;
export let eventStrikes: Collection<Strike>;
export let reminders: Collection<Reminder>;
export let locks: Collection<{ _id: string; guildId: string; previous: 'allow' | 'neutral'; lockedBy: string }>;
export let afks: Collection<{ guildId: string; userId: string; reason: string; since: Date }>;
export let altGroups: Collection<{ guildId: string; ids: string[] }>;
export function useDatabase(db: { collection(name: string): any }): void {
  infractions = db.collection('infractions');
  configs = db.collection('guildconfigs');
  pending = db.collection('pendingwords');
  strikes = db.collection('staffstrikes');
  eventStrikes = db.collection('eventstrikes');
  reminders = db.collection('reminders');
  locks = db.collection('locks');
  afks = db.collection('afks');
  altGroups = db.collection('altgroups');
}
export let redis: Redis;
export function useRedis(client: Redis): void {
  redis = client;
}
export async function connect(): Promise<void> {
  useRedis(new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, commandTimeout: 2000 }));
  redis.on('error', (error) => console.error('Redis:', error.message));
  await Promise.all([mongo.connect(), redis.connect()]);
  useDatabase(database);
  void Promise.all([
    infractions.createIndex({ guildId: 1, userId: 1, createdAt: 1 }),
    infractions.createIndex({ type: 1, endNotified: 1, endsAt: 1 }),
    infractions.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
    afks.createIndex({ guildId: 1, userId: 1 }, { unique: true }),
    altGroups.createIndex({ guildId: 1, ids: 1 }),
    pending.createIndex({ guildId: 1, word: 1 }, { unique: true }),
    strikes.createIndex({ guildId: 1, userId: 1 }),
    eventStrikes.createIndex({ guildId: 1, userId: 1 }),
    reminders.createIndex({ at: 1 })
  ]).catch((error) => console.error('Index setup failed:', error.message));
}
export async function disconnect(): Promise<void> {
  redis.disconnect();
  await mongo.close();
}
const memory = new Map<string, { value: Promise<unknown>; until: number }>();
const ignore = () => null;
export function cached<T>(key: string, load: () => Promise<T>, seconds = 600): Promise<T> {
  const hit = memory.get(key);
  if (hit && hit.until > Date.now()) return hit.value as Promise<T>;
  const entry = { value: Promise.resolve() as Promise<unknown>, until: Date.now() + seconds * 1000 };
  memory.set(key, entry);
  entry.value = (async () => {
    const saved = await redis.get(key).catch(ignore);
    if (saved !== null) return JSON.parse(saved) as T;
    const value = await load();
    if (memory.get(key) === entry) await redis.set(key, JSON.stringify(value), 'EX', seconds).catch(ignore);
    return value;
  })();
  entry.value.catch(() => memory.delete(key));
  return entry.value as Promise<T>;
}
export async function forget(key: string): Promise<void> {
  memory.delete(key);
  await redis.del(key).catch(ignore);
}
const defaults = () => ({
  disabled: [] as string[],
  severe: ['negro', 'sand nigger', 'chink', 'gook'],
  filtered: ['nigger'],
  escalations: [] as Step[],
  automods: {} as Record<string, Automod | null>,
  linkFilter: false,
  links: [] as string[],
  customRoles: {} as Record<string, string>
});
export const guildConfig = (guildId: string): Promise<Config> =>
  cached(`cfg:${guildId}`, async () => {
    const found = await configs.findOneAndUpdate({ _id: guildId }, { $setOnInsert: defaults() }, { upsert: true, returnDocument: 'after' });
    return { ...defaults(), ...found } as Config;
  });
export async function updateConfig(guildId: string, update: object): Promise<void> {
  await guildConfig(guildId); // makes sure the document (with its defaults) exists
  await configs.updateOne({ _id: guildId }, update);
  await forget(`cfg:${guildId}`);
}
type AfkMap = Record<string, { reason: string; since: number }>;
export const afkMap = (guildId: string): Promise<AfkMap> =>
  cached(`afk:${guildId}`, async () =>
    Object.fromEntries((await afks.find({ guildId }).toArray()).map((row) => [row.userId, { reason: row.reason, since: row.since.getTime() }]))
  );
export async function setAfk(guildId: string, userId: string, reason: string): Promise<void> {
  await afks.updateOne({ guildId, userId }, { $set: { reason, since: new Date() } }, { upsert: true });
  await forget(`afk:${guildId}`);
}
export async function clearAfk(guildId: string, userId?: string): Promise<number> {
  const { deletedCount } = await afks.deleteMany(userId ? { guildId, userId } : { guildId });
  await forget(`afk:${guildId}`);
  return deletedCount;
}
const cooling = new Map<string, number>();
export async function cooldown(key: string, seconds: number): Promise<number> {
  const until = cooling.get(key) ?? 0;
  if (until > Date.now()) return until - Date.now();
  cooling.set(key, Date.now() + seconds * 1000);
  if (await redis.set(`cd:${key}`, 1, 'EX', seconds, 'NX').catch(() => 'OK')) return 0;
  const left = Math.max(await redis.pttl(`cd:${key}`).catch(() => 0), 0);
  cooling.set(key, Date.now() + left);
  return left;
}
export async function refund(key: string): Promise<void> {
  cooling.delete(key);
  await redis.del(`cd:${key}`).catch(ignore);
}
const running = new Set<string>();
export async function exclusive(key: string, fn: () => Promise<unknown>): Promise<boolean> {
  if (running.has(key)) return false;
  running.add(key);
  try {
    await fn();
    return true;
  } finally {
    running.delete(key);
  }
}
export function sweep(): void {
  const now = Date.now();
  for (const [key, entry] of memory) if (entry.until <= now) memory.delete(key);
  for (const [key, until] of cooling) if (until <= now) cooling.delete(key);
}
