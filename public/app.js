const config = {
  cars: {title:'Автомобілі', fields:[
    ['model','Марка та модель','text'], ['price','Ціна, грн','number',0,0.01], ['engine_id','Двигун','ref','engines'], ['equipment_id','Комплектація','ref','equipment']
  ]},
  engines: {title:'Двигуни', fields:[
    ['model','Модель двигуна','text'], ['cylinders','Кількість циліндрів','number',1,1], ['power_hp','Потужність, к. с.','number',1,1], ['acceleration','Розгін 0–100, с','number',0.01,0.01]
  ]},
  equipment: {title:'Стандартне обладнання', fields:[
    ['name','Комплектація','text'], ['airbags','Подушки безпеки','number',0,1], ['onboard_computer','Бортовий комп’ютер','checkbox'], ['air_conditioner','Кондиціонер','checkbox'], ['climate_control','Клімат-контроль','checkbox']
  ]}
};
const $ = id => document.getElementById(id);
let current = 'cars', data = {}, editing = null, busy = false;
const nav = [...document.querySelectorAll('nav button')];
const form = $('record-form');
function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
  $('message').hidden = !text;
}
async function api(url, options = {}) {
  const response = await fetch('/api/' + url, { ...options, headers: {'Content-Type':'application/json'} });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Помилка запиту.');
  return body;
}
function lock(value) {
  busy = value;
  [...nav, $('add'), ...$('tbody').querySelectorAll('button'), ...form.querySelectorAll('button')].forEach(b => b.disabled = value);
}
async function load() {
  const names = Object.keys(config);
  const rows = await Promise.all(names.map(name => api(name)));
  data = Object.fromEntries(names.map((name, i) => [name, rows[i]]));
  render();
}
function cell(tr, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  tr.append(el);
  return el;
}
function render() {
  const c = config[current];
  const rows = data[current] || [];
  $('table-title').textContent = c.title;
  $('count').textContent = 'Записів: ' + rows.length;
  nav.forEach(b => { const active = b.dataset.table === current; b.classList.toggle('active',active); b.setAttribute('aria-pressed', String(active)); });
  const head = document.createElement('tr');
  ['ID', ...c.fields.map(f => f[1]), 'Дії'].forEach(t => cell(head,'th',t));
  $('thead').replaceChildren(head);
  $('tbody').replaceChildren();
  for (const row of rows) {
    const tr = document.createElement('tr');
    cell(tr,'td',row.id);
    for (const [key,,type,ref] of c.fields) {
      let value = row[key];
      if (type === 'checkbox') value = value ? 'Так' : 'Ні';
      if (type === 'ref') { const linked = data[ref].find(r => r.id === value); value = linked ? (linked.model || linked.name) + ' (#' + linked.id + ')' : value; }
      if (key === 'price') value = Number(value).toLocaleString('uk-UA',{minimumFractionDigits:2,maximumFractionDigits:2});
      cell(tr,'td',value);
    }
    const actions = cell(tr,'td','');
    const edit = document.createElement('button'); edit.type='button'; edit.textContent='Редагувати'; edit.onclick=()=>openEditor(row);
    const del = document.createElement('button'); del.type='button'; del.className='danger'; del.textContent='Видалити'; del.onclick=()=>remove(row.id);
    actions.append(edit,del);
    $('tbody').append(tr);
  }
  if (!rows.length) { const tr=document.createElement('tr'); const td=cell(tr,'td','Записів поки немає.'); td.colSpan=c.fields.length+2; $('tbody').append(tr); }
}
function closeEditor() { editing=null; $('editor').hidden=true; $('form-error').hidden=true; }
function openEditor(row = null) {
  if (busy || !data[current]) return;
  editing = row ? row.id : null;
  $('editor-title').textContent = row ? 'Редагування запису №' + row.id : 'Новий запис';
  $('fields').replaceChildren();
  $('form-error').hidden = true;
  for (const [key,label,type,min,step] of config[current].fields) {
    const wrapper = document.createElement('label'); wrapper.className = 'field';
    const caption = document.createElement('span'); caption.textContent=label;
    const input = document.createElement(type==='ref' ? 'select' : 'input');
    input.name=key;
    if (type==='ref') {
      input.required=true;
      const empty = new Option('Оберіть значення',''); input.add(empty);
      for (const r of data[min]) input.add(new Option((r.model || r.name) + ' (#' + r.id + ')',r.id));
      input.value=row ? String(row[key]) : '';
    } else {
      input.type=type;
      if(type==='checkbox') { wrapper.classList.add('check'); input.checked=row ? row[key] : false; }
      else { input.required=true; input.value=row ? row[key] : ''; if(type==='number') {input.min=min; input.step=step;} else input.maxLength= key==='model' && current==='engines' ? 80 : 100; }
    }
    wrapper.append(caption,input); $('fields').append(wrapper);
  }
  $('editor').hidden=false;
  $('fields').querySelector('input,select')?.focus();
}
nav.forEach(b => b.onclick = () => { if(busy || !data[b.dataset.table]) return; closeEditor(); current=b.dataset.table; message(''); render(); });
$('add').onclick = () => openEditor();
$('cancel').onclick = closeEditor;
form.onsubmit = async event => {
  event.preventDefault(); if(busy) return;
  const values={};
  for(const [key,,type] of config[current].fields) {
    const input=form.elements.namedItem(key);
    values[key]=type==='checkbox'?input.checked:type==='number'||type==='ref'?Number(input.value):input.value.trim();
  }
  lock(true); $('form-error').hidden=true;
  try {
    await api(current+(editing===null?'':'/'+editing),{method:editing===null?'POST':'PUT',body:JSON.stringify(values)});
    closeEditor(); await load(); message('Запис збережено в PostgreSQL.');
  } catch(err) { if($('editor').hidden) message(err.message,true); else { $('form-error').textContent=err.message; $('form-error').hidden=false; } }
  finally {lock(false);}
};
async function remove(id) {
  if(busy || !confirm('Видалити запис №'+id+'?')) return;
  lock(true);
  try { await api(current+'/'+id,{method:'DELETE'}); closeEditor(); await load(); message('Запис видалено.'); }
  catch(err) {message(err.message,true);} finally {lock(false);}
}
(async()=>{ lock(true); try{await load();}catch(err){message('Не вдалося завантажити дані: '+err.message,true);}finally{lock(false);} })();
