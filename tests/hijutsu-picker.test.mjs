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

test('Aptitudes opens six searchable category lists from bundled data', async () => {
  globalThis.game = { packs: [] };
  globalThis.ui = { notifications: { warn: message => assert.fail(message) } };
  let dialog;
  globalThis.Dialog = class {
    constructor(config) { dialog = config; }
    render() {}
  };
  await openSnsAbilityBrowser({name:'Test Actor'});
  assert.match(dialog.content, /class="sns-show-aptitudes"/);

  const elements = new Map();
  dialog.render({find(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        value: '', markup: '', events: {},
        val(value) { if (value === undefined) return this.value; this.value = value; return this; },
        html(markup) { this.markup = markup; return this; },
        on(event, listener) { this.events[event] = listener; return this; },
        off() { return this; }
      });
    }
    return elements.get(selector);
  }});
  elements.get('.sns-show-aptitudes').events.click();
  const categories = elements.get('[name="owner"]');
  for (const category of ['Special','Technique','Combat','Maneuver','General','Shinobi']) {
    assert.match(categories.markup, new RegExp(category+' Aptitudes'));
  }
  categories.val('Combat Aptitudes').events.change();
  assert.match(elements.get('.sns-ability-results').markup, /Ambidexterity/);
  const search = elements.get('[name="query"]');
  search.val('Iron Fist').events.input();
  assert.match(elements.get('.sns-ability-results').markup, /Add as free aptitude/);
  search.val('Ambidexterity').events.input();
  assert.doesNotMatch(elements.get('.sns-ability-results').markup, /Add as free aptitude/);
  search.val('').events.input();
  categories.val('Shinobi Aptitudes').events.change();
  assert.match(elements.get('.sns-ability-results').markup, /Fascinate/);
  categories.val('Special Aptitudes').events.change();
  assert.match(elements.get('.sns-ability-results').markup, /Yellow Lightning/);
});
