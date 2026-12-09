document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('selectstart',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());

let money=0;
let marketMultiplier=1;
let eventEnd=0;
let nextEventAt=Date.now()+60000;

const upgradeConfig={
precision:{base:25,step:1.42,increment:1},
press:{base:150,step:1.48,increment:5},
resonance:{base:900,step:1.65,multiply:2},
accountant:{base:50,step:1.45,perSecond:1},
chain:{base:400,step:1.5,perSecond:8},
core:{base:2200,step:1.55,perSecond:40}
};

let levels=Object.fromEntries(Object.keys(upgradeConfig).map(name=>[name,0]));

try{
const saved=JSON.parse(localStorage.getItem('twiySave'));
if(saved&&Number.isFinite(saved.money))money=saved.money;
if(saved&&saved.levels)Object.assign(levels,saved.levels);
}catch(error){}

const moneyText=document.getElementById('money');
const moneyButton=document.getElementById('money-button');
const clickValueText=document.getElementById('click-value');
const incomeRateText=document.getElementById('income-rate');
const clickRateText=document.getElementById('click-rate');
const marketEvent=document.getElementById('market-event');
const eventStatus=document.getElementById('event-status');
const shopPanel=document.querySelector('.shop-panel');

function formatMoney(value){
if(value<1000)return Math.floor(value).toLocaleString('it-IT');
if(value<1000000)return (value/1000).toFixed(value<100000?1:0)+'k';
if(value<1000000000)return (value/1000000).toFixed(2)+'m';
return (value/1000000000).toFixed(2)+'b';
}

function getClickValue(){
let value=1+levels.precision*upgradeConfig.precision.increment+levels.press*upgradeConfig.press.increment;
value*=Math.pow(upgradeConfig.resonance.multiply,levels.resonance);
return value;
}

function getIncomePerSecond(){
return (levels.accountant*upgradeConfig.accountant.perSecond+levels.chain*upgradeConfig.chain.perSecond+levels.core*upgradeConfig.core.perSecond)*marketMultiplier;
}

function getUpgradeCost(name){
return Math.floor(upgradeConfig[name].base*Math.pow(upgradeConfig[name].step,levels[name]));
}

function saveGame(){
localStorage.setItem('twiySave',JSON.stringify({money,levels}));
}

function showToast(message){
const toast=document.createElement('div');
toast.className='toast';
toast.textContent=message;
document.getElementById('toast-layer').appendChild(toast);
requestAnimationFrame(()=>toast.classList.add('show'));
setTimeout(()=>{toast.classList.remove('show');setTimeout(()=>toast.remove(),250)},2200);
}

function createFloatingValue(value,x,y){
const floating=document.createElement('div');
floating.className='floating-value';
floating.textContent='+$'+formatMoney(value);
floating.style.left=(x-20)+'px';
floating.style.top=(y-15)+'px';
document.getElementById('floating-layer').appendChild(floating);
setTimeout(()=>floating.remove(),700);
}

function updateMilestone(){
const milestones=[
{name:'Primo conio',value:100},
{name:'Soldi sporchi',value:1000},
{name:'Padronanza locale',value:10000},
{name:'Magnate digitale',value:100000},
{name:'Il mondo è tuo',value:1000000}
];
const milestone=milestones.find(item=>money<item.value)||milestones[milestones.length-1];
const previousIndex=milestones.indexOf(milestone);
const previous=previousIndex>0?milestones[previousIndex-1].value:0;
document.getElementById('milestone-name').textContent=milestone.name+' — $'+formatMoney(milestone.value);
const progress=milestones.indexOf(milestone)===milestones.length-1&&money>=milestone.value?100:((money-previous)/(milestone.value-previous))*100;
document.getElementById('milestone-progress').style.width=Math.max(0,Math.min(100,progress))+'%';
}

function updateUI(){
const clickValue=getClickValue();
const income=getIncomePerSecond();
moneyText.textContent=formatMoney(money);
clickValueText.textContent='+'+formatMoney(clickValue);
clickRateText.textContent='$'+formatMoney(clickValue);
incomeRateText.textContent='$'+formatMoney(income)+'/s';

Object.keys(upgradeConfig).forEach(name=>{
const cost=getUpgradeCost(name);
const levelElement=document.getElementById(name+'-level');
const costElement=document.getElementById(name+'-cost');
const button=document.querySelector('[data-upgrade="'+name+'"]');
if(levelElement)levelElement.textContent=levels[name];
if(costElement)costElement.textContent='$'+formatMoney(cost);
if(button){
button.disabled=money<cost;
button.classList.toggle('afford',money>=cost);
}
});
updateMilestone();
}

moneyButton.addEventListener('pointerdown',event=>{
event.preventDefault();
const value=getClickValue()*marketMultiplier;
money+=value;
createFloatingValue(value,event.clientX,event.clientY);
moneyButton.classList.add('coin-pop');
setTimeout(()=>moneyButton.classList.remove('coin-pop'),90);
updateUI();
saveGame();
});

document.querySelectorAll('.buy-button').forEach(button=>{
button.addEventListener('click',()=>{
const name=button.dataset.upgrade;
const cost=getUpgradeCost(name);
if(money<cost)return;
money-=cost;
levels[name]++;
showToast('Potenziamento installato');
updateUI();
saveGame();
});
});

document.querySelectorAll('.shop-tab').forEach(tab=>{
tab.addEventListener('click',()=>{
document.querySelectorAll('.shop-tab').forEach(item=>item.classList.remove('active'));
document.querySelectorAll('.shop-category').forEach(item=>item.classList.remove('active'));
tab.classList.add('active');
document.getElementById(tab.dataset.tab+'-shop').classList.add('active');
});
});

document.getElementById('shop-toggle').addEventListener('click',()=>{
shopPanel.classList.toggle('open');
});

document.getElementById('mobile-shop-toggle').addEventListener('click',()=>{
shopPanel.classList.add('open');
});

setInterval(()=>{
const income=getIncomePerSecond();
if(income>0){
money+=income;
updateUI();
saveGame();
}
},1000);

setInterval(()=>{
const now=Date.now();
if(marketMultiplier===1&&now>=nextEventAt){
marketMultiplier=2;
eventEnd=now+15000;
marketEvent.classList.add('active');
eventStatus.textContent='SURPLUS ×2 — 15s';
showToast('Borsa digitale: guadagni doppi per 15 secondi!');
}
if(marketMultiplier===2&&now>=eventEnd){
marketMultiplier=1;
nextEventAt=now+60000+Math.random()*30000;
marketEvent.classList.remove('active');
eventStatus.textContent='IN ATTESA';
showToast('Il mercato è tornato alla normalità');
}
if(marketMultiplier===2){
eventStatus.textContent='SURPLUS ×2 — '+Math.max(1,Math.ceil((eventEnd-now)/1000))+'s';
}
updateUI();
},100);

document.getElementById('twiy-back').addEventListener('click',()=>{
saveGame();
window.location.href='arcade.html';
});

updateUI();
