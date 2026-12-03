const BaseItemSheet = foundry.appv1?.sheets?.ItemSheet ?? globalThis.ItemSheet;
export class ShinobiItemSheet extends BaseItemSheet {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      classes: ["shinobi", "sheet", "item"], width: 520, height: 480,
      scrollY: [".window-content", ".sheet-body", ".sheet-body .tab"],
      // Ligação correta às abas
      tabs: [{ navSelector: ".tabs", contentSelector: ".sheet-body", initial: "caracteristicas" }]
    });
  }

  get template() { return `systems/shini-no-sho-altered/templates/item-sheet.hbs`; }

  async _updateObject(event, formData) {
    for (const field of ['system.powerPoints', 'system.purchasedLevel']) {
      if (formData[field] === '') formData[field] = null;
    }
    return super._updateObject(event, formData);
  }

  async getData(options) {
    const context = await super.getData(options);
    context.system = context.item.system;
    
    context.isPoder = context.item.type === "poder";
    context.isAptidao = context.item.type === "aptidao";
    context.canChooseFreeAptitude = context.isAptidao &&
      context.item.flags?.["shini-no-sho-altered"]?.freeAptitudeChoice === true;
    context.isEquipamento = context.item.type === "equipamento";
    context.isEquipment = context.isEquipamento;
    context.isElemento = context.item.type === "elemento";
    context.isElement = context.isElemento;
    
    context.improvisedWeapon = context.item.system.weaponCategory === "improvised";
    context.weaponCategories={none:'Non-weapon',natural:'Natural',simple:'Simple',martial:'Martial',improvised:'Improvised',special:'Special',firearm:'Firearms'};
    context.attackTypes={melee:'Melee (Strength)',ranged:'Ranged / Thrown (Dexterity)'};
    context.weaponSizes={light:'Light',medium:'Medium',long:'Long',heavy:'Heavy'};
    context.damageTypes={piercing:'Piercing',slashing:'Slashing',bludgeoning:'Bludgeoning',fire:'Fire',none:'Not applicable'};
    context.criticalRanges={'15-16':'15–16 (standard)','14-15-16':'14–16 (expanded)','—':'No critical'};
    return context;
  }
}
