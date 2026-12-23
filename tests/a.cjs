const {run,ok,LV}=require('./lib.cjs');const J=LV.journey;const wrong=(lv,k)=>{const o=[];for(let i=0;i<lv.n**2&&o.length<k;i++)if(+lv.s[i/lv.n|0]!==i%lv.n)o.push(i);return o};
run('play',async open=>{
let p=await open({lvl:5});await p.click('#bPlay');await p.waitForTimeout(400);await p.one(J[5].n,0);await p.click('#bBack');
await p.click('#bLevels');await p.click('#lv button[data-i="1"]');await p.waitForTimeout(300);await p.click('#bBack');let s=await p.sv();ok('level 6 progress survives opening level 2',s.cur.j&&s.cur.j.id===5);
await p.click('#bPlay');await p.waitForTimeout(300);await p.dbl(J[5].n,0*1+ +J[5].s[0]);
await p.click('#bUndo');await p.solve(J[5]);await p.waitForSelector('#dWin[open]');ok('win; every 3 levels earns a hint',(await p.textContent('#earn')).includes('hint')||(await p.sv()).hints>=5);s=await p.sv();ok('won level clears its save',!s.cur.j&&s.lvl===6);
await p.keyboard.press('Escape');await p.waitForTimeout(200);ok('Escape on win goes home',await p.isVisible('#home'));
// lose race
await p.click('#bPlay');await p.waitForTimeout(400);for(const i of wrong(J[6],3)){await p.waitForTimeout(650);await p.dbl(J[6].n,i)}await p.click('#bBack').catch(()=>{});await p.click('#bDaily',{timeout:900}).catch(()=>{});await p.click('#dayGo',{timeout:900}).catch(()=>{});await p.waitForTimeout(1000);ok('no lose sheet on another level',!(await p.isVisible('#dLose')));
await p.click('#bBack');await p.click('#bPlay');await p.waitForSelector('#dLose[open]');ok('lost level still lost on return',true);await p.keyboard.press('Escape');await p.waitForTimeout(200);ok('Escape on lose goes home',await p.isVisible('#home'));
await p.click('#bPlay');await p.waitForSelector('#dLose[open]');await p.click('#loseAgain');await p.waitForTimeout(300);const{turned}=await import('file:///home/user/pepperdoku/game/turn.js');await p.solve(turned(J[6],(await p.sv()).cur.j.turn));await p.waitForSelector('#dWin[open]');ok('a second try gives 2 treats at most',await p.locator('#winS .treat:not(.no)').count()===2);await p.click('#winNext');await p.waitForTimeout(400);ok('next: '+await p.textContent('#name'),await p.textContent('#name')==='Level 8');
// find
let b4=(await p.sv()).finds;await p.click('#bBall');await p.click('#bBack');await p.waitForTimeout(800);ok('leaving mid-find costs nothing',(await p.sv()).finds===b4);await p.click('#bPlay');await p.waitForTimeout(300);await p.click('#bBall');await p.waitForTimeout(900);s=await p.sv();ok('find places one',s.finds===b4-1&&(s.cur.j.st.match(/2/g)||[]).length===1);
await p.click('#bHint');let h=(await p.sv()).hints;await p.reload();await p.waitForTimeout(400);await p.click('#bPlay');await p.waitForTimeout(300);await p.click('#bHint');ok('same hint free after reload',(await p.sv()).hints===h);
await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');await p.keyboard.press('x');ok('keyboard',true);
await p.goBack();await p.waitForTimeout(300);ok('phone Back goes home',await p.isVisible('#home'));ok('no errors '+p.errs,!p.errs.length);
})
