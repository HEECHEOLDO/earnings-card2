// Move original charts, so period selection, enlargement, and keyboard support stay intact.
export function arrange(root, initial, persist, filter) {
  const panels=[...root.querySelectorAll('.boardGroup article.boardCard')].filter(p=>p.dataset.key);
  if(!panels.length)return;
  const spots=new Map();
  let order=[...new Set(initial.filter(k=>/^[a-z_0-9]+$/i.test(k)))].slice(0,30);
  const shelf=document.createElement('section');
  shelf.className='boardGroup';
  shelf.id='pinned';
  shelf.innerHTML='<h2>내 차트</h2><div class="boardGrid"></div>';
  const grid=shelf.lastElementChild;
  root.querySelector('.boardGroup').before(shelf);
  const navigation=root.querySelector('.boardJump');
  const shortcut=document.createElement('button');
  shortcut.textContent='내 차트';
  shortcut.onclick=()=>shelf.scrollIntoView({block:'start'});
  navigation.prepend(shortcut);
  for (const panel of panels) {
    const key=panel.dataset.key;
    const marker=document.createComment('chart');
    panel.before(marker);
    const actions=document.createElement('div');
    actions.className='layoutActions';
    panel.append(actions);
    spots.set(key,{panel,marker,actions});
  }
  function render(focus) {
    const keys=order.filter(k=>spots.has(k));
    for(const [key,{panel,marker,actions}] of spots) {
      const index=keys.indexOf(key);
      const pinned=index!==-1;
      if(!pinned)marker.after(panel);
      actions.replaceChildren();
      function add(label,type,disabled=false) {
        const btn=document.createElement('button');
        btn.type='button';
        const title=panel.querySelector('h3').textContent;
        btn.setAttribute('aria-label',title+' '+label);
        btn.textContent=label;
        btn.disabled=disabled;
        btn.dataset.layout=type;
        btn.onclick=()=>{
          if(type==='pin')order=pinned?order.filter(k=>k!==key):[key,...order].slice(0,30);
          else {
            const i=order.indexOf(key), j=order.indexOf(keys[index+(type==='earlier'?-1:1)]);
            if(j<0)return;
            [order[i],order[j]]=[order[j],order[i]];
          }
          persist(order);
          render(key);
        };
        actions.append(btn);
      }
      if(pinned) {
        add('앞으로','earlier',index===0);
        add('뒤로','later',index===keys.length-1);
      }
      add(pinned?'고정 해제':'상단 고정','pin');
    }
    for(const k of keys)grid.append(spots.get(k).panel);
    shortcut.hidden=shelf.hidden=!keys.length;
    for(const btn of navigation.querySelectorAll('[data-do^="boardJump:"]')){
      const id=btn.dataset.do.split(':')[1];
      if(id==='prices')continue;
      const section=root.querySelector('#boardGroup'+id);
      if(section)btn.hidden=section.hidden=!section.querySelector('.panel');
    }
    if(focus) {
      filter();
      const target=spots.get(focus);
      target.actions.querySelector('[data-layout=pin]').focus({preventScroll:true});
      target.panel.scrollIntoView({block:'nearest'});
    }
  }
  render();
}
