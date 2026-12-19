import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('classify-ci-change.mjs', import.meta.url));
test('README lane is narrow; code, CI and unknown paths keep the full job', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'arpg-ci-scope-'));
  const g = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
  const write = (p, v) => writeFileSync(join(cwd, p), v);
  const commit = message => { g('add', '.'); g('commit', '-m', message); return g('rev-parse', 'HEAD'); };
  const run = (event, payload) => {
    // Keep the event fixture outside the Git worktree being checked.
    const eventDir = mkdtempSync(join(tmpdir(), 'arpg-ci-event-'));
    const p = join(eventDir, 'event.json');
    writeFileSync(p, JSON.stringify(payload));
    try {
      return execFileSync(process.execPath, [script], {
        cwd, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_EVENT_PATH: p },
      }).trim();
    } finally { rmSync(eventDir, {recursive:true}); }
  };
  try {
    g('init', '-b', 'master'); g('config', 'user.email', 'test@example.invalid'); g('config', 'user.name','Fixture');
    write('README.md','Start\n');
    const start = commit('root');
    g('checkout','-b','docs');
    write('README.md','Second\n');
    const docs = commit('README');
    assert.match(run('push', {before:start, after:docs}), /^lane=readme\n/);
    assert.equal(run('push', {before:'0'.repeat(40), after:docs}), 'lane=full');
    assert.equal(run('pull_request', {pull_request:{base:{sha:start},head:{sha:docs}}}), 'lane=full');
    g('checkout','master');
    g('merge','--no-ff','docs','-m','PR merge');
    const merge = g('rev-parse','HEAD');
    assert.match(run('pull_request', {pull_request:{base:{sha:start},head:{sha:docs}}}), /^lane=readme\n/);
    assert.equal(run('pull_request', {pull_request:{base:{sha:docs},head:{sha:start}}}), 'lane=full');
    write('README.md','Third\n'); write('app.js','runtime\n');
    const mixed = commit('runtime and readme');
    assert.equal(run('push', {before:merge, after:mixed}), 'lane=full');
    g('mv','README.md','OLD.md');
    const renamed = commit('rename');
    assert.equal(run('push', {before:mixed, after:renamed}), 'lane=full');
    assert.equal(run('workflow_dispatch', {}), 'lane=full');
  } finally { rmSync(cwd, {recursive:true}); }
});
