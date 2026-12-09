/* SPACE INVADERS */
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('selectstart',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());

const arcade=document.getElementById('arcade-screen');
const canvas=document.getElementById('game-canvas');
const ctx=canvas.getContext('2d');
const scoreText=document.getElementById('score');
const livesText=document.getElementById('lives');
const recordText=document.getElementById('record');
const killsText=document.getElementById('kills');
const levelText=document.getElementById('level');
const cycleText=document.getElementById('cycle');
const bossHud=document.getElementById('boss-hud');
const bossHealthFill=document.getElementById('boss-health-fill');
const bossHealthLabel=document.getElementById('boss-health-label');
const victoryScreen=document.getElementById('victory-screen');
const victoryScoreText=document.getElementById('victory-score');
const victoryKillsText=document.getElementById('victory-kills');
const victoryCycleText=document.getElementById('victory-cycle');
const victoryRecordText=document.getElementById('victory-record');

const soundFiles={
shot:'../suoni/sparo.mp3',
background:'../suoni/background.mp3',
enemyHit:'../suoni/colpito.mp3',
playerHit:'../suoni/dolore.mp3',
heal:'../suoni/cura.mp3',
super:'../suoni/super.mp3',
level:'../suoni/livello.mp3',
defeat:'../suoni/sconfitta.mp3',
boss:'../suoni/boss.mp3',
victory:'../suoni/vittoria.mp3'
};
const gameSounds={};
const failedSounds=new Set();
let musicEnabled=true;
const musicToggle=document.getElementById('music-toggle');
const pauseToggle=document.getElementById('pause-toggle');
Object.keys(soundFiles).forEach(name=>{
gameSounds[name]=new Audio(soundFiles[name]);
gameSounds[name].preload='none';
});
gameSounds.background.loop=true;
gameSounds.background.volume=.28;
gameSounds.boss.loop=true;
gameSounds.boss.volume=.35;
gameSounds.shot.volume=.3;
gameSounds.enemyHit.volume=.45;
gameSounds.playerHit.volume=.55;
gameSounds.heal.volume=.65;
gameSounds.super.volume=.5;
gameSounds.level.volume=.5;
gameSounds.defeat.volume=.55;
gameSounds.victory.volume=.6;
const enemyHitSounds=[gameSounds.enemyHit];
for(let i=0;i<3;i++){
const sound=new Audio(soundFiles.enemyHit);
sound.preload='none';
sound.volume=gameSounds.enemyHit.volume;
enemyHitSounds.push(sound);
}
let enemyHitSoundIndex=0;

function playGameSound(name){
if(failedSounds.has(name))return;
const sound=name==='enemyHit'?enemyHitSounds[enemyHitSoundIndex++%enemyHitSounds.length]:gameSounds[name];
if(name!=='background'&&name!=='boss')sound.currentTime=0;
sound.play().catch(error=>{
if(error.name==='AbortError')return;
if(!failedSounds.has(name)){
failedSounds.add(name);
console.warn('Audio non disponibile: '+soundFiles[name],error);
}
});
}

function stopGameSound(name){
gameSounds[name].pause();
gameSounds[name].currentTime=0;
}

function stopGameMusic(){
stopGameSound('background');
stopGameSound('boss');
}

function syncGameMusic(){
if(!musicEnabled||paused||!running){
stopGameMusic();
return;
}
const activeTrack=boss?'boss':'background';
stopGameSound(activeTrack==='boss'?'background':'boss');
if(gameSounds[activeTrack].paused)playGameSound(activeTrack);
}

function setMusicEnabled(enabled){
musicEnabled=enabled;
musicToggle.textContent=musicEnabled?'♫ MUSICA: ON':'♫ MUSICA: OFF';
musicToggle.setAttribute('aria-pressed',String(musicEnabled));
musicToggle.setAttribute('aria-label',musicEnabled?'Disattiva musica arcade':'Attiva musica arcade');
syncGameMusic();
}

function updatePauseButton(){
pauseToggle.textContent=paused?'▶ RIPRENDI':'⏸ PAUSA';
pauseToggle.setAttribute('aria-pressed',String(paused));
pauseToggle.setAttribute('aria-label',paused?'Riprendi il gioco':'Metti in pausa il gioco');
}

function toggleGamePause(){
if(paused){
paused=false;
running=true;
updatePauseButton();
syncGameMusic();
loop();
return;
}
if(!running)return;
paused=true;
running=false;
cancelAnimationFrame(animation);
keys={};
gameSounds.background.pause();
gameSounds.boss.pause();
updatePauseButton();
}

let score=0,lives=5,kills=0;
let record=Number(localStorage.getItem('m4record'))||0;
let running=false,paused=false,animation;
let keys={};
let player,bullets=[],enemies=[],enemyBullets=[],powerUps=[],boss=null;
let level=1,cycle=1,enemyDirection=1,lastShot=0,lastEnemyShot=0;
let rapidFireUntil=0,tripleShotUntil=0;
let godMode=false;
let arcadeSessionActive=false;

recordText.textContent=record;

const levelSettings={
1:{rows:4,cols:8,speed:.7,fireInterval:1050},
2:{rows:4,cols:9,speed:1,fireInterval:850},
3:{rows:5,cols:9,speed:1.2,fireInterval:700},
4:{rows:5,cols:10,speed:1.45,fireInterval:560}
};

function createEnemies(){
enemies=[];
const settings=levelSettings[level];
const spacing=(705-45)/(settings.cols-1);
const startX=(800-(settings.cols-1)*spacing-45)/2;
for(let row=0;row<settings.rows;row++){
for(let col=0;col<settings.cols;col++){
let type='scout';
if(level>=4&&row===0){
type='bomber';
}else if(level>=3&&row===0){
type='sniper';
}else if(level>=2&&row===0){
type='dart';
}
enemies.push({
x:startX+col*spacing,
y:48+row*48,
alive:true,
health:3,
type,
speed:settings.speed*(type==='dart'?1.65:type==='bomber'?1.15:1),
damagedUntil:0
});
}
}
}

function updateBossHud(){
if(!boss){
bossHud.style.display='none';
return;
}
bossHud.style.display='block';
bossHealthFill.style.width=(boss.health/boss.maxHealth*100)+'%';
const attackNames=['VENTAGLIO','MIRA','PIOGGIA'];
const attackText=boss.attackIndex!==undefined?' · '+attackNames[boss.attackIndex]: '';
bossHealthLabel.textContent='BOSS — '+boss.health+' / '+boss.maxHealth+' HP'+attackText;
}

function spawnLevel(){
bullets=[];
enemyBullets=[];
enemyDirection=1;
lastEnemyShot=Date.now();
if(level===5){
enemies=[];
const bossSpeed=1.15+(cycle-1)*.12;
boss={x:335,y:55,width:130,height:78,health:2500,maxHealth:2500,direction:1,speed:bossSpeed,damagedUntil:0,lastShot:Date.now()+900,nextHealAt:Date.now()+10000,nextPowerAt:Date.now()+7000,powerType:'triple',attackIndex:0,nextAttackAt:Date.now()+8000};
updateBossHud();
}else{
boss=null;
createEnemies();
updateBossHud();
}
syncGameMusic();
levelText.textContent=level;
cycleText.textContent=cycle;
}

function startGame(startImmediately=true){
running=false;
paused=false;
cancelAnimationFrame(animation);
keys={};
arcadeSessionActive=true;
score=0;
lives=5;
kills=0;
paused=false;
updatePauseButton();
victoryScreen.style.display='none';
stopGameSound('victory');
bullets=[];
enemyBullets=[];
powerUps=[];
enemyDirection=1;
level=1;
cycle=1;
rapidFireUntil=0;
tripleShotUntil=0;
lastShot=0;
player={x:375,y:450,damagedUntil:0,invulnerableUntil:0};
spawnLevel();
scoreText.textContent=score;
livesText.textContent=godMode?'∞':lives;
killsText.textContent=kills;
document.getElementById('game-over').style.display='none';
running=startImmediately;
cancelAnimationFrame(animation);
canvas.setAttribute('tabindex','0');
canvas.focus();
if(startImmediately)loop();
}

function resumeGame(){
running=true;
paused=false;
updatePauseButton();
cancelAnimationFrame(animation);
canvas.setAttribute('tabindex','0');
canvas.focus();
syncGameMusic();
loop();
}

function openGameMenu(){
running=false;
paused=false;
cancelAnimationFrame(animation);
keys={};
updatePauseButton();
document.getElementById('game-menu').style.display='flex';
stopGameMusic();
}

function closeGameMenu(){
document.getElementById('game-menu').style.display='none';
}

function drawPlayer(){
const now=Date.now();
if(now<player.invulnerableUntil&&Math.floor(now/90)%2===0)return;
const damaged=now<player.damagedUntil;
const shipColor=damaged?'#65e4ff':'#ff3158';
ctx.save();
ctx.shadowColor=shipColor;
ctx.shadowBlur=18;
const flame=ctx.createLinearGradient(0,player.y+13,0,player.y+33);
flame.addColorStop(0,'#fff6a0');
flame.addColorStop(.4,'#ff6a38');
flame.addColorStop(1,'#ff1744');
ctx.fillStyle=flame;
ctx.beginPath();
ctx.moveTo(player.x+15,player.y+13);
ctx.lineTo(player.x+22,player.y+34+Math.sin(now/45)*3);
ctx.lineTo(player.x+30,player.y+13);
ctx.closePath();
ctx.fill();
ctx.fillStyle=shipColor;
ctx.strokeStyle='#ffd5df';
ctx.lineWidth=1.5;
ctx.beginPath();
ctx.moveTo(player.x+22,player.y-13);
ctx.lineTo(player.x+29,player.y+2);
ctx.lineTo(player.x+44,player.y+14);
ctx.lineTo(player.x+34,player.y+15);
ctx.lineTo(player.x+30,player.y+21);
ctx.lineTo(player.x+14,player.y+21);
ctx.lineTo(player.x+10,player.y+15);
ctx.lineTo(player.x,player.y+14);
ctx.lineTo(player.x+15,player.y+2);
ctx.closePath();
ctx.fill();
ctx.stroke();
ctx.fillStyle='#baf7ff';
ctx.beginPath();
ctx.moveTo(player.x+22,player.y-7);
ctx.lineTo(player.x+27,player.y+5);
ctx.lineTo(player.x+17,player.y+5);
ctx.closePath();
ctx.fill();
ctx.restore();
}

function drawEnemy(e){
const damaged=Date.now()<e.damagedUntil;
const colors={scout:'#ff5268',dart:'#ffb347',sniper:'#bd78ff',bomber:'#55e6bd'};
const color=damaged?'#65e4ff':colors[e.type];
ctx.save();
ctx.fillStyle=color;
ctx.strokeStyle=damaged?'#d8fbff':'#ffe3eb';
ctx.lineWidth=1;
ctx.shadowColor=color;
ctx.shadowBlur=damaged?22:12;
ctx.beginPath();
if(e.type==='dart'){
ctx.moveTo(e.x+22,e.y);
ctx.lineTo(e.x+44,e.y+23);
ctx.lineTo(e.x+29,e.y+19);
ctx.lineTo(e.x+22,e.y+30);
ctx.lineTo(e.x+15,e.y+19);
ctx.lineTo(e.x,e.y+23);
}else if(e.type==='sniper'){
ctx.moveTo(e.x+22,e.y);
ctx.lineTo(e.x+42,e.y+14);
ctx.lineTo(e.x+32,e.y+29);
ctx.lineTo(e.x+12,e.y+29);
ctx.lineTo(e.x+2,e.y+14);
}else if(e.type==='bomber'){
ctx.moveTo(e.x+9,e.y+3);
ctx.lineTo(e.x+35,e.y+3);
ctx.lineTo(e.x+44,e.y+12);
ctx.lineTo(e.x+37,e.y+27);
ctx.lineTo(e.x+7,e.y+27);
ctx.lineTo(e.x,e.y+12);
}else{
ctx.moveTo(e.x+8,e.y+4);
ctx.lineTo(e.x+15,e.y);
ctx.lineTo(e.x+30,e.y);
ctx.lineTo(e.x+37,e.y+4);
ctx.lineTo(e.x+42,e.y+15);
ctx.lineTo(e.x+34,e.y+25);
ctx.lineTo(e.x+29,e.y+20);
ctx.lineTo(e.x+15,e.y+20);
ctx.lineTo(e.x+10,e.y+25);
ctx.lineTo(e.x+2,e.y+15);
}
ctx.closePath();
ctx.fill();
ctx.stroke();
ctx.fillStyle='#10101a';
ctx.shadowBlur=0;
ctx.fillRect(e.x+11,e.y+10,6,5);
ctx.fillRect(e.x+27,e.y+10,6,5);
ctx.fillStyle='#fff';
ctx.fillRect(e.x+13,e.y+11,2,2);
ctx.fillRect(e.x+29,e.y+11,2,2);
for(let i=0;i<e.health;i++){
ctx.fillStyle='#7fffd4';
ctx.fillRect(e.x+14+i*7,e.y+32,4,2);
}
ctx.restore();
}

function drawBoss(){
if(!boss)return;
const damaged=Date.now()<boss.damagedUntil;
const x=boss.x,y=boss.y;
ctx.save();
ctx.shadowColor=damaged?'#9df4ff':'#ff244f';
ctx.shadowBlur=damaged?28:24;
ctx.fillStyle=damaged?'#7cecff':'#67142f';
ctx.strokeStyle=damaged?'#e4fcff':'#ff8095';
ctx.lineWidth=2;
ctx.beginPath();
ctx.moveTo(x+65,y);
ctx.lineTo(x+83,y+10);
ctx.lineTo(x+124,y+4);
ctx.lineTo(x+112,y+28);
ctx.lineTo(x+130,y+49);
ctx.lineTo(x+93,y+45);
ctx.lineTo(x+81,y+70);
ctx.lineTo(x+65,y+61);
ctx.lineTo(x+49,y+70);
ctx.lineTo(x+37,y+45);
ctx.lineTo(x,y+49);
ctx.lineTo(x+18,y+28);
ctx.lineTo(x+6,y+4);
ctx.lineTo(x+47,y+10);
ctx.closePath();
ctx.fill();
ctx.stroke();
ctx.fillStyle='#fff1a8';
ctx.shadowColor='#ffea73';
ctx.shadowBlur=14;
ctx.fillRect(x+32,y+26,15,5);
ctx.fillRect(x+83,y+26,15,5);
ctx.fillStyle='#78f4ff';
ctx.beginPath();
ctx.arc(x+65,y+43,10+Math.sin(Date.now()/120)*2,0,Math.PI*2);
ctx.fill();
ctx.fillStyle='#fff';
ctx.beginPath();
ctx.arc(x+65,y+43,3,0,Math.PI*2);
ctx.fill();
ctx.restore();
}

function shoot(){
const now=Date.now();
const fireInterval=now<rapidFireUntil?90:250;
if(!running||now-lastShot<fireInterval)return;
const bulletVelocities=now<tripleShotUntil?[-2.2,0,2.2]:[0];
bulletVelocities.forEach(vx=>bullets.push({x:player.x+21,y:player.y,vx}));
lastShot=now;
playGameSound('shot');
}

function dropPowerUp(type,x,y){
powerUps.push({type,x,y});
}

function registerKill(enemy){
kills++;
killsText.textContent=kills;
if(kills%20===0){
dropPowerUp('triple',enemy.x+15,enemy.y);
}else if(Math.random()<0.05){
dropPowerUp('rapid',enemy.x+15,enemy.y);
}
}

function updateRecord(){
if(score>record){
record=score;
recordText.textContent=record;
localStorage.setItem('m4record',record);
}
}

function resetArcadeSession(){
updateRecord();
score=0;
kills=0;
lives=godMode?20:level===5?20:5;
level=1;
cycle=1;
bullets=[];
enemyBullets=[];
powerUps=[];
boss=null;
rapidFireUntil=0;
tripleShotUntil=0;
arcadeSessionActive=false;
scoreText.textContent=score;
killsText.textContent=kills;
livesText.textContent=godMode?'∞':lives;
levelText.textContent=level;
cycleText.textContent=cycle;
bossHud.style.display='none';
document.getElementByById('game-over').style.display='none';
victoryScreen.style.display='none';
}

function showVictoryScreen(){
running=false;
paused=false;
updatePauseButton();
cancelAnimationFrame(animation);
stopGameMusic();
playGameSound('victory');
updateRecord();
victoryScoreText.textContent=score;
victoryKillsText.textContent=kills;
victoryCycleText.textContent=cycle;
victoryRecordText.textContent=record;
victoryScreen.style.display='flex';
}

function continueAfterVictory(){
stopGameSound('victory');
victoryScreen.style.display='none';
level=1;
cycle++;
lives=5;
livesText.textContent=lives;
bullets=[];
enemyBullets=[];
powerUps=[];
boss=null;
enemyDirection=1;
rapidFireUntil=0;
tripleShotUntil=0;
player.invulnerableUntil=0;
player.damagedUntil=0;
paused=false;
updatePauseButton();
running=true;
spawnLevel();
loop();
}

function advanceLevel(){
player.invulnerableUntil=0;
player.damagedUntil=0;
if(level===5){
level=1;
cycle++;
}else{
playGameSound('level');
level++;
}
lives=level===5?20:5;
livesText.textContent=lives;
spawnLevel();
}

function fireEnemy(enemy){
const speed=3+level*.38+(cycle-1)*.12;
const x=enemy.x+22,y=enemy.y+27;
if(enemy.type==='sniper'){
const deltaX=player.x+22-x;
const deltaY=Math.max(80,player.y-y);
const vx=Math.max(-2.8,Math.min(2.8,deltaX/deltaY*speed));
enemyBullets.push({x,y,vx,vy:speed,color:'#d18aff'});
}else if(enemy.type==='bomber'){
[-1.5,0,1.5].forEach(offset=>enemyBullets.push({x,y,vx:offset,vy:speed,color:'#60f0c2'}));
}else{
enemyBullets.push({x,y,vx:0,vy:speed,color:enemy.type==='dart'?'#ffc365':'#ff5268'});
}
}

function updateBoss(now){
if(!boss)return;
if(now>=boss.nextHealAt){
dropPowerUp('heal',boss.x+boss.width/2-12,boss.y+boss.height);
boss.nextHealAt=now+10000;
}
if(now>=boss.nextPowerAt){
dropPowerUp(boss.powerType,boss.x+boss.width/2-12,boss.y+boss.height+35);
boss.powerType=boss.powerType==='triple'?'rapid':'triple';
boss.nextPowerAt=now+9000;
}
boss.x+=boss.direction*boss.speed;
if(boss.x<15||boss.x+boss.width>785)boss.direction*=-1;
if(now>=boss.nextAttackAt){
boss.attackIndex=(boss.attackIndex+1)%3;
boss.nextAttackAt=now+8000;
boss.lastShot=now+300;
updateBossHud();
}
if(now>=boss.lastShot){
const speed=3.7+(cycle-1)*.25;
const aim=Math.max(-1.6,Math.min(1.6,(player.x+22-(boss.x+boss.width/2))/130));
if(boss.attackIndex===0){
[-3,-1.5,1.5,3].forEach(offset=>enemyBullets.push({
x:boss.x+boss.width/2,
y:boss.y+boss.height-5,
vx:offset*.58,
vy:speed,
color:'#ff6a9c'
}));
boss.lastShot=now+Math.max(650,1050-(cycle-1)*70);
}else if(boss.attackIndex===1){
[-1.4,1.4].forEach(offset=>enemyBullets.push({
x:boss.x+boss.width/2,
y:boss.y+boss.height-5,
vx:aim+offset*.42,
vy:speed*1.12,
color:'#bd78ff'
}));
boss.lastShot=now+Math.max(380,650-(cycle-1)*45);
}else{
for(let lane=0;lane<7;lane++){
enemyBullets.push({
x:lane*115+30+(lane%2)*35,
y:boss.y+boss.height,
vx:lane%2===0?.35:-.35,
vy:speed*1.35,
color:'#60f0c2'
});
}
boss.lastShot=now+Math.max(500,820-(cycle-1)*55);
}
}
}

function update(){
if(keys.ArrowLeft||keys.a||keys.A)player.x-=5;
if(keys.ArrowRight||keys.d||keys.D)player.x+=5;
player.x=Math.max(0,Math.min(755,player.x));

shoot();
bullets.forEach(b=>{
b.y-=8;
b.x+=b.vx;
});
bullets=bullets.filter(b=>b.y>-20);
enemyBullets.forEach(b=>{
b.y+=b.vy;
b.x+=b.vx;
});
enemyBullets=enemyBullets.filter(b=>b.y<520&&b.x>-20&&b.x<820);
powerUps.forEach(powerUp=>powerUp.y+=2);
powerUps=powerUps.filter(powerUp=>powerUp.y<510);

if(enemies.some(e=>e.alive&&(enemyDirection>0?e.x+45>755:e.x<5))){
enemyDirection*=-1;
}
enemies.forEach(e=>{
if(e.alive)e.x+=enemyDirection*e.speed*(1+(cycle-1)*.18);
});

const now=Date.now();
if(!boss&&now-lastEnemyShot>Math.max(360,levelSettings[level].fireInterval-(cycle-1)*65)&&enemies.some(e=>e.alive)){
const alive=enemies.filter(e=>e.alive);
const enemy=alive[Math.floor(Math.random()*alive.length)];
fireEnemy(enemy);
lastEnemyShot=now;
}
updateBoss(now);

let bossDefeated=false;
bullets.forEach(b=>{
if(boss&&boss.health>0&&b.x>boss.x&&b.x<boss.x+boss.width&&b.y>boss.y&&b.y<boss.y+boss.height){
boss.health=Math.max(0,boss.health-10);
boss.damagedUntil=now+110;
b.y=-50;
playGameSound('enemyHit');
updateBossHud();
if(boss.health===0)bossDefeated=true;
return;
}
enemies.forEach(e=>{
if(e.alive&&b.x>e.x&&b.x<e.x+45&&b.y>e.y&&b.y<e.y+34){
e.health--;
e.damagedUntil=now+150;
b.y=-50;
playGameSound('enemyHit');
if(e.health<=0){
e.alive=false;
score+=10;
scoreText.textContent=score;
registerKill(e);
}
}
});
});

if(bossDefeated){
score+=1000;
scoreText.textContent=score;
registerKill({x:boss.x+50,y:boss.y+30});
showVictoryScreen();
return;
}

powerUps.forEach(powerUp=>{
if(powerUp.x<player.x+45&&powerUp.x+24>player.x&&powerUp.y<player.y+20&&powerUp.y+18>player.y){
if(powerUp.type==='heal'){
const maxLives=boss?20:5;
if(lives<maxLives){
lives++;
livesText.textContent=lives;
playGameSound('heal');
}
}else{
const expiresAt=Date.now()+5000;
playGameSound('super');
if(powerUp.type==='rapid'){
rapidFireUntil=expiresAt;
}else{
tripleShotUntil=expiresAt;
}
}
powerUp.y=600;
}
});
powerUps=powerUps.filter(powerUp=>powerUp.y<510);

enemyBullets.forEach(b=>{
if(b.x>player.x-4&&b.x<player.x+45&&b.y>player.y-8&&b.y<player.y+22){
b.y=600;
player.damagedUntil=Date.now()+220;
if(Date.now()>=player.invulnerableUntil){
player.invulnerableUntil=Date.now()+1000;
playGameSound('playerHit');
loseLife();
}
}
});

if(!godMode&&enemies.some(e=>e.alive&&e.y>player.y-10)){
endGame();
return;
}

if(!boss&&enemies.every(e=>!e.alive)){
score+=100;
scoreText.textContent=score;
advanceLevel();
}

updateRecord();
}

function loseLife(){
if(!running||godMode)return;
lives--;
livesText.textContent=lives;
if(lives<=0)endGame();
}

function draw(){
ctx.clearRect(0,0,800,500);
const now=Date.now();
for(let i=0;i<65;i++){
const x=(i*137)%800,y=(i*83)%500;
ctx.fillStyle='rgba(190,205,255,'+(.18+Math.abs(Math.sin(now/900+i))*.42)+')';
ctx.fillRect(x,y,i%7===0?2:1,i%7===0?2:1);
}
drawPlayer();
enemies.forEach(e=>{if(e.alive)drawEnemy(e)});
drawBoss();
ctx.save();
ctx.fillStyle='#e8faff';
ctx.shadowColor='#8defff';
ctx.shadowBlur=12;
bullets.forEach(b=>ctx.fillRect(b.x,b.y,4,13));
ctx.restore();
enemyBullets.forEach(b=>{
ctx.fillStyle=b.color||'#ff5268';
ctx.shadowColor=ctx.fillStyle;
ctx.shadowBlur=12;
ctx.fillRect(b.x,b.y,5,12);
});
ctx.shadowBlur=0;
powerUps.forEach(powerUp=>{
ctx.fillStyle=powerUp.type==='rapid'?'#00e5ff':powerUp.type==='heal'?'#43ff82':'#ffe600';
ctx.shadowColor=ctx.fillStyle;
ctx.shadowBlur=12;
ctx.fillRect(powerUp.x,powerUp.y,24,18);
ctx.fillStyle='#000';
ctx.font='bold 12px monospace';
ctx.fillText(powerUp.type==='rapid'?'R':powerUp.type==='heal'?'+':'3',powerUp.x+7,powerUp.y+13);
});
ctx.shadowBlur=0;
ctx.strokeStyle='#ff405955';
ctx.beginPath();
ctx.moveTo(0,485);
ctx.lineTo(800,485);
ctx.stroke();
}

function loop(){
if(!running)return;
update();
if(!running)return;
draw();
animation=requestAnimationFrame(loop);
}

function endGame(){
running=false;
paused=false;
updatePauseButton();
cancelAnimationFrame(animation);
stopGameMusic();
playGameSound('defeat');
document.getElementById('final-score').textContent='PUNTEGGIO: '+score;
document.getElementById('game-over').style.display='flex';
}

/* TASTIERA */
const levelDrawer=document.getElementById('level-drawer');
let secretCode='';

function openLevelDrawer(){
levelDrawer.classList.add('open');
levelDrawer.setAttribute('aria-hidden','false');
}

function closeLevelDrawer(){
levelDrawer.classList.remove('open');
levelDrawer.setAttribute('aria-hidden','true');
}

function instantDefeatRound(){
if(boss){
boss.health=0;
updateBossHud();
score+=1000;
scoreText.textContent=score;
registerKill({x:boss.x+50,y:boss.y+30});
showVictoryScreen();
return;
}
enemies.forEach(enemy=>{
if(enemy.alive){
enemy.alive=false;
enemy.health=0;
}
});
score+=100;
scoreText.textContent=score;
advanceLevel();
}

function playSelectedLevel(selectedLevel){
level=selectedLevel;
cycle=1;
lives=level===5?20:5;
if(godMode)livesText.textContent='∞';
else livesText.textContent=lives;
paused=false;
updatePauseButton();
bullets=[];
enemyBullets=[];
powerUps=[];
rapidFireUntil=0;
tripleShotUntil=0;
boss=null;
document.getElementById('game-over').style.display='none';
victoryScreen.style.display='none';
spawnLevel();
livesText.textContent=godMode?'∞':lives;
running=true;
cancelAnimationFrame(animation);
syncGameMusic();
loop();
closeLevelDrawer();
}

document.addEventListener('keydown',e=>{
if(/^\d$/.test(e.key)){
secretCode=(secretCode+e.key).slice(-6);
if(secretCode==='123123'){
secretCode='';
openLevelDrawer();
}
if(secretCode==='234234'){
secretCode='';
godMode=!godMode;
if(godMode){
livesText.textContent='∞';
if(player)player.invulnerableUntil=0;
}else{
lives=level===5?20:5;
livesText.textContent=lives;
}
}
if(secretCode==='345345'){
secretCode='';
instantDefeatRound();
}
}
if(!running)return;
if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
keys[e.key]=true;
});
document.addEventListener('keyup',e=>keys[e.key]=false);

/* TOUCH */
function holdButton(id,key){
const button=document.getElementById(id);
button.addEventListener('pointerdown',e=>{
e.preventDefault();
keys[key]=true;
button.setPointerCapture(e.pointerId);
});
['pointerup','pointercancel','lostpointercapture'].forEach(event=>{
button.addEventListener(event,()=>keys[key]=false);
});
}
holdButton('left-control','ArrowLeft');
holdButton('right-control','ArrowRight');

/* APERTURA E CHIUSURA */
const arcadeButton=document.getElementById('arcade-button');
if(arcadeButton){
arcadeButton.onclick=()=>{
arcade.style.display='flex';
if(window.parent===window)startGame(false);
};
}

musicToggle.onclick=()=>setMusicEnabled(!musicEnabled);
pauseToggle.onclick=toggleGamePause;
const spaceInvadersButton=document.getElementById('select-space-invaders');
if(spaceInvadersButton){
spaceInvadersButton.onclick=()=>{
closeGameMenu();
if(arcadeSessionActive)resumeGame();
else startGame(true);
};
}
const twiyButton=document.getElementById('select-twiy');
if(twiyButton){
twiyButton.onclick=()=>{
window.location.href='twiy.html';
};
}
document.getElementById('close-level-drawer').onclick=closeLevelDrawer;
document.querySelectorAll('.level-button').forEach(button=>{
button.onclick=()=>{
playSelectedLevel(Number(button.dataset.level));
};
});

function closeArcade(){
running=false;
paused=false;
resetArcadeSession();
updatePauseButton();
cancelAnimationFrame(animation);
stopGameMusic();
stopGameSound('victory');
arcade.style.display='none';
victoryScreen.style.display='none';
closeLevelDrawer();
keys={};
}

const continueButton=document.getElementById('continue-game');
if(continueButton)continueButton.onclick=continueAfterVictory;
const returnHomeButton=document.getElementById('return-home');
if(returnHomeButton){
returnHomeButton.onclick=()=>{
if(window.parent!==window){
window.parent.postMessage('M4_CLOSE_GAME','*');
}else{
closeArcade();
}
};
}

const restartButton=document.getElementById('restart-game');
if(restartButton)restartButton.onclick=startGame;
const homeButton=document.getElementById('home-game');
if(homeButton){
homeButton.onclick=()=>{
window.parent.postMessage('M4_CLOSE_GAME','*');
};
}

window.addEventListener('message',e=>{
if(e.data==='M4_START_GAME'){
openGameMenu();
canvas.setAttribute('tabindex','0');
}
if(e.data==='M4_CLOSE_GAME'){
running=false;
paused=false;
resetArcadeSession();
keys={};
cancelAnimationFrame(animation);
stopGameMusic();
stopGameSound('victory');
}
});

if(window.parent===window)openGameMenu();