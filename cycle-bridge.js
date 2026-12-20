/* Мост «Мой Цикл» -> FORME. Читает те же данные из localStorage и отдаёт фазу цикла.
   Подключение: <script src="cycle-bridge.js"></script>, затем CycleBridge.get() */
(function(){
const DAY=864e5,KEY="cycleCalendarV2",XK="cycleExtraV1";
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const dn=s=>{const[a,b,c]=s.split("-").map(Number);return Date.UTC(a,b-1,c)/DAY};
const todayN=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY};

const REC={
 mens:{name:"Менструальная фаза",short:"Менструальная",desc:"Организм восстанавливается, энергии обычно меньше. Хорошо идут мягкие нагрузки.",
  workouts:["Мягкая йога","Растяжка","Прогулки","Дыхательные практики"],intensity:1,intensityLabel:"низкая",energy:2,setsFactor:.7},
 foll:{name:"Фолликулярная фаза",short:"Фолликулярная",desc:"Растут энергия и настроение, организм быстро восстанавливается. Время пробовать новое.",
  workouts:["Силовые","Кардио","Пилатес","Танцы","Новые активности"],intensity:3,intensityLabel:"средняя-высокая",energy:4,setsFactor:1},
 ovul:{name:"Овуляторная фаза",short:"Овуляторная",desc:"Пик сил и выносливости. Можно работать на максимум, но следите за техникой и разминайтесь.",
  workouts:["Силовые","HIIT","Интенсивные нагрузки"],intensity:4,intensityLabel:"высокая",energy:5,setsFactor:1.2},
 lut:{name:"Лютеиновая фаза",short:"Лютеиновая",desc:"Энергия постепенно снижается, к концу фазы возможны усталость и ПМС. Берегите силы.",
  workouts:["Пилатес","Йога","Ходьба","Умеренные силовые"],intensity:2,intensityLabel:"умеренная",energy:3,setsFactor:.85},
 none:{name:"Нейтральный режим",short:"Без данных",desc:"Отметьте начало месячных в «Мой Цикл», и тренировки подстроятся под фазу.",
  workouts:["Силовые","Кардио","Йога"],intensity:2,intensityLabel:"средняя",energy:3,setsFactor:1}
};

function load(){
  let H=[],X={lh:[]};
  try{H=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
  try{X=Object.assign(X,JSON.parse(localStorage.getItem(XK))||{})}catch(e){}
  return{H,X};
}
function build(TODAY){
  const{H,X}=load();H.sort((a,b)=>dn(a.s)-dn(b.s));
  const M=[];
  H.forEach(x=>{const s=dn(x.s),l=+x.l||5,p=M[M.length-1];
    if(p&&s-p.s<15)p.iv.push([s,s+l-1]);else M.push({s,iv:[[s,s+l-1]]})});
  M.forEach(p=>{p.iv.sort((a,b)=>a[0]-b[0]);let cnt=0,end=-1e9;
    p.iv.forEach(([a,b])=>{if(b>end){cnt+=b-Math.max(a,end+1)+1;end=b}});p.l=Math.max(1,cnt)});
  const D=M.map(x=>x.s),cyc=[];for(let i=0;i<D.length-1;i++)cyc.push(D[i+1]-D[i]);
  const rc=cyc.slice(-6),pl=M.slice(-6).map(x=>x.l);
  const avg=rc.length?Math.round(mean(rc)):28,plen=Math.round(mean(pl.length?pl:[5]));
  const L=(X.lh||[]).map(dn).sort((a,b)=>a-b),obs={},lutObs=[];
  for(let i=0;i<D.length;i++){
    const end=i<D.length-1?D[i+1]:Infinity,ml=M[i].l;
    const t=L.find(t=>t>=D[i]+ml&&t<end&&t<D[i]+60);
    if(t!==undefined){const od=t+1-D[i]+1;obs[i]=od;if(i<D.length-1)lutObs.push(end-D[i]-od)}
  }
  const lut=lutObs.length?clamp(Math.round(mean(lutObs)),10,16):14;
  const last=D.length-1,exp=last>=0?D[last]+avg:0;
  const ST={D,M,avg,plen,obs,lut,delay:last>=0&&TODAY>exp?TODAY-exp:0,stale:last>=0&&TODAY-D[last]>avg+45};
  const ovOf=(len,ml)=>Math.max(len-ST.lut,ml+1);
  const marked=n=>H.some(x=>{const s=dn(x.s);return n>=s&&n<s+(+x.l||5)});
  function base(n){
    if(!D.length||n<D[0])return null;
    const L=D.length-1;if(ST.stale&&n>=D[L]+ST.avg)return null;
    let i=L;while(D[i]>n)i--;
    let st=D[i],ml=M[i].l,len,ov;
    if(i<L){len=D[i+1]-st;ov=obs[i]||ovOf(len,ml)}
    else{len=avg;const exp=st+len;
      if(ST.delay>0&&n>=exp&&n<=TODAY)return{cd:n-st+1,len,ov:ovOf(len,ml),ml,ph:"late",delay:n-exp+1};
      if(ST.delay>0&&n>TODAY){st=TODAY+1;ml=plen;ov=ovOf(len,ml)}
      else{const k=Math.floor((n-st)/len);if(k>0){st+=k*len;ml=plen;ov=ovOf(len,ml)}else ov=obs[L]||ovOf(len,ml)}}
    ov=Math.max(ov,ml+1);const cd=n-st+1;
    return{cd,len,ov,ml,ph:cd<=ml?"mens":cd<ov?"foll":cd===ov?"ovul":(cd>len-5?"late":"lut")};
  }
  return function(n){
    const i=base(n);if(!i)return null;const mk=marked(n);
    if(i.ph!=="mens"&&mk)i.ph="mens";else if(i.ph==="mens"&&!mk&&n<=TODAY)i.ph="foll";
    // 4 фазы для тренировок: овуляторная = от ov-1 до ov+2 (по реальной овуляции, а не по фиксированным дням)
    let p4=i.ph==="mens"?"mens":(i.cd>=i.ov-1&&i.cd<=i.ov+2)?"ovul":i.cd<i.ov-1?"foll":"lut";
    if(i.ph==="late"&&i.delay)p4="lut";
    return Object.assign(i,{phase:p4});
  };
}
/* CycleBridge.get(dateOrNull) -> {has, phase, day, len, late, delay, rec, ...} */
function get(date){
  const TODAY=todayN(),n=date?Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/DAY:TODAY;
  const i=build(TODAY)(n);
  if(!i)return{has:false,phase:"none",day:null,len:null,rec:REC.none,neutral:true};
  return{has:true,phase:i.phase,day:i.cd,len:i.len,rawPhase:i.ph,late:i.ph==="late"&&!i.delay,delay:i.delay||0,rec:REC[i.phase],neutral:false};
}
/* Подстройка числа подходов: CycleBridge.sets(4) -> 3 в менструальную, 5 в овуляторную */
function sets(base,date){const g=get(date);return Math.max(1,Math.round(base*g.rec.setsFactor))}
window.CycleBridge={get,sets,REC,onChange:cb=>{window.addEventListener("storage",e=>{if(e.key===KEY||e.key===XK)cb(get())});document.addEventListener("visibilitychange",()=>{if(!document.hidden)cb(get())})}};
})();
