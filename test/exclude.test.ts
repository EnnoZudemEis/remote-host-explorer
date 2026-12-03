import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addExclude, excludePatternFor, hasExclude, removeExclude } from '../src/config/exclude';
import { makeExcluder } from '../src/compare/glob';

test('excludePatternFor anchors the path and marks folders', () => {
  assert.equal(excludePatternFor('app/cache', true), '/app/cache/');
  assert.equal(excludePatternFor('/index.php', false), '/index.php');
  assert.equal(excludePatternFor('', true), undefined);
  assert.equal(excludePatternFor('../x', false), undefined);
  assert.equal(excludePatternFor('a,b.txt', false), undefined);
  assert.equal(excludePatternFor('a*.txt', false), undefined);
});

test('the generated patterns match exactly that path', () => {
  const file = makeExcluder([excludePatternFor('app/config.php', false)!]);
  assert.ok(file('app/config.php', 'config.php'));
  assert.ok(!file('other/app/config.php', 'config.php'));
  const dir = makeExcluder([excludePatternFor('app/cache', true)!]);
  assert.ok(dir('app/cache', 'cache'));
  assert.ok(!dir('cache', 'cache'));
});

test('addExclude does not duplicate, also across slash variants and comma lists', () => {
  assert.deepEqual(addExclude(['.git'], '/app/cache/'), ['.git', '/app/cache/']);
  assert.deepEqual(addExclude(['/app/cache/'], '/app/cache/'), ['/app/cache/']);
  assert.deepEqual(addExclude(['app/cache'], '/app/cache/'), ['app/cache']);
  assert.deepEqual(addExclude(['.git, /app/cache'], '/app/cache/'), ['.git, /app/cache']);
  assert.deepEqual(addExclude(undefined, '/x'), ['/x']);
  assert.ok(hasExclude(['/x/'], '/x'));
});

test('removeExclude removes the entry again', () => {
  assert.deepEqual(removeExclude(['.git', '/x/'], '/x/'), ['.git']);
});
