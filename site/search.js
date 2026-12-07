const input=document.getElementById('q');
if(input){
 const buttons=[...document.querySelectorAll('[data-filter]')],articles=[...document.querySelectorAll('[data-article]')],total=document.getElementById('total'),empty=document.getElementById('empty');
 let category='all';
 const normal=v=>v.toLowerCase().normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي');
 const searchIndex=new Map(articles.map(x=>[x,normal(x.textContent)]));
 function update(){
  const words=normal(input.value).trim().split(/\s+/).filter(Boolean);
  let count=0;
  for(const node of articles){node.hidden=(category!=='all'&&node.dataset.article!==category)||!words.every(w=>searchIndex.get(node).includes(w));if(!node.hidden)count++}
  total.textContent='عدد النتائج: '+new Intl.NumberFormat('ar-SA').format(count);empty.hidden=Boolean(count);
 }
 buttons.forEach(b=>b.onclick=()=>{category=b.dataset.filter;buttons.forEach(c=>c.setAttribute('aria-pressed',String(c===b)));update()});
 input.addEventListener('input',update);update();
}
