// Refreshes src/data/lines.json: how many lines the author added and deleted on
// each day of the year. GitHub tells this only to the owner, so the script runs
// on the author's computer with their `gh` login. Most of the work is in private
// repositories: only totals per day are saved, never a name or a commit.
import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const HUGE = 5000; // a commit of more lines is an import or generated code, not writing
const DAY = 864e5;
const run = promisify(execFile);
const since = new Date(Date.now() - 372 * DAY).toISOString();

async function ask(query, variables) {
  const args = Object.entries(variables).flatMap(([name, value]) => (value ? ["-f", `${name}=${value}`] : []));
  for (let attempt = 1; ; attempt++) {
    try {
      const { stdout } = await run("gh", ["api", "graphql", "-f", `query=${query}`, ...args], { maxBuffer: 1e8 });
      return JSON.parse(stdout).data;
    } catch (error) {
      if (attempt === 4) throw new Error(`GitHub did not answer: ${String(error.stderr).slice(0, 200)}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
}

const repos = [];
let me;
for (let after = ""; after !== null; ) {
  const { viewer } = await ask(
    `query($after:String){viewer{id repositories(first:100,after:$after,affiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER],ownerAffiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER]){pageInfo{hasNextPage endCursor} nodes{id isFork pushedAt}}}}`,
    { after },
  );
  me = viewer.id;
  repos.push(...viewer.repositories.nodes.filter((repo) => !repo.isFork && repo.pushedAt > since));
  after = viewer.repositories.pageInfo.hasNextPage ? viewer.repositories.pageInfo.endCursor : null;
}

const days = new Map();
const seen = new Set(); // a commit may live in two repositories
const skipped = { merges: 0, huge: 0 };
async function read(repo) {
  for (let after = ""; after !== null; ) {
    const { node } = await ask(
      `query($repo:ID!,$me:ID!,$since:GitTimestamp!,$after:String){node(id:$repo){... on Repository{defaultBranchRef{target{... on Commit{history(first:100,after:$after,since:$since,author:{id:$me}){pageInfo{hasNextPage endCursor} nodes{oid authoredDate additions deletions parents{totalCount}}}}}}}}}`,
      { repo: repo.id, me, since, after },
    );
    const history = node.defaultBranchRef?.target.history;
    if (!history) return;
    for (const { oid, authoredDate, additions, deletions, parents } of history.nodes) {
      if (seen.has(oid)) continue;
      seen.add(oid);
      if (parents.totalCount > 1) skipped.merges++;
      else if (additions + deletions > HUGE) skipped.huge++;
      else {
        const date = authoredDate.slice(0, 10);
        const day = days.get(date) ?? [0, 0];
        days.set(date, [day[0] + additions, day[1] + deletions]);
      }
    }
    after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null;
  }
}
const queue = [...repos];
await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) await read(queue.pop()); }));

const until = new Date().toISOString().slice(0, 10);
const list = Array.from({ length: 364 }, (_, i) => days.get(new Date(Date.parse(until) - (363 - i) * DAY).toISOString().slice(0, 10)) ?? [0, 0]);
const snapshot = { until, added: list.map(([a]) => a).join(" "), deleted: list.map(([, d]) => d).join(" ") };
await writeFile(new URL("../src/data/lines.json", import.meta.url), `${JSON.stringify(snapshot, null, 2)}\n`);
const sum = (k) => list.reduce((total, day) => total + day[k], 0);
console.log(`${repos.length} repositories, ${seen.size} commits (left out: ${skipped.merges} merges, ${skipped.huge} huge ones): +${sum(0)} −${sum(1)}`);
