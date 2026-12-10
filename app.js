'use strict';
const app=document.querySelector('#app'),info=document.querySelector('#info');
const course=Object.values(BOOKS).filter(b=>b.number).sort((a,b)=>a.number-b.number);
const modes=['跟读','点读','快读'], hints=['每句读完，留 3 秒给你跟读。','点哪一句，就听哪一句。','从选中句开始，连续读到最后。'];
const audio=new Audio();audio.preload='auto';
let current=null, index=0, mode=0, speed=Number(get('speed'))||1, playing=false, waiting=false, generation=0, timer=null, error='', resumeIndex=null;
function get(k){try{return localStorage.getItem('readalong-preview-'+k)}catch{return null}}
function put(k,v){try{localStorage.setItem('readalong-preview-'+k,v)}catch{}}
function el(tag,cls='',value=''){const e=document.createElement(tag);e.className=cls;e.textContent=value;return e}
function button(label,cls,run){const b=el('button',cls,label);b.type='button';b.onclick=run;return b}
function wide(label,cls,run){return button(label,'block '+cls,run)}
function nav(path){history.pushState({visited:true},'','#'+path);render()}
function back(){if(history.state?.visited)history.back();else{history.replaceState(null,'','#');render()}}
function save(){if(current?.number){put('last',current.id);put('index',index)}}
function openBook(b,pos=0){resumeIndex=pos;nav('read/'+b.id)}
function modal(title,children){document.querySelector('#infoTitle').textContent=title;document.querySelector('#infoBody').replaceChildren(...children);info.showModal()}
document.querySelector('#closeInfo').onclick=()=>info.close();
info.addEventListener('click',e=>{if(e.target===info){const p=info.getBoundingClientRect();if(e.clientX<p.left||e.clientX>p.right||e.clientY<p.top||e.clientY>p.bottom)info.close()}});
function header(home){const h=el('header',home?'':'inner');if(!home)h.append(button('‹ 返回','back',back));h.append(el('span','',home?'小小跟读':'小小跟读  /  阅读室'));
 if(home){const link=el('a','download-link','下载安卓版');link.href='./download/';h.append(link)}
 app.append(h)}
function home(){
 header(true);app.append(el('h1','','儿童英语晨读'));
 const cols=el('div','columns'),card=el('section','card'),side=el('section','side'),actions=el('div','stack');
 const last=BOOKS[get('last')],b=last||course[0];
 card.append(el('div','eyebrow',b.stage+'  ·  第 '+b.number+' / '+course.length+' 篇'),el('h2','title',b.title),el('p','chinese',b.zhTitle));
 actions.append(wide(last?'继续晨读  ▶':'从第一篇开始  ▶','primary',()=>openBook(b,last?Number(get('index')):0)),wide('选择读物  ·  100 篇','pale',()=>nav('shelf/stage')));card.append(actions);
 side.append(el('h2','','我的课文'),wide('＋  导入课文照片','pale',()=>modal('导入课文照片',[el('p','','安卓版支持拍照或从相册选图，校对英文后生成领读音频。网页预览可直接试听内置读物。')])),el('p','hint','安卓版支持拍照或从相册导入自己的课文。'),el('h3','','学而思原书选读'),wide('打开学而思选读   ›','',()=>nav('samples')));
 cols.append(card,side);app.append(cols)
}
function sampleLink(text,url){const a=el('a','sample-link',text+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function samples(){
 header(false);app.append(el('h1','','学而思原书选读'));
 app.append(wide('Day 91 · 一名足球运动员   ›','entry',()=>openBook(BOOKS.demo)));
 let last='';
 for(const b of Object.values(BOOKS).filter(v=>v.sampleGroup)){
  if(b.sampleGroup!==last){last=b.sampleGroup;app.append(el('h2','sample-section',last))}
  const btn=button('','entry',()=>openBook(b));btn.append(el('span','',b.zhTitle+'   ›'),el('span','sub',b.sampleNote));app.append(btn)
 }
 app.append(el('h2','sample-section','更多公开样页'));
 for(const ref of SAMPLE_REFS){const row=el('div');row.append(sampleLink(ref.label,ref.url));app.append(row)}
}
function shelf(field,group){header(false);const key=field==='group'?'group':'stage';app.append(el('h1','',group||'选择读物'));
 if(!group){const tabs=el('div','row');for(const [type,label] of [['stage','按难度'],['group','按主题']])tabs.append(button(label,key===type?'on':'pale',()=>{history.replaceState(history.state,'','#shelf/'+type);render()}));app.append(tabs)}
 const list=el('div','groups');
 if(group){for(const b of course.filter(b=>b[key]===group)){const btn=button('','entry',()=>openBook(b));btn.append(el('span','',b.number+'  '+b.title),el('span','sub',b.zhTitle));list.append(btn)}}
 else {const counts=new Map();for(const b of course)counts.set(b[key],(counts.get(b[key])||0)+1);for(const [name,count] of counts)list.append(wide(name+'  ·  '+count+' 篇   ›','entry',()=>nav('shelf/'+key+'/'+encodeURIComponent(name))))}
 app.append(list)
}
function stop(){generation++;clearTimeout(timer);audio.onended=null;audio.onerror=null;audio.pause();playing=false;waiting=false;error=''}
function refresh(scroll=false){
 if(!current)return;
 document.querySelectorAll('.line').forEach((b,i)=>{b.classList.toggle('selected',i===index);b.setAttribute('aria-current',i===index?'true':'false')});
 document.querySelectorAll('[data-speed]').forEach(b=>{const on=Number(b.dataset.speed)===speed;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 document.querySelectorAll('[data-mode]').forEach(b=>{const on=Number(b.dataset.mode)===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 document.querySelector('#hint').textContent=hints[mode];
 document.querySelector('#status').textContent=(index+1)+' / '+current.lines.length+'　'+(error|| (waiting?'轮到你跟读':playing?'正在领读':'准备好了'));
 document.querySelector('#play').textContent=playing?'停止播放':mode===1?'▶  朗读选中句':'▶  开始'+modes[mode];
 if(scroll)document.querySelector('.line.selected')?.scrollIntoView({block:'nearest'})
}
function play(){
 stop();const token=generation;playing=true;save();refresh(true);
 function failed(){if(token!==generation)return;stop();error='录音未能加载，点击下方按钮重试';refresh()}
 audio.onerror=failed;const file=current.id+'/'+index+'.mp3';
 audio.src=typeof AUDIO_FILES!=='undefined'?AUDIO_FILES[file]:'./audio/'+file;audio.playbackRate=speed;
 audio.onended=()=>{if(token!==generation)return;if(mode===1){stop();refresh();return}
  function next(){if(token!==generation)return;if(index+1>=current.lines.length){stop();index=0;save();refresh();return}index++;play()}
  if(mode===0){waiting=true;refresh();timer=setTimeout(next,3000)}else next()
 };audio.play().catch(failed)
}
function source(b){const parts=[el('p','',b.originalTitle||b.title),el('p','',b.author||'')];
 for(const [label,url] of [['查看原作',b.source],['查看开放授权',b.license]]){if(!url)continue;const p=el('p'),a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);parts.push(p)}
 parts.push(el('p','',b.adapted?'本篇为儿童晨读简写，附逐句中文和英语配音。':'本篇采用英文原文，附逐句中文和英语配音。'));modal('作品出处与授权',parts)
}
function reader(b){
 current=b;index=Math.max(0,Math.min(b.lines.length-1,(resumeIndex??(get('last')===b.id?Number(get('index')):0))||0));resumeIndex=null;save();
 app.className='reader';header(false);const grid=el('div','read-grid'),head=el('section','read-head'),pane=el('section','pane');
 head.append(el('div','eyebrow',b.number?b.stage+' · 第 '+b.number+' 篇':(b.sampleNote||'英语领读')),el('h1','title',b.title),el('p','chinese',b.zhTitle));
 if(b.sampleSource)head.append(sampleLink('查看公开样页',b.sampleSource));
 if(b.source)head.append(button('作品出处与授权','link',()=>source(b)));
 const tabs=el('div','row tabs');modes.forEach((label,i)=>{const btn=button(label,'',()=>{stop();mode=i;refresh()});btn.dataset.mode=i;tabs.append(btn)});
 const hint=el('p','hint space');hint.id='hint';const speeds=el('div','row speed');speeds.append(el('span','','语速'));
 for(const v of [.7,1,1.5]){const btn=button(v+'×','',()=>{speed=v;put('speed',speed);audio.playbackRate=v;refresh()});btn.dataset.speed=v;speeds.append(btn)}
 const lines=el('div','lines');b.lines.forEach((en,i)=>{const btn=button('','line',()=>{index=i;play()});btn.append(el('span','',en),el('span','sub',b.zh[i]));lines.append(btn)});
 pane.append(tabs,hint,speeds,lines);grid.append(head,pane);app.append(grid);
 const foot=el('div','foot'),status=el('p','status'),row=el('div','row'),toggle=button('','primary',()=>{if(playing){stop();refresh()}else play()});toggle.id='play';status.id='status';status.setAttribute('role','status');row.append(toggle);
 if(b.number&&b.number<course.length)row.append(button('下一篇  ›','pale next',()=>{resumeIndex=0;history.replaceState(history.state,'','#read/'+course[b.number].id);render()}));
 foot.append(status,row);app.append(foot);refresh(true)
}
function render(){stop();current=null;app.replaceChildren();app.className='';window.scrollTo(0,0);const [view,id,name]=location.hash.slice(1).split('/');if(view==='read'&&BOOKS[id])reader(BOOKS[id]);else if(view==='samples')samples();else if(view==='shelf')shelf(id,name?decodeURIComponent(name):'');else home()}
window.addEventListener('popstate',render);
window.addEventListener('pagehide',()=>{stop();if(current)refresh()});
render();
