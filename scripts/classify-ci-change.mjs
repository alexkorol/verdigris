// Keep the regular verify job and fall back to full CI on unknown provenance.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const git = (...args) => {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
};
const sha = s => /^[0-9a-f]{40}$/.test(s ?? '') && !/^0+$/.test(s);
export function classify(eventName, event) {
  const full = { lane: 'full' };
  const head = git('rev-parse', 'HEAD')?.trim();
  let base;
  if (!sha(head)) return full;
  if (eventName === 'pull_request') {
    // The default PR checkout is a GitHub-generated merge of these exact parents.
    const parents = git('show', '-s', '--format=%P', head)?.trim().split(' ');
    const pr = event.pull_request;
    if (parents?.length !== 2 || parents[0] !== pr?.base?.sha || parents[1] !== pr?.head?.sha) return full;
    [base] = parents;
  } else if (eventName === 'push') {
    if (head !== event.after) return full;
    base = event.before;
  } else return full;
  if (!sha(base)) return full;
  const paths = git('diff', '--name-only', '--no-renames', '-z', base, head, '--');
  if (paths !== 'README.md\0') return full;
  return { lane: 'readme', base, head };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let event = {};
  try { event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')); } catch {}
  const result = classify(process.env.GITHUB_EVENT_NAME, event);
  for (const key of ['lane', 'base', 'head']) if (result[key]) console.log(`${key}=${result[key]}`);
}
