import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CHATS, PROFILES, PROJECTS } from '../components/developer/developerData.js';
import { TEXT } from '../components/developer/developerText.js';
import { NAVIGATION_ITEMS, canAccessNavigationItem } from '../config/navigation.js';
import { en } from '../i18n/resources/en.js';
import { bn } from '../i18n/resources/bn.js';
import { ar } from '../i18n/resources/ar.js';

describe('Developer & Community Hub Verification Tests', () => {
  test('contacts, profiles and projects are all listed', () => {
    assert.deepEqual(CHATS.map((c) => c.id), ['whatsapp', 'telegram', 'email']);
    assert.deepEqual(PROFILES.map((p) => p.id), ['portfolio', 'github', 'linkedin', 'youtube', 'facebook', 'instagram']);
    assert.deepEqual(PROJECTS.map((p) => p.id), ['bps-report', 'eta', 'life-os', 'part-time-coder']);
  });

  test('links are valid and projects open their live site', () => {
    for (const { link } of [...CHATS, ...PROFILES]) assert.match(link, /^(https:\/\/|mailto:\S+@)/);
    for (const { site } of PROJECTS) {
      assert.equal(new URL(site).protocol, 'https:');
      assert.notEqual(new URL(site).hostname, 'github.com');
    }
  });

  test('Developer translations are complete across English, Bengali, and Arabic', () => {
    for (const [lang, dict] of Object.entries({ en, bn, ar })) {
      assert.ok(dict.developer.pageTitle.trim(), `Missing page title in ${lang}`);
      assert.ok(dict.nav.developerInfo.trim(), `Missing nav label in ${lang}`);
      assert.deepEqual(Object.keys(TEXT[lang]!), Object.keys(TEXT.en!));
      for (const { id } of [...CHATS, ...PROFILES]) assert.ok(TEXT[lang]!.links[id], `${lang} ${id}`);
    }
  });

  test('Navigation item nav-developer is available in common menu to all roles', () => {
    const devItem = NAVIGATION_ITEMS.find((item) => item.id === 'nav-developer');
    assert.ok(devItem, 'nav-developer should exist in NAVIGATION_ITEMS');
    assert.equal(devItem.href, '/app/developer');
    assert.equal(devItem.group, 'common');

    // Any authenticated user should have access
    assert.ok(canAccessNavigationItem(['student'], devItem));
    assert.ok(canAccessNavigationItem(['supervisor'], devItem));
    assert.ok(canAccessNavigationItem(['org_admin'], devItem));
  });
});

