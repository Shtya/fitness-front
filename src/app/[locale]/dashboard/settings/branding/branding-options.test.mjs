import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  PRESETS, TEXT_FIELDS, applyPreset, assetsFromPayload, brandingFromForm, contrastIssues, formErrors, formFromPayload, lockedReason, moveEntry, payloadFromForm,
} from './branding-options.mjs';

const root = new URL('../../../../../../', import.meta.url);
const mobile = new URL('../mobile/', root);
const skip = existsSync(mobile) ? false : 'the mobile project is not next to this one';
const read = url => readFileSync(url, 'utf8').replace(/\r\n/g, '\n');
const empty = () => ({ ...formFromPayload(null), appName: 'Gym' });

test('the preview runs the same theme engine as the mobile app', { skip }, () => {
  assert.equal(read(new URL('src/lib/tenant/brandTheme.mjs', root)), read(new URL('helpers/brandTheme.js', mobile)));
});

test('wording shown as the default is the wording in the mobile app', { skip }, () => {
  const paths = Object.fromEntries([...read(new URL('helpers/brandTexts.js', mobile)).matchAll(/^ {2}(\w+): '([\w.]+)'/gm)].map(m => [m[1], m[2]]));
  assert.deepEqual(TEXT_FIELDS.map(f => f[0]), Object.keys(paths));
  for (const [lang, index] of [['en', 5], ['ar', 6]]) {
    const dict = JSON.parse(read(new URL(`locales/${lang}.json`, mobile)));
    for (const field of TEXT_FIELDS) assert.equal(field[index], paths[field[0]].split('.').reduce((o, k) => o[k], dict), `${lang} ${field[0]}`);
  }
});

test('a payload from before this feature loads with defaults', () => {
  const form = formFromPayload({ branding: { appName: 'Gym', colors: { primary: '#112233' }, radius: { border: 4 } } });
  assert.equal(form.primaryColor, '#112233');
  assert.equal(form.borderRadius, 4);
  assert.equal(form.settings.colors.headerFrom, null);
  assert.equal(form.settings.navigation.tabs.length, 4);
  assert.deepEqual(formErrors(form), []);
  const body = payloadFromForm(form);
  assert.equal(body.tagline, null);
  assert.equal(body.settings.texts.ar.loginTitle, null);
});

test('every preset is valid, readable, and leaves identity, texts and navigation alone', () => {
  const form = empty();
  form.settings.texts.en.loginTitle = 'Hi';
  for (const p of PRESETS) {
    const next = applyPreset(form, p);
    assert.deepEqual(formErrors(next), [], p.id);
    assert.equal(next.appName, 'Gym');
    assert.equal(next.settings.texts.en.loginTitle, 'Hi');
    assert.deepEqual(next.settings.navigation, form.settings.navigation);
    for (const themeMode of ['light', 'dark']) assert.deepEqual(contrastIssues(brandingFromForm({ ...next, themeMode })), [], `${p.id} ${themeMode}`);
  }
});

test('poor contrast is reported, only for the modes clients can see', () => {
  const form = { ...empty(), ...PRESETS[0].flat, textPrimaryColor: '#eeeeee' };
  assert.deepEqual(contrastIssues(brandingFromForm(form)).map(i => i.id), ['text']);
  assert.deepEqual(contrastIssues(brandingFromForm({ ...form, themeMode: 'dark' })), []);
  assert.equal(contrastIssues(brandingFromForm({ ...form, themeMode: 'system' }))[0].mode, 'light');
});

test('input the server would reject is caught before saving', () => {
  const form = empty();
  form.appName = ' ';
  form.primaryColor = '#12';
  form.supportEmail = 'nope';
  form.settings.contact.whatsapp = 'call me';
  form.settings.contact.x = 'javascript:alert(1)';
  form.settings.colors.loadingBackground = 'red';
  assert.deepEqual(formErrors(form).map(e => `${e.section}.${e.key}`), [
    'identity.appName', 'colors.primaryColor', 'identity.loadingBackground', 'contact.supportEmail', 'contact.whatsapp', 'contact.x',
  ]);
  const good = empty();
  good.settings.contact.whatsapp = '+20 100 123 4567';
  good.settings.contact.instagram = 'instagram.com/gym';
  good.websiteUrl = 'https://gym.com/a';
  assert.deepEqual(formErrors(good), []);
});

test('uploaded images reach the preview with a full address', () => {
  const assets = assetsFromPayload({ branding: { logoLightUrl: '/uploads/branding/a.png' } });
  assert.equal(brandingFromForm(empty(), assets, 'https://api.test').logoLightUrl, 'https://api.test/uploads/branding/a.png');
});

test('navigation rules: profile always stays, two tabs at least, order can change', () => {
  const { tabs, menu } = empty().settings.navigation;
  assert.equal(lockedReason('menu', menu, 'MyProfile'), 'profile');
  assert.equal(lockedReason('tabs', tabs, 'Chat'), null);
  assert.equal(lockedReason('tabs', tabs.map((e, i) => ({ ...e, visible: i < 2 })), tabs[0].key), 'min');
  assert.deepEqual(moveEntry(tabs, 0, 1).map(e => e.key).slice(0, 2), [tabs[1].key, tabs[0].key]);
  assert.equal(moveEntry(tabs, 0, -1), tabs);
});
