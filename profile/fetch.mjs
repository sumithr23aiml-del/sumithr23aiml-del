import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUT_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(OUT_DIR, 'github.json');

const token = process.env.GITHUB_TOKEN?.trim();
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub API fetch (render will use sample data if no cached data exists).');
  process.exit(0);
}

const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
const username = config.username;

const QUERY = `
query($login: String!, $cursor: String) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      after: $cursor
      ownerAffiliations: OWNER
      privacy: PUBLIC
      isFork: false
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

let cursor = null;
let userSnapshot = null;
const allRepos = [];

do {
  const data = await graphql(QUERY, { login: username, cursor });
  const user = data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }
  if (!userSnapshot) {
    userSnapshot = user;
  }
  allRepos.push(...(user.repositories?.nodes ?? []));
  const pageInfo = user.repositories?.pageInfo;
  cursor = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
} while (cursor);

const contrib = userSnapshot.contributionsCollection;
const stars = allRepos.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);

const langMap = new Map();
for (const repo of allRepos) {
  for (const edge of repo.languages?.edges ?? []) {
    const name = edge.node?.name;
    if (!name) continue;
    const prev = langMap.get(name) ?? { name, color: edge.node.color ?? null, size: 0 };
    prev.size += edge.size ?? 0;
    if (!prev.color && edge.node.color) prev.color = edge.node.color;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

const payload = {
  fetchedAt: new Date().toISOString(),
  username,
  followers: userSnapshot.followers?.totalCount ?? 0,
  repos: userSnapshot.repositories?.totalCount ?? allRepos.length,
  stars,
  commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
  pullRequests: contrib.totalPullRequestContributions ?? 0,
  issues: contrib.totalIssueContributions ?? 0,
  calendar: contrib.contributionCalendar,
  languages,
};

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(`Saved GitHub profile data for ${username} to ${path.relative(ROOT, OUT_PATH)}`);
