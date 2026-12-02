import {scenarios} from './scenarios.js';
const el=id=>document.getElementById(id);
const show=(id,focus)=>{for(const panel of ['homeContent','scenarioMenu','scenarioIntro'])el(panel).hidden=panel!==id;el(focus)?.focus();};
const add=(parent,tag,cls,value)=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;parent.append(n);return n;};
let selectedCard=null, selectedScenario=null;
for(const s of scenarios){const card=add(el('scenarioGrid'),'button','scenario-card','');card.type='button';add(card,'span','scenario-year',s.date.slice(0,4));add(card,'span','scenario-title',s.title);add(card,'span','scenario-summary',s.summary);add(card,'span','scenario-tag',s.tag);card.addEventListener('click',()=>{selectedCard=card;selectedScenario=s;el('introDate').textContent=s.date.split('-').reverse().join('/');el('introTitle').textContent=s.title;el('introEra').textContent=s.era;el('introStory').replaceChildren();for(const line of s.story)add(el('introStory'),'p','',line);el('introChallenge').textContent=s.challenge;show('scenarioIntro','introTitle');});}
el('newGame').addEventListener('click',()=>show('scenarioMenu','scenarioHeading'));el('backHome').addEventListener('click',()=>show('homeContent','newGame'));el('introBack').addEventListener('click',()=>{show('scenarioMenu','scenarioHeading');selectedCard?.focus();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!el('worldScreen').hidden){el('worldExit').click();return;}if(!el('scenarioIntro').hidden)el('introBack').click();else if(!el('scenarioMenu').hidden)el('backHome').click();}});

let world=null, opening=false, generation=0;
el('beginScenario').addEventListener('click',async()=>{
 if(!selectedScenario||opening)return;
 opening=true;const id=++generation;
 el('startMenu').hidden=true;el('worldScreen').hidden=false;
 el('worldScenario').textContent=selectedScenario.title;
 el('worldDate').dateTime=selectedScenario.date;
 el('worldDate').textContent=selectedScenario.date.split('-').reverse().join('/');
 el('worldStatus').textContent='Cargando CesiumJS…';
 try{
  world=await import('../world/cesium-map.js');
  if(id===generation)await world.openWorld();
 }catch(error){if(id===generation){el('worldStatus').textContent='No se ha podido abrir el mapa: '+error.message;el('worldRetry').hidden=false;}}
 finally{if(id===generation)opening=false;}
});
el('worldExit').addEventListener('click',()=>{
 ++generation;opening=false;world?.closeWorld();
 el('worldScreen').hidden=true;el('startMenu').hidden=false;
 show('homeContent','newGame');
});
el('worldRetry').addEventListener('click',async()=>{
 if(opening)return;opening=true;const id=generation;
 try{world=await import('../world/cesium-map.js');if(id===generation)await world.openWorld();}
 catch(error){if(id===generation){el('worldStatus').textContent='Error: '+error.message;el('worldRetry').hidden=false;}}
 finally{if(id===generation)opening=false;}
});
