import { isMagenPower, loadMagenCatalog } from "./magen.js";
import { loadRestrictedPowerEntries, restrictedEntries } from "./restricted-powers.js";
import { loadRestrictedAbilityCatalog } from "./sns-compendiums.js";

/* Character-sheet browser for source-labeled clan/Hijutsu compendium entries. */
const SYS='shini-no-sho-altered';
const aptitudeCategories=[
 'Special Aptitudes','Technique Aptitudes','Combat Aptitudes',
 'Maneuver Aptitudes','General Aptitudes','Shinobi Aptitudes'
];

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export async function openSnsAbilityBrowser(actor, techniquesOnly=false, hijutsuOnly=false, owner=null){
 const packs=game.packs.filter(p=>p.metadata?.type==='Item'&&p.collection.startsWith('world.sns-')&&p.visible!==false);
 const entries=[];
 const indexedUids=new Set();
 const include=(meta,type)=>meta&&(!owner||owner===meta.owner)&&(
  hijutsuOnly ? type==='poder'&&['Clan','Hijutsu','Kekkei Genkai','Kinjutsu'].includes(meta.family) :
  !techniquesOnly||['Basic Jutsu','General Powers','Common Ninpou','Fuuinjutsu','Iryou Ninjutsu'].includes(meta.family)||meta.kind==='Techniques'
 );
 try {
  const bundled=await loadRestrictedAbilityCatalog();
  const supplement=owner==='Magen'?restrictedEntries({Magen:await loadMagenCatalog()}):
   owner||techniquesOnly||hijutsuOnly?[]:await loadRestrictedPowerEntries();
  const catalogMeta=new Map([
   ...bundled.map(doc=>[doc.flags[SYS].compendiumUid,doc.flags[SYS].hierarchy]),
   ...supplement.map(({key,doc})=>[key,doc.flags[SYS].hierarchy])
  ]);
  const bundledByUid=new Map(bundled.map(doc=>[doc.flags[SYS].compendiumUid,doc.flags[SYS]]));
  for(const pack of packs){
   const index=await pack.getIndex({fields:[`flags.${SYS}.hierarchy`,`flags.${SYS}.compendiumUid`,`flags.${SYS}.restrictedUid`,`flags.${SYS}.restrictedReference`,`flags.${SYS}.freeAptitudeChoice`]});
   for(const row of index){
    const flags=row.flags?.[SYS];
    const meta=catalogMeta.get(flags?.compendiumUid??flags?.restrictedUid)??flags?.hierarchy;
    if(!include(meta,row.type)||isMagenPower(row)||(owner==='Magen'&&flags.restrictedReference))continue;
    for(const uid of [flags.compendiumUid,flags.restrictedUid])if(uid)indexedUids.add(uid);
    entries.push({pack,id:row._id,name:row.name,meta,aptitudeUid:flags.restrictedUid,freeChoice:flags.freeAptitudeChoice??bundledByUid.get(flags.compendiumUid)?.freeAptitudeChoice});
   }
  }
  for(const doc of bundled){
   const flags=doc.flags[SYS];
   if(!indexedUids.has(flags.compendiumUid)&&include(flags.hierarchy,doc.type)){
    entries.push({doc,name:doc.name,meta:flags.hierarchy,freeChoice:flags.freeAptitudeChoice});
   }
  }
  if(!techniquesOnly&&!hijutsuOnly){
   for(const {doc,key} of supplement){
    if(doc.type==='poder'||doc.flags[SYS].restrictedReference||indexedUids.has(key))continue;
    doc.flags[SYS].restrictedUid=key;
    if(include(doc.flags[SYS].hierarchy,doc.type))entries.push({doc,name:doc.name,meta:doc.flags[SYS].hierarchy,aptitudeUid:key,freeChoice:doc.flags[SYS].freeAptitudeChoice});
   }
  }
 }catch(error){
  console.error('Shinobi ability catalog',error);
  ui.notifications.warn('Some Shinobi abilities could not be loaded. Check the console for details.');
 }
 if(!entries.length){ui.notifications.warn('No matching entries found. Rebuild the compendiums.');return;}
 const allGroups=!owner&&!hijutsuOnly&&!techniquesOnly;
 const aptitudeEntries=allGroups?entries.flatMap(entry=>{
  const {meta}=entry;
  if(meta.family==='Aptitudes')return aptitudeCategories.includes(meta.owner)?[entry]:[];
  const category=meta.kind==='Special Aptitudes'?'Special Aptitudes':
   entry.aptitudeUid==='Magen:prerequisite:deep-illusion'?'Technique Aptitudes':
   entry.aptitudeUid?.startsWith('Magen:prerequisite:')?'Shinobi Aptitudes':null;
  if(category)return [{...entry,meta:{...meta,family:'Aptitudes',owner:category,restriction:meta.owner}}];
  return [];
 }):[];
 const families=[...new Set(entries.map(x=>x.meta.family))].sort();
 if(aptitudeEntries.length&&!families.includes('Aptitudes'))families.unshift('Aptitudes');
 const content=`<form class="sns-ability-browser"><p>Browse by source association. Adding an ability does not waive its prerequisites or purchase cost.</p>
 <div class="form-group"><label>Source</label><select name="family">${allGroups?'<option value="">All sources</option>':''}${families.map(f=>`<option>${esc(f)}</option>`).join('')}</select>${aptitudeEntries.length?'<button type="button" class="sns-show-aptitudes" style="width:auto">Aptitudes</button>':''}</div>
 <div class="form-group"><label>Source group / restriction</label><select name="owner"></select></div>
 <div class="form-group"><label>Ability type</label><select name="kind"><option value="">All types</option></select></div>
 <div class="form-group"><label>Level</label><select name="level"><option value="">All levels</option></select></div>
 <div class="form-group"><label>Search</label><input name="query" type="search" placeholder="Filter by name"></div>
 <div class="sns-ability-results" style="max-height:380px;overflow:auto;border:1px solid #777;padding:5px"></div></form>`;
 const dlg=new Dialog({title:`${owner==='Magen'?'Magen (Demonic Illusion)':'Shinobi Abilities'} — ${actor.name}`,content,buttons:{close:{label:'Close'}},render:html=>{
  const el=n=>html.find(`[name="${n}"]`);
  const familyEntries=()=>{
   const family=el('family').val();
   if(family==='Aptitudes'&&allGroups)return aptitudeEntries;
   return entries.filter(x=>!family||x.meta.family===family);
  };
  const selected=()=>familyEntries().filter(x=>!el('owner').val()||x.meta.owner===el('owner').val());
  const rebuildOwners=()=>{
   const isAptitudes=allGroups&&el('family').val()==='Aptitudes';
   const names=isAptitudes?aptitudeCategories:[...new Set(familyEntries().map(x=>x.meta.owner))].sort();
   el('owner').html((allGroups?`<option value="">${isAptitudes?'All aptitude categories':'All groups'}</option>`:'')+
    names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join(''));
   rebuildFilters();
  };
  const rebuildFilters=()=>{const filtered=selected();const kinds=[...new Set(filtered.map(x=>x.meta.kind))].sort();el('kind').html('<option value="">All types</option>'+kinds.map(k=>`<option>${esc(k)}</option>`).join(''));const levels=[...new Set(filtered.map(x=>x.meta.level||'Unspecified'))].sort((a,b)=>Number(a)-Number(b));el('level').html('<option value="">All levels</option>'+levels.map(k=>`<option value="${esc(k)}">${esc(k==='Unspecified'?'Level unspecified':`Level ${k}`)}</option>`).join(''));draw();};
  const draw=()=>{const q=el('query').val().toLowerCase().trim();const rows=selected().filter(x=>(!el('kind').val()||x.meta.kind===el('kind').val())&&(!el('level').val()||String(x.meta.level||'Unspecified')===el('level').val())&&(!q||`${x.name} ${x.meta.owner} ${x.meta.kind}`.toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
   html.find('.sns-ability-results').html(rows.length?rows.map((x,i)=>`<div style="display:flex;align-items:center;gap:8px;padding:4px;border-bottom:1px solid #888"><span style="flex:1">${esc(x.name)} <small>(${esc(x.meta.owner)}${x.meta.restriction&&x.meta.family==='Aptitudes'?` · ${esc(x.meta.restriction)}`:''} · ${esc(x.meta.kind)}, ${x.meta.level?'Level '+x.meta.level:'level unspecified'})</small></span><button type="button" class="sns-ability-add" data-row="${i}" style="width:auto">${x.freeChoice?"Buy (2 points)":"Add"}</button>${x.freeChoice?`<button type="button" class="sns-ability-add" data-row="${i}" data-free="true" style="width:auto">Add as free aptitude</button>`:""}</div>`).join(''):'No matching entries.');
   html.find('.sns-ability-add').off('click').on('click',async ev=>{const btn=$(ev.currentTarget);const x=rows[Number(btn.data('row'))];if(!x||!actor.isOwner)return ui.notifications.warn('You need Owner permission to add an ability.');btn.prop('disabled',true);
    try{const data=x.doc ? foundry.utils.deepClone(x.doc) : (await x.pack.getDocument(x.id))?.toObject();
     if(!data)throw Error('Item not found');
     const flags=data.flags?.[SYS];
     if(data.type==='aptidao'&&x.freeChoice){
      flags.freeAptitudeChoice=true;
      data.system.gratuita=ev.currentTarget.dataset.free==='true';
     }
     const existing=actor.items.some(i=>(isMagenPower(data)&&isMagenPower(i))||(flags?.restrictedUid?.startsWith('Magen:prerequisite:')&&i.type==='aptidao'&&i.name?.trim().toLowerCase()===data.name.toLowerCase())||['compendiumUid','restrictedUid'].some(key=>flags?.[key]&&i.getFlag(SYS,key)===flags[key]));
     if(existing){ui.notifications.warn('This exact compendium ability is already on the character.');return;}
     delete data._id;delete data.folder;
     await actor.createEmbeddedDocuments('Item',[data]);ui.notifications.info(`Added ${x.name} to ${actor.name}. Check prerequisites and costs.`);
    }catch(err){console.error(err);ui.notifications.error(`Unable to add ability: ${err.message}`);}finally{btn.prop('disabled',false);}
   });
  };
  html.find('.sns-show-aptitudes').on('click',()=>{
   el('family').val('Aptitudes');
   rebuildOwners();
  });
  el('family').on('change',rebuildOwners);el('owner').on('change',rebuildFilters);el('kind').on('change',draw);el('level').on('change',draw);el('query').on('input',draw);rebuildOwners();
 },default:'close',width:680});dlg.render(true);
}



