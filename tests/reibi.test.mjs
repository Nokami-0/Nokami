import assert from 'node:assert/strict';
import test from 'node:test';
import {feedDarkChakra, reibi} from '../module/reibi.mjs';

test('Reibi gains Dark Chakra once per round and respects the pool cap', async () => {
 const system = 'shini-no-sho-altered';
 const {actor} = reibi(system);
 actor.uuid = 'Actor.reibi';
 actor.getFlag = (scope, key) => actor.flags[scope][key];
 actor.update = async changes => {
  actor.system.energias.chakra.value = changes['system.energias.chakra.value'];
  actor.flags[system].reibiDarkChakraRound = changes[`flags.${system}.reibiDarkChakraRound`];
 };
 actor.system.energias.chakra.value = 40;
 const combat = {id:'fight', started:true, round:1, combatant:{actor}};
 assert.equal(await feedDarkChakra(actor, 0, combat), 0);
 assert.equal(await feedDarkChakra(actor, 5, combat), 6);
 await assert.rejects(feedDarkChakra(actor, 1, combat), /already fed/);
 combat.round = 2;
 assert.equal(await feedDarkChakra(actor, 2, combat), 4);
 combat.round = 3;
 combat.combatant = {actor:{uuid:'Actor.other'}};
 await assert.rejects(feedDarkChakra(actor, 1, combat), /Reibi’s turn/);
 combat.combatant = {actor};
 assert.equal(await feedDarkChakra(actor, 5, combat), 2);
 assert.equal(actor.system.energias.chakra.value, 52);
});
