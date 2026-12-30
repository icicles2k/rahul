import { readFileSync, writeFileSync } from 'node:fs';

// Staff user IDs (not role IDs), each in quotes. >addstaff and >removestaff edit these lists.
export const team = {
  staff: [
  ] as string[],
  admins: [
  ] as string[],
  trialMods: [
  ] as string[]
};
export type Rank = keyof typeof team;

try { process.loadEnvFile(); } catch { /* variables can also come from the host */ }
const problems: string[] = [];
const get = (name: string, fallback = '') => process.env[name]?.trim() || fallback;
function required(name: string): string {
  if (!get(name)) problems.push(`${name} is missing`);
  return get(name);
}
function ids(name: string, mustExist = false): string[] {
  // Accepts 1,2,3 or a quoted [ ... ] list over several lines.
  const list = get(name).split(/[\s,\[\]]+/).filter(Boolean);
  if (mustExist && !list.length) problems.push(`${name} is missing`);
  for (const id of list) if (!/^\d{17,20}$/.test(id)) problems.push(`${name}: "${id}" is not a Discord ID`);
  return list;
}
function cloudUrl(name: string, schemes: string[], service: string): string {
  const url = required(name);
  if (!url) return url;
  if (!schemes.some((scheme) => url.startsWith(`${scheme}://`))) problems.push(`${name} must start with ${schemes.join(':// or ')}://`);
  else if (/(\/\/|@)(localhost|127\.0\.0\.1)/.test(url)) problems.push(`${name} points at this computer. Paste your ${service} connection string instead`);
  return url;
}
export const env = {
  token: required('TOKEN'),
  prefix: get('PREFIX', '>'),
  managers: ids('MANAGER_ID', true),
  eventBanRole: ids('EVENT_BAN_ROLE_ID')[0],
  modLogChannel: ids('MOD_LOG_CHANNEL_ID', true)[0],
  messageLogChannel: ids('MESSAGE_LOG_CHANNEL_ID')[0],
  mongoUrl: cloudUrl('MONGO_URL', ['mongodb+srv', 'mongodb'], 'MongoDB Atlas'),
  redisUrl: cloudUrl('REDIS_URL', ['redis', 'rediss'], 'Redis Cloud'),
  retentionDays: Number(get('INFRACTION_RETENTION_DAYS', '90')) || 0
};
for (const old of ['STAFF_ROLES_IDS', 'ADMIN_ROLES_IDS', 'TRIAL_MOD_ROLE_ID', 'STAFF_IDS', 'ADMIN_IDS', 'TRIAL_MOD_IDS']) {
  if (get(old)) problems.push(`${old} is no longer used. Delete it and add the user IDs to src/config.ts`);
}
for (const id of Object.values(team).flat()) if (!/^\d{17,20}$/.test(id)) problems.push(`src/config.ts: "${id}" is not a user ID`);
if (problems.length) {
  console.error(`Fix these in your .env file:\n - ${problems.join('\n - ')}`);
  process.exit(1);
}

// Saves to this file and applies straight away. Only digits ever get written into it.
function rewrite(change: (source: string) => string): void {
  const file = new URL('./config.ts', import.meta.url);
  writeFileSync(file, change(readFileSync(file, 'utf8')));
}
export function addToTeam(rank: Rank, id: string): void {
  if (!/^\d{17,20}$/.test(id)) throw new Error('Not a user ID');
  rewrite((source) => source.replace(new RegExp(`^(  ${rank}: \\[)`, 'm'), `$1\n    '${id}',`));
  team[rank].push(id);
}
export function removeFromTeam(id: string): boolean {
  const ranks = (Object.keys(team) as Rank[]).filter((rank) => team[rank].includes(id));
  if (!ranks.length) return false;
  rewrite((source) => source.replace(/^export const team = \{[\s\S]*?^\};/m, (block) => block.replace(new RegExp(`\\s*(['"\`])${id}\\1,?`, 'g'), '')));
  for (const rank of ranks) team[rank] = team[rank].filter((other) => other !== id);
  return true;
}
