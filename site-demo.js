(function scannerDemo(){
  const $=id=>document.getElementById(id);
  const all=query=>[...document.querySelectorAll(query)];
  const scene=$('scanner');
  const stage=scene.querySelector('.scene');
  const art=stage.querySelector('img');
  const readout=stage.querySelector('.readout');
  const rows=all('[data-example-float]');
  const skins=rows.map(row=>{
    const link=row.querySelector('[data-inspect]');
    const [model,finish]=link.querySelector('strong').textContent.split('|').map(s=>s.trim());
    return {
      id:Number(link.dataset.inspect),
      src:link.querySelector('img').getAttribute('src'),
      model,finish,
      float:row.dataset.exampleFloat,
      wear:link.querySelector('small').textContent==='FN'?'factory':'field'
    };
  }).sort((a,b)=>a.id-b.id);
  const seeds=[387,731,254,119];
  let skin=0,filtered=false,sort='',direction=1,period=7;
  let copyTimer;
  const storagePrices=new Map();
  let words,currency;
  const usd=cents=>currency.format(cents/100);
  const animate=(node,frames,ms)=>{
    if(document.documentElement.classList.contains('keyboard')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    node.getAnimations().forEach(animation=>animation.cancel());
    node.animate(frames,{duration:ms,easing:'cubic-bezier(.23,1,.32,1)'});
  };

  function showSkin(index,changed=true) {
    skin=(index+skins.length)%skins.length;
    const item=skins[skin];
    scene.dataset.skin=item.src.split('/').pop().split('.')[0];
    art.src=item.src;
    art.alt=item.model+' | '+item.finish;
    $('skin-name').replaceChildren(Object.assign(document.createElement('span'),{textContent:item.model}),Object.assign(document.createElement('i'),{textContent:' | '}),item.finish);
    $('skin-wear').textContent=words[item.wear];
    $('skin-float').textContent=item.float;
    $('skin-seed').textContent=seeds[skin];
    readout.querySelector('.wear-bar i').style.left=Number(item.float)*100+'%';
    readout.setAttribute('aria-label',words.copyFloat+' '+item.float);
    readout.classList.remove('copied');
    if(changed)animate(art,[{transform:'translateY(7px) scale(.97)',opacity:.6},{transform:'none',opacity:1}],220);
  }
  $('prev').onclick=()=>showSkin(skin-1);
  $('next').onclick=()=>showSkin(skin+1);
  scene.addEventListener('keydown',event=>{
    if(event.key==='ArrowRight'||event.key==='ArrowLeft') {
      event.preventDefault();
      showSkin(skin+(event.key==='ArrowRight'?1:-1));
    }
  });
  let start;
  stage.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'&&!event.target.closest('button'))start=event.clientX;
  });
  stage.addEventListener('pointercancel',()=>{start=undefined;});
  stage.addEventListener('pointerup',event=>{
    const dx=event.clientX-start;
    if(Math.abs(dx)>45)showSkin(skin+(dx>0?-1:1));
    start=undefined;
  });
  readout.onclick=async()=>{
    const value=skins[skin].float;
    try {
      await navigator.clipboard.writeText(value);
      if(skins[skin].float!==value)return;
      readout.classList.add('copied');
      $('copy-result').textContent=words.copied+' '+value;
      clearTimeout(copyTimer);
      copyTimer=setTimeout(()=>{readout.classList.remove('copied');$('copy-result').textContent='';},1500);
    } catch {
      const range=document.createRange();
      range.selectNodeContents($('skin-float'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
  };
  for(const link of all('[data-inspect]'))link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    showSkin(Number(link.dataset.inspect));
    readout.focus({preventScroll:true});
  });

  function switchMode(mode) {
    for(const button of all('[data-demo-mode]'))button.setAttribute('aria-pressed',String(button.dataset.demoMode===mode));
    for(const panel of all('[data-demo-panel]')) {
      panel.hidden=panel.dataset.demoPanel!==mode;
      if(!panel.hidden)animate(panel,[{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'none'}],170);
    }
  }
  const buttons=all('[data-demo-mode]');
  for(const [index,button] of buttons.entries()){
    button.onclick=()=>switchMode(button.dataset.demoMode);
    button.onkeydown=event=>{
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
      event.preventDefault();
      const i=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
      buttons[i].focus();
      buttons[i].click();
    };
  }
  function updateMarket(){
    $('demo-filter').setAttribute('aria-pressed',String(filtered));
    for(const row of rows) {
      row.hidden=filtered&&Number(row.dataset.exampleFloat)>.07;
      row.querySelector('.usd').textContent=usd(Math.round(Number(row.dataset.usd)*100));
    }
    $('demo-found').textContent=words.demoFound.replace('{n}',rows.filter(row=>!row.hidden).length);
  }
  $('demo-filter').onclick=()=>{filtered=!filtered;updateMarket();};
  for(const button of all('[data-sort]'))button.onclick=()=>{
    const key=button.dataset.sort;
    direction=sort===key?-direction:1;
    sort=key;
    const attr=sort==='float'?'exampleFloat':'usd';
    $('market-rows').append(...rows.slice().sort((a,b)=>direction*(a.dataset[attr]-b.dataset[attr])));
    for(const control of all('[data-sort]')){
      control.dataset.direction=control===button?(direction>0?'asc':'desc'):'';
      control.setAttribute('aria-pressed',String(control===button));
    }
  };

  function updateStorage(){
    let gross=0,net=0;
    for(const button of all('[data-demo-price]')) {
      const price=storagePrices.get(button.dataset.demoPrice);
      button.textContent=price?usd(price):words.demoLoad;
      button.setAttribute('aria-label',button.dataset.name+' · '+button.textContent);
      button.setAttribute('aria-pressed',String(!!price));
      if(price) {
        gross+=100*price;
        net+=100*(price-Math.ceil(price*2/100));
      }
    }
    $('demo-gross').textContent=gross?usd(gross):'—';
    $('demo-net').textContent=net?'≈ '+usd(net):'—';
    $('demo-coverage').textContent=words.demoCoverage.replace('{n}',storagePrices.size*100);
    $('demo-reset').disabled=!storagePrices.size;
  }
  for(const button of all('[data-demo-price]'))button.onclick=()=>{
    const id=button.dataset.demoPrice;
    if(storagePrices.has(id))storagePrices.delete(id);
    else storagePrices.set(id,id==='first'?115:230);
    updateStorage();
  };
  $('demo-reset').onclick=()=>{storagePrices.clear();updateStorage();};

  function updateTarget(){
    const current=13240;
    const value=$('target').valueAsNumber*100;
    const reached=current<=value;
    $('target-price').textContent=usd(current);
    $('target-output').textContent=usd(value);
    $('target').setAttribute('aria-valuetext',usd(value));
    $('target-result').textContent=reached?words.radarMet:words.radarWait.replace('{amount}',()=>usd(current-value));
    $('panel-radar').classList.toggle('reached',reached);
  }
  $('target').oninput=updateTarget;
  const history=[1865,1950,1920,1900,2030,2010,2110,2120,2060,2090,2060,2110,2100,2150,2220,2140,2100,2150,2175,2160,2260,2310,2260,2312,2339,2298,2385,2430,2370,2460];
  function draw(){
    const prices=history.slice(-period);
    const last=prices.at(-1),first=prices[0];
    const min=Math.min(...prices),max=Math.max(...prices);
    const path=prices.map((price,i)=>(i?'L':'M')+(6+488*i/(prices.length-1)).toFixed(2)+' '+(114-104*(price-min)/(max-min)).toFixed(2)).join(' ');
    for(const button of all('[data-period]'))button.setAttribute('aria-pressed',String(Number(button.dataset.period)===period));
    $('valuation').textContent=usd(last*100);
    $('gain').textContent=new Intl.NumberFormat(document.documentElement.lang,{style:'percent',maximumFractionDigits:1,signDisplay:'always'}).format(last/first-1);
    $('line').setAttribute('d',path);
    $('area').setAttribute('d',path+' L494 130 H6 Z');
    $('portfolio-dates').replaceChildren(...[1,period].map(day=>Object.assign(document.createElement('span'),{textContent:words.day+' '+day})));
  }
  for(const button of all('[data-period]'))button.onclick=()=>{period=Number(button.dataset.period);draw();};

  const topics=all('[data-topic]');
  const releaseInstall=document.querySelector('.release-note a[data-placement]');
  function bindDesktopLink(id,install){
    const button=$(id+'-copy'),manual=$(id+'-manual');
    const label=button.querySelector('[data-i18n]')||button;
    let timer,attempt=0;
    function reset(){
      attempt++;
      clearTimeout(timer);
      manual.hidden=true;
      manual.value='';
      label.textContent=translations[document.documentElement.lang].copyForDesktop;
    }
    button.hidden=false;
    button.onclick=async()=>{
      reset();
      const current=attempt;
      const target=new URL(install.href);
      target.searchParams.set('utm_campaign',target.searchParams.get('utm_campaign')+'_desktop');
      try {
        await navigator.clipboard.writeText(target.href);
        if(current!==attempt)return;
        label.textContent=id==='hero'?words.linkReady:words.linkCopied;
        timer=setTimeout(reset,3500);
      } catch {
        if(current!==attempt)return;
        manual.value=target.href;
        manual.hidden=false;
        manual.focus();
        manual.select();
      }
    };
    return reset;
  }
  const resetHero=bindDesktopLink('hero',document.querySelector('.hero-actions .primary'));
  const resetRelease=bindDesktopLink('release',releaseInstall);
  function showExample(button,interactive=true){
    if(button.getAttribute('aria-pressed')==='true')return;
    resetRelease();
    for(const topic of topics){
      const active=topic===button;
      topic.setAttribute('aria-pressed',String(active));
      const panel=$(topic.getAttribute('aria-controls'));
      panel.hidden=!active;
      if(active&&interactive)animate(panel,[{opacity:.5,transform:'translateY(3px)'},{opacity:1,transform:'none'}],155);
    }
    const url=new URL(releaseInstall.href);
    releaseInstall.dataset.placement='release_'+button.dataset.topic;
    url.searchParams.set('utm_campaign',releaseInstall.dataset.placement+'_'+document.documentElement.lang);
    releaseInstall.href=url.href;
    if(interactive&&location.protocol!=='file:'){
      const current=new URL(location.href);
      current.searchParams.set('tool',button.dataset.topic);
      current.hash='update';
      window.history.replaceState(null,'',current);
    }
  }
  const requested=new URL(location.href).searchParams.get('tool');
  const entry=topics.find(button=>button.dataset.topic===requested);
  if(entry)showExample(entry,false);
  topics.forEach((button,index)=>{
    button.addEventListener('click',()=>showExample(button));
    button.addEventListener('keydown',event=>{
      const step=getComputedStyle(button.parentNode).gridTemplateColumns.split(' ').length;
      const moves={ArrowDown:step,ArrowUp:-step,ArrowRight:1,ArrowLeft:-1,Home:-index,End:topics.length-1-index};
      if(!Object.hasOwn(moves,event.key))return;
      event.preventDefault();
      const target=topics[(index+moves[event.key]+topics.length)%topics.length];
      target.focus();
      showExample(target);
    });
  });
  // This example uses a $100 purchase and whole percentage points. The
  // requested proceeds are whole dollars, so both fees are exact in cents.
  function updateProfit(){
    const goal=$('profit-goal').valueAsNumber;
    const proceeds=10000+100*goal;
    $('goal-percent').textContent='+'+goal+'%';
    $('profit-goal').setAttribute('aria-valuetext',$('goal-percent').textContent);
    $('goal-total').textContent=usd(proceeds+Math.floor(proceeds*.05)+Math.floor(proceeds*.10));
  }
  $('profit-goal').addEventListener('input',updateProfit);
  function render(){
    const lang=document.documentElement.lang;
    words=translations[lang];
    resetHero();
    resetRelease();
    currency=new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{style:'currency',currency:'USD'});
    const release=document.querySelector('[data-release-link]');
    release.hash='release-1-17-'+lang;
    for(const value of all('[data-usd-cents]'))value.textContent=usd(Number(value.dataset.usdCents));
    const uah=new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2});
    $('range-prices').textContent=uah.format(25.49)+' – '+uah.format(43.12)+' ₴';
    $('median-price').textContent=uah.format(33.23)+' ₴';
    updateProfit();
    showSkin(skin,false);
    updateMarket();
    updateStorage();
    updateTarget();
    draw();
  }
  window.addEventListener('scanner-site-language',render);
  render();
})();
