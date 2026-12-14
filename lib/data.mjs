// Fetches everything the skin shows with a single GitHub GraphQL call, plus the
// avatar. GraphQL needs a token; in Actions the built-in GITHUB_TOKEN is enough.

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login name bio avatarUrl
    followers { totalCount }
    pullRequests { totalCount }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes { ... on Repository { name description stargazerCount primaryLanguage { name color } } }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        name description stargazerCount
        primaryLanguage { name color }
        languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }
    }
    recent: repositories(first: 6, ownerAffiliations: OWNER, privacy: PUBLIC,
                         orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        name
        defaultBranchRef { target { ... on Commit {
          history(first: 8) { nodes { messageHeadline committedDate author { user { login } } } }
        } } }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

async function gql(token, login) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'pixel-skin' },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub GraphQL failed: ${JSON.stringify(json.errors || json)}`);
  if (!json.data.user) throw new Error(`No GitHub user "${login}"`);
  return json.data.user;
}

async function avatarDataUri(url) {
  // GitHub resizes avatars server-side: s=24 gives us the low-res source that
  // gets blown up with nearest-neighbour scaling into the pixel portrait.
  const u = new URL(url);
  u.searchParams.set('s', '24');
  const res = await fetch(u, { headers: { 'User-Agent': 'pixel-skin' } });
  if (!res.ok) return null;
  const type = res.headers.get('content-type') || 'image/png';
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
}

export function streaks(days) {
  // `days` is chronological [{date, count}]. Today may not be over yet, so a
  // zero today doesn't break the current streak.
  let best = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  let i = days.length - 1, current = 0;
  if (i >= 0 && days[i].count === 0) i--;
  while (i >= 0 && days[i].count > 0) { current++; i--; }
  return { best, current };
}

export async function fetchProfile(login, token) {
  const u = await gql(token, login);
  const repos = u.repositories.nodes;

  // One book per language: total bytes across all repos decides the order.
  const langs = new Map();
  for (const r of repos) for (const e of r.languages.edges) {
    const l = langs.get(e.node.name) || { name: e.node.name, color: e.node.color || '#8b949e', size: 0 };
    l.size += e.size;
    langs.set(e.node.name, l);
  }

  const commits = [];
  for (const r of u.recent.nodes) {
    for (const c of r.defaultBranchRef?.target?.history?.nodes || []) {
      if (c.author?.user?.login?.toLowerCase() !== login.toLowerCase()) continue;
      commits.push({ repo: r.name, message: c.messageHeadline, date: c.committedDate });
    }
  }
  commits.sort((a, b) => b.date.localeCompare(a.date));

  const pinned = u.pinnedItems.nodes.filter((n) => n.name);
  const projects = (pinned.length ? pinned : repos).slice(0, 4).map((r) => ({
    name: r.name,
    description: r.description,
    stars: r.stargazerCount,
    language: r.primaryLanguage,
  }));

  const days = u.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }));

  return {
    login: u.login,
    name: u.name || u.login,
    bio: u.bio,
    avatar: await avatarDataUri(u.avatarUrl).catch(() => null),
    followers: u.followers.totalCount,
    repoCount: u.repositories.totalCount,
    stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
    pullRequests: u.pullRequests.totalCount,
    commitCount: u.contributionsCollection.totalCommitContributions,
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
    commits: commits.slice(0, 12),
    projects,
    days,
    ...streaks(days),
  };
}
