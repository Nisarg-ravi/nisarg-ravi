#!/usr/bin/env node
// Usage:
//   GITHUB_TOKEN=... node generate.mjs --user <login> [--out skin]
//   node generate.mjs --demo [--out skin]      # offline sample data
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fetchProfile, streaks } from './lib/data.mjs';
import { renderRoom, renderAbout, renderStats, renderProjects, renderActivity } from './lib/render.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const out = opt('out', 'skin');

function demo() {
  // Mirrors the profile this skin was reverse-engineered from.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const days = [];
  const end = new Date('2026-12-14T00:00:00Z');
  for (let i = 364; i >= 0; i--) {
    const d = new Date(end - i * 864e5);
    days.push({ date: d.toISOString().slice(0, 10), count: i > 3 && rand() < 0.2 ? 1 + Math.floor(rand() * 6) : 0 });
  }
  return {
    login: 'nisarg-ravi', name: 'Nisarg Ravi', bio: null, avatar: null,
    followers: 5, repoCount: 9, stars: 0, pullRequests: 15, commitCount: 102, contributions: 127,
    languages: [
      { name: 'Python', color: '#3572A5' }, { name: 'Jupyter Notebook', color: '#DA5B0B' },
      { name: 'Shell', color: '#89e051' }, { name: 'JavaScript', color: '#f1e05a' }, { name: 'HTML', color: '#e34c26' },
    ],
    commits: [
      ['SE_Lab', 'Add issue table and after-fix results'], ['neetcode-submissions', 'Add: minimum-stack - stack'],
      ['SE_Lab', 'Lab 7: fuzz testing with Hypothesis'], ['neetcode-submissions', 'Add: is-palindrome - two pointers'],
      ['neetcode-submissions', 'Add: is-palindrome - stack'], ['SE_Lab', 'Lab 6: branch coverage tests (pytest)'],
      ['SE_Lab', 'Lab 6: code coverage tests (statement)'], ['Raft-Lite', 'Leader election with randomized timeouts'],
    ].map(([repo, message]) => ({ repo, message })),
    projects: [
      { name: 'neetcode-submissions', description: 'My NeetCode.io problem submissions', stars: 0, language: { name: 'Python', color: '#3572A5' } },
      { name: 'SE_Lab', description: 'contains lab', stars: 0, language: { name: 'Python', color: '#3572A5' } },
      { name: 'Nisarg_Calc', description: null, stars: 0, language: { name: 'Python', color: '#3572A5' } },
      { name: 'Raft-Lite', description: null, stars: 0, language: { name: 'Python', color: '#3572A5' } },
    ],
    days, ...streaks(days),
  };
}

let profile;
if (args.includes('--demo')) profile = demo();
else {
  const user = opt('user', process.env.GITHUB_REPOSITORY_OWNER);
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!user || !token) {
    console.error('Need --user <login> and GITHUB_TOKEN (or run with --demo).');
    process.exit(1);
  }
  profile = await fetchProfile(user, token);
}

await mkdir(out, { recursive: true });
const files = {
  'room.svg': renderRoom(profile),
  'about.svg': renderAbout(profile),
  'stats.svg': renderStats(profile),
  'projects.svg': renderProjects(profile),
  'activity.svg': renderActivity(profile),
};
for (const [name, body] of Object.entries(files)) await writeFile(join(out, name), body);
console.log(`Wrote ${Object.keys(files).length} SVGs to ${out}/ for @${profile.login}`);
