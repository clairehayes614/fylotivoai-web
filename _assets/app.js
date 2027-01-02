const $ = s => document.querySelector(s);
const links = [...document.querySelectorAll('.links a')];
const saved = $('#saved'), menu = $('#menu');
let stars = new Set();
try { stars = new Set(JSON.parse(localStorage.getItem('fylotivo-stars') || '[]')); } catch {}
function showMenu(open) {
  menu.hidden = !open;
  saved.setAttribute('aria-expanded', open);
  const items = links.filter(a => stars.has(a.hash)).map(a => Object.assign(a.cloneNode(true), {hidden:false}));
  if (!links.length) {
    for (const hash of stars) {
      if (!/^#[a-z-]+$/.test(hash)) continue;
      const a = document.createElement('a');
      a.href = 'explore.html'+hash;
      a.textContent = hash.slice(1).replaceAll('-', ' ').replace(/\b\w/g,c=>c.toUpperCase()).replace(/Json|Url/,s=>s.toUpperCase());
      items.push(a);
    }
  }
  menu.replaceChildren(...(items.length ? items : ['Open a tool and select ☆ Save.']));
}
saved.onclick = () => showMenu(menu.hidden);
document.addEventListener('click', e => { if (!saved.contains(e.target)) showMenu(false); });
document.addEventListener('keydown', e => {
  if(e.key==='Escape' && !menu.hidden){ showMenu(false); saved.focus(); }
  if(e.key==='/' && $('#search') && document.activeElement!==$('#search')){
    e.preventDefault(); $('#search').focus();
  }
});
if ($('#search')) {
  $('#search').oninput = e => {
    const words = e.target.value.toLowerCase().trim().split(/\s+/);
    for(const a of links){
      const text = a.closest('article').querySelector('h2').textContent+' '+a.textContent;
      a.hidden = !words.every(w => text.toLowerCase().includes(w));
    }
    for(const card of document.querySelectorAll('.card')){
      const first=card.querySelector('.links a:not([hidden])');
      card.hidden=!first;
      if(first) card.querySelector('h2 a').href=first.href;
    }
    $('#empty').hidden = links.some(a=>!a.hidden);
  };
}
const fmt = n => Number.isFinite(n) ? String(+n.toPrecision(10)) : 'Out of range';
const number = (label,value,min='') => [label,value,'number',min];
const sample = ['Your text','The sky is blue.\nThe sky is blue.\nClouds drift by.','textarea'];
const lengthTool = ['Convert a distance using the international mile and foot.',[number('Distance',5)],(i,n)=>fmt(n*[1/1.609344,1.609344,3.280839895,.3048][i])+' '+['mi','km','ft','m'][i],['km → mi','mi → km','m → ft','ft → m']];
function luminance(hex){
  const rgb = hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
const tools = {
  'word-counter':['Count whitespace-separated words and characters, including spaces.',[sample],(_,s)=>(s.match(/\S+/g)||[]).length+' words · '+[...s].length+' characters'],
  'case-converter':['Change capitalization. Sentence case starts a new sentence after a period, question mark or exclamation mark.',[sample],(i,s)=>[s.toUpperCase(),s.toLowerCase(),s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu,m=>m.toUpperCase())][i],['Uppercase','Lowercase','Sentence case']],
  'remove-duplicates':['Keep the first occurrence of each exact line. Capitalization and spaces matter.',[sample],(_,s)=>[...new Set(s.split('\n'))].join('\n')],
  'percentage-calculator':['Multiply a number by a percentage.',[number('Percentage (%)',15),number('Of',240)],(_,p,n)=>fmt(p*n/100)],
  'tip-calculator':['Split the bill including a tip, rounded to the nearest cent.',[number('Bill ($)',60,0),number('Tip (%)',18,0),number('People',2,1)],(_,b,t,n)=>'Tip $'+(b*t/100).toFixed(2)+' · $'+(b*(1+t/100)/n).toFixed(2)+' per person'],
  'discount-calculator':['Calculate the sale price before tax.',[number('Price ($)',80,0),number('Discount (%)',25,0)],(_,b,d)=>'Sale price $'+(b*(1-d/100)).toFixed(2)+' · Save $'+(b*d/100).toFixed(2)],
  'length-converter':lengthTool,
  'temperature-converter':['Switch direction to change the input scale.',[number('Temperature',20)],(i,n)=>i?fmt((n-32)*5/9)+' °C':fmt(n*1.8+32)+' °F',['°C → °F','°F → °C']],
  'color-picker':['Choose a swatch to get its CSS color values.',[['Color','#246bda','color']],(_,s)=>s.toUpperCase()+' · rgb('+s.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')'],
  'contrast-checker':['Compare solid colors against the WCAG AA threshold for normal text.',[['Text','#101d44','color'],['Background','#95cefa','color']],(_,a,b)=>{
    const x=luminance(a),y=luminance(b),ratio=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
    return ratio.toFixed(2)+':1 · '+(ratio>=4.5?'Pass':'Fail');
  }],
  'json-formatter':['Format valid JSON with two spaces or remove extra whitespace. Large integers may lose precision.',[['JSON','{"tools":["text","color"],"count":2}','textarea']],(i,s)=>JSON.stringify(JSON.parse(s),null,i?0:2),['Format','Minify']],
  'url-encoder':['Encode or decode a single URL component, such as a search term.',[['Value','blue sky & sun','textarea']],(i,s)=>(i?decodeURIComponent:encodeURIComponent)(s),['Encode','Decode']]
};
function mount(root,[hint,fields,calculate,modes]){
  root.replaceChildren();
  let active=0;
  const output=document.createElement('output');
  const tabs=document.createElement('div');
  tabs.className='tabs';
  root.append(tabs);
  const inputs=fields.map(([name,value,type,min])=>{
    const label=document.createElement('label');
    label.textContent=name;
    const input=document.createElement(type==='textarea'?'textarea':'input');
    if(type!=='textarea') input.type=type;
    if(type==='number'){
      input.required=true; input.step=name==='People'?'1':'any'; input.min=min;
      input.max=name==='Discount (%)'?100:1e12;
    }
    input.value=value;
    label.append(input);
    root.append(label);
    input.oninput=update;
    return input;
  });
  function update(){
    [...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',j===active));
    if($('#copy')) $('#copy').textContent='Copy result';
    const invalid=inputs.find(el=>!el.validity.valid);
    if(invalid){output.value=invalid.validationMessage;return;}
    try {output.value=calculate(active,...inputs.map(el=>el.type==='number'?el.valueAsNumber:el.value));}
    catch {output.value=hint.includes('JSON')?'Invalid JSON. Check quotes, commas and brackets.':'Invalid encoding. Check the percent signs.';}
  }
  modes?.forEach((name,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path fill="none" stroke="currentColor" stroke-width="2" d="M1 4h16v10H1zM5 4v5m4-5v7m4-7v5"/></svg>'+name;
    b.onclick=()=>{active=i;update();};
    tabs.append(b);
  });
  root.append(output);
  update();
}
if($('#quick')) mount($('#quick'),lengthTool);
const choose=$('#choose');
if(choose){
  function refresh(){
    choose.value=Object.hasOwn(tools,location.hash.slice(1))?location.hash.slice(1):'word-counter';
    $('#title').textContent=choose.selectedOptions[0].textContent;
    $('#hint').textContent=tools[choose.value][0];
    mount($('#tool'),tools[choose.value]);
    updateStar();
    window.scrollTo(0,0);
  }
  function updateStar(){
    const on=stars.has('#'+choose.value);
    $('#save').textContent=on?'★ Saved':'☆ Save';
    $('#save').setAttribute('aria-pressed',on);
  }
  $('#save').onclick=()=>{
    const key='#'+choose.value;
    if(stars.has(key)) stars.delete(key); else stars.add(key);
    try{localStorage.setItem('fylotivo-stars',JSON.stringify([...stars]));}catch{}
    updateStar();
  };
  $('#copy').onclick=async e=>{
    try{await navigator.clipboard.writeText($('output').value);e.target.textContent='Copied!';}
    catch{const range=document.createRange();range.selectNodeContents($('output'));window.getSelection().removeAllRanges();window.getSelection().addRange(range);e.target.textContent='Selected — copy manually';}
  };
  choose.onchange=()=>location.hash=choose.value;
  window.addEventListener('hashchange',refresh);
  refresh();
}
