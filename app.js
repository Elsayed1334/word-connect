(function(){
function el(i){return document.getElementById(i)}
var state={lvl:0,pts:0,hints:3,found:{}};
try{ var sv=JSON.parse(localStorage.getItem('wk_state')||'null'); if(sv&&typeof sv.lvl==='number') state=sv; }catch(e){}
function save(){ try{ localStorage.setItem('wk_state',JSON.stringify(state)); }catch(e){} }
var sel=[], selCells=[], L=null;

function level(){ return LEVELS[Math.min(state.lvl,LEVELS.length-1)] }
function render(){
  L=level();
  el('lvl').textContent=state.lvl+1;
  el('pts').textContent=state.pts;
  el('hints').textContent=state.hints;
  var wb=el('wordbar'); wb.innerHTML='';
  L.words.forEach(function(w,i){
    var d=document.createElement('span');
    d.className='wchip'+(state.found[w.w]?' found':'');
    d.textContent=w.w;
    wb.appendChild(d);
  });
  var b=el('board');
  b.style.gridTemplateColumns='repeat('+L.size+', minmax(0,1fr))';
  b.style.fontSize = L.size>=12 ? '13px' : L.size>=10 ? '16px' : '22px';
  b.innerHTML='';
  for(var r=0;r<L.size;r++){
    for(var c=0;c<L.size;c++){
      var d=document.createElement('div');
      d.className='cell'; d.dataset.r=r; d.dataset.c=c;
      d.textContent=L.grid[r][c];
      d.onclick=(function(rr,cc,node){ return function(){ tap(rr,cc,node) } })(r,c,d);
      b.appendChild(d);
    }
  }
  el('built').textContent='';
  sel=[]; selCells=[];
  el('msg').textContent='';
  paintFound();
}
function paintFound(){
  L.words.forEach(function(w){
    if(!state.found[w.w]) return;
    w.cells.forEach(function(rc){
      var n=document.querySelector('.cell[data-r="'+rc[0]+'"][data-c="'+rc[1]+'"]');
      if(n) n.classList.add('found');
    });
  });
}
function tap(r,c,node){
  var i=selCells.findIndex(function(x){return x[0]===r&&x[1]===c});
  if(i>-1){ // remove from that point
    selCells.splice(i); sel.splice(i);
  } else {
    if(sel.length>=8) return;
    selCells.push([r,c]); sel.push(L.grid[r][c]);
  }
  document.querySelectorAll('.cell').forEach(function(n){n.classList.remove('sel')});
  selCells.forEach(function(rc){
    var n=document.querySelector('.cell[data-r="'+rc[0]+'"][data-c="'+rc[1]+'"]');
    if(n) n.classList.add('sel');
  });
  el('built').textContent=sel.join('');
  check();
}
function check(){
  if(sel.length<3) return;
  var word=sel.join('');
  var rev=sel.slice().reverse().join('');
  var hit=L.words.filter(function(w){ return !state.found[w.w] && (w.w===word||w.w===rev) })[0];
  if(!hit) return;
  state.found[hit.w]=1;
  state.pts+=10;
  save();
  el('msg').textContent='كلمة صحيحة: '+hit.w+' +10';
  render();
  var left=L.words.filter(function(w){return !state.found[w.w]});
  if(!left.length) setTimeout(win,450);
}
function win(){
  var last = state.lvl>=LEVELS.length-1;
  el('wt').textContent = last ? 'خلصت كل المستويات! 🏆' : 'خلصت المستوى '+(state.lvl+1)+'!';
  el('ws').textContent = last ? 'نقاطك: '+state.pts+' — تقدر تعيد من الأول في أي وقت.' : 'نقاطك: '+state.pts+' — يلا للمستوى اللي بعده.';
  el('nextLvl').textContent = last ? 'أعد من الأول' : 'المستوى اللي بعده ⬅';
  el('win').classList.add('show');
}
el('nextLvl').onclick=function(){
  el('win').classList.remove('show');
  if(state.lvl>=LEVELS.length-1){ state.lvl=0; state.pts=0; state.hints=3; state.found={}; }
  else { state.lvl++; state.hints=3; state.found={}; }
  save(); render();
};
el('clearBtn').onclick=function(){ sel=[];selCells=[];el('built').textContent='';document.querySelectorAll('.cell').forEach(function(n){n.classList.remove('sel')}); };
el('undoBtn').onclick=function(){
  if(!selCells.length) return;
  selCells.pop(); sel.pop();
  document.querySelectorAll('.cell').forEach(function(n){n.classList.remove('sel')});
  selCells.forEach(function(rc){
    var n=document.querySelector('.cell[data-r="'+rc[0]+'"][data-c="'+rc[1]+'"]');
    if(n) n.classList.add('sel');
  });
  el('built').textContent=sel.join('');
};
el('hintBtn').onclick=function(){
  if(state.hints<=0){ el('msg').textContent='مفيش تلميحات زيادة في المستوى ده'; return; }
  var left=L.words.filter(function(w){return !state.found[w.w]});
  if(!left.length) return;
  var w=left[0];
  state.hints--; state.pts=Math.max(0,state.pts-3); save();
  el('hints').textContent=state.hints; el('pts').textContent=state.pts;
  var rc=w.cells[0];
  var n=document.querySelector('.cell[data-r="'+rc[0]+'"][data-c="'+rc[1]+'"]');
  if(n){ n.classList.add('hint'); setTimeout(function(){n.classList.remove('hint')},3000); }
  el('msg').textContent='الكلمة فيها '+w.w.length+' حروف وبتبدأ من الحرف اللي بينوّر';
};
document.querySelectorAll('.tab').forEach(function(t){
  t.onclick=function(){
    document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});
    t.classList.add('active');
    document.querySelectorAll('.view').forEach(function(v){v.classList.remove('active')});
    el('view-'+(t.dataset.v==='support'?'support':'game')).classList.add('active');
    window.scrollTo({top:0,behavior:'smooth'});
  };
});
el('shareBtn').onclick=function(){
  var u=location.href,b=this;
  if(navigator.share){ navigator.share({title:'تحدي الحروف',url:u}).catch(function(){}); }
  else { navigator.clipboard.writeText(u); b.textContent='اتنسخ اللينك ✓'; setTimeout(function(){b.textContent='مشاركة اللعبة'},1800); }
};
document.querySelectorAll('.cp').forEach(function(b){ b.onclick=function(){ navigator.clipboard.writeText(b.dataset.v); b.textContent='تم ✓'; setTimeout(function(){b.textContent='نسخ'},1500); } });
/* عدّاد الزوار (محلي) */
try{
  var vk='wk_visits', vn=parseInt(localStorage.getItem(vk)||'0',10)+1;
  localStorage.setItem(vk,String(vn));
  var vEl=el('statVisits'); if(vEl) vEl.textContent=vn.toLocaleString('en-US');
}catch(e){}
render();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function(){}); }
})();
