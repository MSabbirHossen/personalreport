import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { en } from '../i18n/resources/en.js';

const SRC = join(import.meta.dirname, '..');

const source = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/^(tests|i18n)/.test(file))
  .map((file) => readFileSync(join(SRC, file), 'utf8'))
  .join('\n');

const known = Object.entries(en).flatMap(([section, entries]) => Object.keys(entries).map((key) => `${section}.${key}`));
const sections = Object.keys(en).join('|');

// Keys built from a variable, such as t(`roles.${role}`)
const dynamic = [...source.matchAll(new RegExp('`((?:' + sections + ')\\.)\\$\\{[^}]+\\}(\\w*)`', 'g'))].map(
  ([, start, end]) => new RegExp(`^${start.replace('.', '\\.')}\\w+${end}$`)
);

test('every translation key used in the app exists', () => {
  const used = [...source.matchAll(new RegExp(`'((?:${sections})\\.\\w+)'(?!:)`, 'g'))].map((match) => match[1]);
  assert.ok(used.length > 100, 'the pattern must keep finding keys');
  assert.deepEqual([...new Set(used)].filter((key) => !known.includes(key)), []);
});

test('no translation is left over from something that was removed', () => {
  assert.deepEqual(
    known.filter((key) => !source.includes(`'${key}'`) && !dynamic.some((pattern) => pattern.test(key))),
    []
  );
});
