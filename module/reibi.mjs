const systemId = 'shini-no-sho-altered';
const feedFlag = 'reibiDarkChakraRound';
const feedingActors = new Set();

export function isReibi(actor) {
 return actor?.getFlag?.(systemId, 'bestiaryBoss') === 'reibi';
}

export async function feedDarkChakra(actor, sources, combat) {
 if (!Number.isSafeInteger(sources) || sources < 0) throw Error('Enter a whole number of nearby creatures.');
 if (!isReibi(actor) || !sources || feedingActors.has(actor.uuid)) return 0;
 const turn = combat?.started ? `${combat.id}:${combat.round}` : null;
 if (turn && combat.combatant?.actor?.uuid !== actor.uuid) throw Error('Feed during Reibi’s turn.');
 if (turn && actor.getFlag(systemId, feedFlag) === turn) throw Error('Reibi already fed this round.');
 const { value, max } = actor.system.energias.chakra;
 const gain = Math.max(0, Math.min(2 * sources, 6, max - value));
 if (!gain) return 0;

 const changes = { 'system.energias.chakra.value': value + gain };
 if (turn) changes[`flags.${systemId}.${feedFlag}`] = turn;
 feedingActors.add(actor.uuid);
 try {
  await actor.update(changes);
  return gain;
 } finally {
  feedingActors.delete(actor.uuid);
 }
}

export function assertReibiAlive(actor) {
 if (!isReibi(actor)) throw Error('Only Reibi can use this regeneration.');
 if (actor.system.energias.vitalidade.value <= -21) throw Error('Reibi cannot regenerate after death.');
}

export async function regenerateReibi(actor, spend, regrowLimb = false) {
 assertReibiAlive(actor);
 const { chakra, vitalidade } = actor.system.energias;
 const cost = regrowLimb ? 6 : spend;
 if (!Number.isSafeInteger(cost) || cost < 1 || cost > chakra.value) {
  throw Error('Enter a whole number within the available Dark Chakra.');
 }
 const healed = regrowLimb ? 0 : Math.max(0, Math.min(2 * cost, vitalidade.max - vitalidade.value));
 if (!healed && !regrowLimb) return { healed: 0, spent: 0 };
 const spent = regrowLimb ? cost : Math.ceil(healed / 2);
 const changes = { 'system.energias.chakra.value': chakra.value - spent };
 if (healed) changes['system.energias.vitalidade.value'] = vitalidade.value + healed;
 if (feedingActors.has(actor.uuid)) throw Error('Reibi’s resource update is already in progress.');
 feedingActors.add(actor.uuid);
 try {
  await actor.update(changes);
  return { healed, spent };
 } finally {
  feedingActors.delete(actor.uuid);
 }
}

export function reibi(systemId) {
 const attributes = { for: 15, des: 10, agi: 11, per: 12, vig: 16, int: 12, esp: 14 };
 return {
  folderName: 'Tailed Beasts',
  actor: {
   name: 'Reibi (Zero-Tails)',
   type: 'personagem',
   prototypeToken: { name: 'Reibi (Zero-Tails)', actorLink: false, disposition: -1, width: 3, height: 3 },
   flags: { [systemId]: { bestiaryBoss: 'reibi' } },
   system: {
    cabecalho: { nome: 'Reibi (Zero-Tails)', nc: 14, patente: 'False Bijū', filiacao: 'Tailed Beasts' },
    atributos: Object.fromEntries(Object.entries(attributes).map(([key, valor]) => [key, { valor }])),
    pericias: { rastrear: { pontos: 5 } },
    defesas: { dureza: 3 },
    energias: {
     tamanho: 'Huge', alcance: '3 m', deslocamento: { bonus: 6 },
     vitalidade: { value: 128, max: 128 }, chakra: { value: 52, max: 52 }
    },
    databook: { biografia: '<p>Standalone NC 14 boss based on the Reibi supplement. Dark Chakra is finite and can be drained. Negative Emotion Sensor detects hatred and murderous intent within 20 m, even through chakra concealment.</p><p>At the start of its turn, Reibi can regain 2 Dark Chakra per other creature within 20 m feeling intense fear, hatred, despair, or murderous intent, up to 6 per round and its normal pool maximum. Players decide what their characters feel; the GM adjudicates NPCs. Counting creatures does not drain them. Outside combat, apply at most once per narrative round.</p>' }
   },
   items: [
    { name: 'Dark Chakra Regeneration', type: 'aptidao', img: 'icons/svg/upgrade.svg', system: {
     gratuita: true,
     descricao: 'Innate boss trait. Immediately after taking damage, spend 1 Dark Chakra per 2 Vitality healed, rounded up, following the healing rate of the Hundred Healings Technique (Basic Book 4.1b, p. 232). The GM uses the sheet control after the damage is applied. If Reibi retrieves a severed part, it can reattach that part in one full round at no additional Dark Chakra cost. Retrieving the part takes its own time. If the part is unavailable, spend 6 Dark Chakra and one full round to regrow one limb or tendril. Resolve the injury removal manually. Limb regrowth is a Reibi-specific adaptation of the book’s full-round limb reattachment. This trait cannot revive Reibi after death.'
    }},

    { name: 'Coil Slam', type: 'equipamento', img: 'icons/svg/fist.svg', system: {
     quantidade: 1, equipped: true, weaponCategory: 'natural', weaponSize: 'medium',
     attackType: 'melee', damageType: 'bludgeoning', weaponDamage: 0,
     descricao: 'Standard Action. Natural melee attack, 3 m reach, 12 base bludgeoning damage before damage degree.'
    }},
    { name: 'Shadow Arms', type: 'poder', img: 'icons/svg/book.svg', system: {
     tipo: 'Dark Chakra', nivelUsado: 7, custoChakra: 7,
     descricao: 'Partial Action to activate, sustained. Follow the Chakra Arm attack rules. Deals 15 base damage before damage degree and destroys 2 Chakra on a hit.'
    }}
   ]
  }
 };
}
