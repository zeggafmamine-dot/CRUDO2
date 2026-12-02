import {scenarios} from './scenarios.js';
const el=id=>document.getElementById(id);
const show=(id,focus)=>{for(const panel of ['homeContent','scenarioMenu','scenarioIntro'])el(panel).hidden=panel!==id;el(focus)?.focus();};
const add=(parent,tag,cls,value)=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;parent.append(n);return n;};
let selectedCard=null;
for(const s of scenarios){const card=add(el('scenarioGrid'),'button','scenario-card','');card.type='button';add(card,'span','scenario-year',s.date.slice(0,4));add(card,'span','scenario-title',s.title);add(card,'span','scenario-summary',s.summary);add(card,'span','scenario-tag',s.tag);card.addEventListener('click',()=>{selectedCard=card;el('introDate').textContent=s.date.split('-').reverse().join('/');el('introTitle').textContent=s.title;el('introEra').textContent=s.era;el('introStory').replaceChildren();for(const line of s.story)add(el('introStory'),'p','',line);el('introChallenge').textContent=s.challenge;show('scenarioIntro','introTitle');});}
el('newGame').addEventListener('click',()=>show('scenarioMenu','scenarioHeading'));el('backHome').addEventListener('click',()=>show('homeContent','newGame'));el('introBack').addEventListener('click',()=>{show('scenarioMenu','scenarioHeading');selectedCard?.focus();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!el('scenarioIntro').hidden)el('introBack').click();else if(!el('scenarioMenu').hidden)el('backHome').click();}});
