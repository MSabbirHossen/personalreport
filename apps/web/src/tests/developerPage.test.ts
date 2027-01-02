import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CHATS, PROFILES, PROJECTS, messageLink, signed } from '../components/developer/developerData.js';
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

  test('a message keeps its lines and signs in both apps', () => {
    const message = 'সালাম & hello?\nSecond line';
    const whatsapp = new URL(messageLink('https://wa.me/880', 'Message from X', message));
    assert.equal(whatsapp.searchParams.get('text'), `Message from X\n\n${message}`);
    const email = new URL(messageLink('mailto:a@b.co', 'Message from X', message));
    assert.equal(email.pathname, 'a@b.co');
    assert.equal(email.searchParams.get('subject'), 'Message from X');
    assert.equal(email.searchParams.get('body'), message.replace('\n', '\r\n'));
  });

  test('a message is signed with the name, never with an email address', () => {
    assert.equal(signed(' Hello ', ' Amina '), 'Hello\n\n— Amina');
    assert.equal(signed(' Hello ', ''), 'Hello');
    assert.equal(signed('Hello', 'amina@example.com'), 'Hello');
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

