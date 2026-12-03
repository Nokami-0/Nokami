import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const systemId = 'shini-no-sho-altered';
globalThis.Hooks = { once() {}, on() {} };
globalThis.FormApplication = class {};
globalThis.foundry = { utils: { deepClone: structuredClone } };
globalThis.fetch = async path => ({
  ok: true,
  json: async () => JSON.parse(await readFile(new URL(
    '../' + path.replace(`systems/${systemId}/`, ''), import.meta.url
  ), 'utf8'))
});

const { loadRestrictedAbilityCatalog } = await import('../module/sns-compendiums.js');
const { openSnsAbilityBrowser } = await import('../module/sns-ability-browser.js');

test('bundled clan and Hijutsu powers are available before a compendium rebuild', async () => {
  const catalog = await loadRestrictedAbilityCatalog();
  const iburi = catalog.filter(item => item.flags[systemId].hierarchy.owner === 'Iburi');
  assert.deepEqual(iburi.map(item => item.type), ['poder', 'aptidao', 'elemento', 'elemento', 'elemento']);
  assert.match(iburi[0].name, /Iburiton/);
  assert.match(iburi[0].system.descricao, /Spirit 2, and Mist Body/);
  for (const name of ['Tenrō (Heavenly Prison)', 'Kikai Ninpou', 'Kumo Ninpou (Secret Web Release Technique)']) {
    assert.ok(catalog.some(item => item.type === 'poder' && item.name === name), name);
  }

  globalThis.game = { packs: [] };
  globalThis.ui = { notifications: { warn: message => assert.fail(message) } };
  let dialog;
  globalThis.Dialog = class {
    constructor(config) { dialog = config; }
    render() {}
  };
  await openSnsAbilityBrowser({ name: 'Test Actor' }, false, true);
  assert.match(dialog.content, /<option>Clan<\/option>/);
  assert.match(dialog.content, /<option>Hijutsu<\/option>/);
});

test('Magen opens its own picker with no world compendium', async () => {
  globalThis.game = { packs: [] };
  globalThis.ui = { notifications: { warn: message => assert.fail(message) } };
  let dialog;
  globalThis.Dialog = class {
    constructor(config) { dialog = config; }
    render() {}
  };
  await openSnsAbilityBrowser({ name: 'Test Actor' }, false, false, 'Magen');
  assert.match(dialog.title, /^Magen \(Demonic Illusion\)/);
  assert.match(dialog.content, /<option>Hijutsu<\/option>/);
  assert.doesNotMatch(dialog.content, /<option>Clan<\/option>/);
});

test('the bundled browser catalog includes clan aptitudes and limited abilities', async () => {
  const catalog = await loadRestrictedAbilityCatalog();
  const kind = name => catalog.find(item => item.name === name)?.flags[systemId].hierarchy.kind;
  assert.equal(kind('Beekeeper'), 'Limited Abilities');
  assert.equal(kind('Yellow Lightning'), 'Special Aptitudes');
  assert.equal(kind('Mist Body'), 'Aptitudes');
  assert.ok(catalog.filter(item => item.flags[systemId].hierarchy.kind === 'Limited Abilities').length > 20);
});
