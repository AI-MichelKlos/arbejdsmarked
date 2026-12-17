(function () {
  // Michels efterårsstil: faste diagramfarver i fast rækkefølge
  const C = {
    s1: '#9A5B34', // cognac
    s2: '#146298', // blå
    s3: '#8C9C41', // oliven
    s4: '#8C7FCF', // lyng
    s5: '#7D3659', // blomme
    s6: '#1D9999', // petrol
    total: '#4A3428', // brun, til "I alt"
    neutral: '#C9BCAE', // gråbrun, til "Andre"
    grid: '#E6DDD2',
    tick: '#6F6258',
    tooltip: '#4A3428'
  };
  if (window.Chart) {
    Chart.defaults.font.family = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
    Chart.defaults.color = C.tick;
    Chart.defaults.borderColor = C.grid;
    Chart.defaults.locale = 'da-DK';
  }

  const nf0 = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function mp(v) {
    const m = String(v || '').match(/^(\d{4})M(\d{2})$/);
    if (m) {
      return ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'][+m[2] - 1] + ' ' + m[1];
    }
    return String(v || '');
  }

  function sp(v) {
    const m = String(v || '').match(/^(\d{4})M(\d{2})$/);
    return m ? m[2] + '/' + m[1].slice(2) : v;
  }

  function qp(v) {
    const m = String(v || '').match(/^(\d{4})K([1-4])$/);
    return m ? m[2] + '. kvt. ' + m[1] : String(v || '');
  }

  function kpi(label, value, detail) {
    return `<div class="kpi"><small>${label}</small><strong>${value}</strong><span>${detail || ''}</span></div>`;
  }

  function baseOpts(zero = true) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'start',
          labels: { usePointStyle: true, padding: 18 }
        },
        tooltip: { backgroundColor: C.tooltip, padding: 11 }
      },
      scales: {
        x: {
          type: 'category',
          grid: { display: false },
          ticks: {
            maxRotation: 0,
            autoSkip: true,
            callback: function (v, i) {
              const labels = this.chart.data.labels || [];
              return sp(labels[v] ?? labels[i] ?? v);
            }
          }
        },
        y: {
          beginAtZero: zero,
          grid: { color: C.grid }
        }
      }
    };
  }

  function line(id, labels, sets, zero = true) {
    if(!window.Chart) return;
    Chart.getChart(id)?.destroy();
    new Chart(document.getElementById(id), {
      type: 'line',
      data: { labels, datasets: sets },
      options: baseOpts(zero)
    });
  }

  function recruitment(id, labels, attempts, rate) {
    const options = baseOpts(true);
    options.scales.y1 = {
      beginAtZero: true,
      position: 'right',
      grid: { drawOnChartArea: false },
      ticks: { callback: v => nf1.format(v) + ' %' }
    };

    if(!window.Chart) return;
    Chart.getChart(id)?.destroy();
    new Chart(document.getElementById(id), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Ubesatte rekrutteringsforsøg',
            data: attempts,
            backgroundColor: C.s1,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: 'Andel ubesatte i pct.',
            data: rate,
            borderColor: C.s2,
            backgroundColor: C.s2,
            pointRadius: 0,
            borderWidth: 2.4,
            yAxisID: 'y1'
          }
        ]
      },
      options
    });
  }

  function sectorVacancies(id, data, publicCounts) {
    if(!window.Chart) return;
    const options = baseOpts(true);
    options.scales.x.stacked = options.scales.y.stacked = true;
    options.scales.x.ticks.callback = function(i){return qp(this.getLabelForValue(i))};
    options.plugins.legend.onClick = () => {};
    options.plugins.tooltip.callbacks = {
      title: items => items.length ? qp(items[0].label) : '',
      label: ctx => ctx.dataset.label + ': ' + fmt(ctx.parsed.y),
      footer: items => items.length ? 'I alt: ' + fmt(data.count[items[0].dataIndex]) : ''
    };
    Chart.getChart(id)?.destroy();
    new Chart($(id), {
      type:'bar',options,
      data:{labels:data.labels,datasets:[
        {label:'Privat sektor',data:data.privateCount,backgroundColor:C.s2,maxBarThickness:110},
        {label:'Offentlig sektor',data:publicCounts,backgroundColor:C.s1,maxBarThickness:110}
      ]}
    });
  }

  const $ = id => document.getElementById(id);
  const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const html = (id, value) => $(id).innerHTML = value;
  const say = (id, value) => $(id).textContent = value;
  const fmt = n => n == null ? 'Ikke oplyst' : nf0.format(n);
  const pct = n => n == null ? 'Ikke oplyst' : nf1.format(n)+' %';
  const sign = n => n>0?'+':'';
  const lastYear = p => String(Number(p.slice(0,4))-1)+p.slice(4);
  const diff = (a,b) => a==null||b==null?null:a-b;
  const change = (a,b) => b && a!=null ? (a/b-1)*100 : null;
  const annual = (a,b,unit='') => b==null||a==null?'':'<b>'+sign(a-b)+(unit?nf1.format(a-b)+unit:fmt(a-b))+' på et år</b>';
  const roleName = s => s.replace(/\s*\([\d.]+\)$/,'');
  const norm = s => s.toLowerCase().replace(/ kommune$/,'').replaceAll('æ','ae').replaceAll('ø','oe').replaceAll('å','aa').replace(/[^a-z0-9]/g,'').replace('vesthimmerlands','vesthimmerland').replace('broenderslevdronninglund','broenderslev').replace(/^nordfyn$/,'nordfyns');
  const DK='Hele landet';
  const root='https://ai-michelklos.github.io/Dashboard/data/';
  const alt='https://raw.githubusercontent.com/AI-MichelKlos/Dashboard/main/data/';
  const notes=new Set();
  function warn(msg){notes.add(msg);say('status',[...notes].join(' '))}
  async function load(url){
    try{
      const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(25000)});
      if(res.ok) return await res.json();
    }catch{}
    return null;
  }
  function options(id,values){
    $(id).replaceChildren(...values.map(v=>new Option(v,v)));
  }
  function track(v,max,color=''){
    return '<span class="track"><i style="width:'+Math.min(100,100*Math.abs(v)/(max||1))+'%;'+(color?'background:'+color:'')+'"></i></span>';
  }
  function bars(id,rows,action){
    const max=Math.max(1,...rows.map(x=>Math.abs(x.v)));
    html(id,rows.map(({label,v,display},i)=>{
      const tag=action?'button':'div';
      return '<'+tag+' class="row"><span class="values"><span>'+esc(label)+'</span><b>'+esc(display??fmt(v))+'</b></span>'+track(v,max)+'</'+tag+'>';
    }).join('')||'<p class="desc">Der er ingen offentliggjorte tal at vise for dette valg.</p>');
    if(action) [...$(id).children].forEach((el,i)=>el.onclick=()=>rows[i]&&action(rows[i]));
  }
  function recruitmentPanel(survey,old){
    const period=survey?.latestPeriod||old?.topPeriod;
    if(!period){$('rekruttering').hidden=true;warn('Rekrutteringstal mangler.');return []}
    const series={};
    old?.labels.forEach((p,i)=>series[p]={open:old.attempts[i],rate:old.rate[i]});
    Object.assign(series,survey?.series);
    for(const obs of Object.values(series)){
      if(obs.total>0 && obs.open!=null)obs.rate=Math.round(obs.open/obs.total*1000)/10;
    }
    const dates=Object.keys(series).sort().filter(p=>p<=period);
    const d=series[period],prev=series[lastYear(period)];
    const month=(n)=>new Date(+period.slice(0,4),+period.slice(-2)-1-n,1).toLocaleDateString('da-DK',{month:'long',year:'numeric'});
    say('surveySummaryText','STAR spørger arbejdsgiverne, om de fik ansat nogen. Udgivelsen fra '+month(0)+' bygger på jobopslag fra '+month(9)+' til '+month(4)+'.');
    say('surveyPeriod','Et rekrutteringsforsøg er ubesat, når arbejdsgiveren ikke fik ansat nogen. En ansættelse, hvor medarbejderen manglede nogle af de ønskede kvalifikationer, opgøres særskilt.');
    say('rateSource',d.total?'Landsandelen er beregnet ud fra Jobindsats’ antal og vist med én decimal. På regionskortene vises Jobindsats’ andele i hele procent.':'Kilde: Jobindsats.dk, STARs rekrutteringssurvey.');
    say('topPeriod','Hele landet · '+mp(period)+' · antal efter stilling');
    bars('occupations',(survey?.top||old.topOccupations).slice(0,15).map(r=>({label:r.name,v:r.value})));
    if(survey){
      $('outcomes').hidden=$('qualifications').hidden=false;
      const groups=[['Ansat med de ønskede kvalifikationer',d.total-d.open-d.other,C.s2],['Ansat uden alle ønskede kvalifikationer',d.other,C.s3],['Ingen ansat',d.open,C.s1]];
      html('stack',groups.map(([l,v,c])=>'<div style="background:'+c+';width:'+100*v/d.total+'%" title="'+l+' · '+fmt(v)+'"></div>').join(''));
      html('breakdown',groups.map(([l,v,c])=>'<div style="--color:'+c+'"><small>'+l+'</small><strong>'+fmt(v)+' · '+pct(100*v/d.total)+'</strong></div>').join(''));
      say('skillNote','Ud af '+fmt(d.other)+' ansættelser, hvor den ansatte manglede en eller flere ønskede kvalifikationer. Hele landet · '+mp(period)+'.');
      bars('skills',Object.entries(survey.skills).map(([k,v])=>({label:k[0].toUpperCase()+k.slice(1),v})).sort((a,b)=>b.v-a.v));
    }else warn('Viser senest gemte tal for rekruttering. Fordelingen og kvalifikationerne kunne ikke hentes.');
    recruitment('recruitment',dates,dates.map(p=>series[p].open),dates.map(p=>series[p].rate));
    return [kpi('Ubesatte rekrutteringsforsøg',fmt(d.open), (d.total?'ud af '+fmt(d.total)+' rekrutteringsforsøg':'rekrutteringsforsøg')+annual(d.open,prev?.open)),
      kpi('Andel ubesatte',pct(d.rate),'af alle rekrutteringsforsøg'+annual(d.rate,prev?.rate,' procentpoint'))];
  }
  function municipalMap(geo,lookup,prefix,selectArea){
    const paths=new Map(),map=$(prefix+'map');
    let zoom=1,x=0,y=0,drag=null,moved=false;
    function frame(){
      x=Math.max(0,Math.min(x,810-810/zoom));y=Math.max(0,Math.min(y,950-950/zoom));
      map.setAttribute('viewBox',[x,y,810/zoom,950/zoom].join(' '));
      map.classList.toggle('magnified',zoom>1);
      $(prefix+'minus').disabled=zoom<=1;$(prefix+'plus').disabled=zoom>=8;
    }
    function magnify(step){
      const old=zoom;zoom=Math.max(1,Math.min(8,zoom*step));
      x+=405*(1/old-1/zoom);y+=475*(1/old-1/zoom);frame();
    }
    $(prefix+'plus').onclick=()=>magnify(2);$(prefix+'minus').onclick=()=>magnify(.5);frame();
    map.onpointerdown=ev=>{moved=false;if(zoom>1){drag=[ev.clientX,ev.clientY,x,y];ev.target.setPointerCapture(ev.pointerId)}};
    map.onpointermove=ev=>{
      if(!drag)return;
      const scale=map.getScreenCTM().a,dx=ev.clientX-drag[0],dy=ev.clientY-drag[1];
      if(Math.hypot(dx,dy)>4)moved=true;
      x=drag[2]-dx/scale;y=drag[3]-dy/scale;frame();
    };
    map.onpointerup=map.onpointercancel=()=>{drag=null;$(prefix+'tip').hidden=true};

    for(const [label,d] of Object.entries(geo||{})){
      const a=lookup.get(norm(label));if(!a)continue;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',d);map.append(path);paths.set(a,path);
      path.onclick=()=>{if(!moved)selectArea(a)};
      path.onpointermove=ev=>{
        if(drag||ev.pointerType==='touch')return;
        const t=$(prefix+'tip'),box=map.getBoundingClientRect();
        t.hidden=false;t.textContent=path.getAttribute('aria-label');
        t.style.left=Math.max(0,Math.min(box.width-t.offsetWidth,ev.clientX-box.left+10))+'px';
        t.style.top=Math.max(0,ev.clientY-box.top-t.offsetHeight-10)+'px';
      };
      path.onpointerleave=()=>{$(prefix+'tip').hidden=true};
    }
    if(paths.size!==98){warn('Kortet kunne ikke vises fuldt ud. Vælg område i listen.');map.parentElement.hidden=true}
    return {map,paths,resetView(){zoom=1;frame()}};
  }
  function commuting(data,geo){
    if(!data?.matrix || !geo || data.keys?.length!==98 || data.matrix.length!==98 || !data.matrix.every(row=>row.length===98))return false;
    const names=Object.keys(geo).map(s=>({'Århus':'Aarhus','Brønderslev-Dronninglund':'Brønderslev','Vesthimmerland':'Vesthimmerlands'}[s]||s)).sort((a,b)=>a.localeCompare(b,'da'));
    const byKey=new Map(names.map(a=>[norm(a),a]));
    const index=new Map(data.keys.map((k,i)=>[byKey.get(norm(k)),i]));
    if(index.has(undefined)||index.size!==98)return false;
    options('pendArea',names);
    const area=$('pendArea'),direction=$('direction');
    area.value='Odense';
    const y=data.meta.latestPeriod;
    say('pendIntro','November '+y+' · Vælg en kommune og se, hvor mange der krydser kommunegrænsen for at arbejde. Skift retning for at se, hvor medarbejderne kommer fra.');
    const {paths}=municipalMap(geo,byKey,'pend',a=>{area.value=a;render()});
    const colors=['#e3eff7','#bfdbed','#8bbbdc','#508ebc','#20699e','#103e66'];
    const limits=[1,10,50,250,1000],labels=['0','1 til 9','10 til 49','50 til 249','250 til 999','1.000 eller flere'];
    html('pendscale',labels.map((l,i)=>'<span style="--color:'+colors[i]+'">'+l+'</span>').join('')+'<span style="--color:#9a5b34">Valgt kommune</span>');
    function render(){
      const a=area.value,i=index.get(a),out=direction.value==='out';
      const selected=names.map(label=>{
        const k=index.get(label),v=out?data.matrix[i][k]:data.matrix[k][i];
        const node=paths.get(label);
        const here=k===i;
        const desc=here?'Bor og arbejder i '+a:out?'Fra '+a+' til '+label:'Fra '+label+' til '+a;
        node.setAttribute('aria-label',desc+' · '+fmt(v));
        node.setAttribute('fill',here?'#9a5b34':v==null?'#d3d5d6':colors[limits.filter(n=>v>=n).length]);
        node.classList.toggle('active',here);
        if(here)$('pendmap').append(node);
        return {label,v,here};
      });
      const flows=selected.filter(r=>!r.here&&r.v!=null).sort((a,b)=>b.v-a.v);
      const n=flows.reduce((sum,r)=>sum+r.v,0),inside=data.matrix[i][i];
      const title=out?'Fra '+a+' til andre kommuner':'Fra andre kommuner til '+a;
      const link=out?'arbejder i':'bor i';
      const note=flows.length<97?'Summen omfatter kun kommuner med offentliggjorte tal.':'';
      html('pendFocus','<h3>'+esc(title)+'</h3><strong>'+fmt(n)+'</strong><p>'+(out?'beskæftigede bor i '+esc(a)+' og arbejder i en anden kommune.':'beskæftigede arbejder i '+esc(a)+' og bor i en anden kommune.')+' '+note+'</p><p><b>'+fmt(inside)+'</b> bor og arbejder i '+esc(a)+'.</p>');
      say('pendLeaders',out?'Hvor arbejder de?':'Hvor bor de?');
      bars('pendTop',flows.filter(r=>r.v>0).slice(0,10));
      say('pendHelp','De ti kommuner, som flest '+link+'. Klik på kortet for at vælge en anden kommune.');
    }
    direction.onchange=area.onchange=render;
    $('pendling').hidden=false;render();return true;
  }
  function explorer(o,j,e,geo){
    const p=o.latestPeriod, prev=lastYear(p);
    const areas=Object.keys(o.areas).sort((a,b)=>a.localeCompare(b,'da'));
    const municipalities=areas.filter(a=>a!==DK&&!a.startsWith('Region '));
    const regions=areas.filter(a=>a.startsWith('Region '));
    const lookup=new Map(municipalities.map(a=>[norm(a),a]));
    options('area',[DK,...regions,...municipalities]);
    $('kort').hidden=false;
    say('mapIntro',mp(p)+' · Vælg et område eller klik på en kommune. Søg efter en bestemt stilling for at se, hvor den er slået op.');
    html('mapSource','Kilde: Jobindsats.dk, nyopslåede stillinger på Jobnet (y25i07). '+(e?'Pr. 1.000 beskæftigede er beregnet med Danmarks Statistiks tal for alle beskæftigede efter arbejdssted i november '+e.year+' (<a href="https://www.statistikbanken.dk/RAS501">RAS501</a>). ':'')+'Grå betyder, at tallet mangler eller er skjult. Arbejdsstedet kan være registreret på virksomhedens adresse. <a href="https://github.com/magnuslarsen/geoJSON-Danish-municipalities">Kortgrundlag</a> fra Geodatastyrelsen og Danske Kommuner. Bornholm er flyttet på kortet.');
    if(!e)$('metric').querySelector('[value=density]').disabled=true;
    let role=null,rankLimit=10,rankArea=null;
    const selectArea=a=>{$('area').value=a;render()};
    const {paths,map,resetView}=municipalMap(geo,lookup,'',selectArea);
    function value(a,m){
      return role==null?o.areas[a]?.[m]:j.areas[a]?.[j.periods.indexOf(m)]?.[role];
    }
    function choose(i,jump=false){
      role=i;$('search').value=i==null?'':roleName(j.names[i]);$('matches').hidden=true;render();
      if(jump)$('kort').scrollIntoView();
    }
    const search=$('search'),matches=$('matches');
    if(j){
      $('rankToggle').onclick=()=>{
        rankLimit=rankLimit===10?100:10;
        renderRanks($('area').value);
      };
      search.oninput=()=>{
        const q=norm(search.value);
        if(!q){choose(null);return}
        const found=j.names.map((n,i)=>({n,i,s:norm(roleName(n))})).filter(r=>r.s.includes(q))
          .sort((a,b)=>Number(b.s===q)-Number(a.s===q)||a.s.indexOf(q)-b.s.indexOf(q)||a.s.localeCompare(b.s,'da')).slice(0,30);
        html('matches',found.map(r=>'<button type="button" data-i="'+r.i+'">'+esc(r.n)+'</button>').join('')||'<p>Ingen stillinger fundet</p>');
        matches.hidden=false;
      };
      matches.onclick=ev=>{if(ev.target.dataset.i)choose(+ev.target.dataset.i)};
      search.onkeydown=ev=>{
        if(ev.key==='Enter'&&!matches.hidden)matches.querySelector('button')?.click();
        if(ev.key==='ArrowDown'&&!matches.hidden){ev.preventDefault();matches.querySelector('button')?.focus()}
        if(ev.key==='Escape')choose(role);
      };
      function close(){if(!matches.hidden)choose(role)}
      document.addEventListener('click',ev=>{if(!ev.target.closest('.search'))close()});
      search.closest('.search').addEventListener('focusout',ev=>{if(!ev.currentTarget.contains(ev.relatedTarget)&&ev.relatedTarget)close()});
    }else search.disabled=true;
    $('reset').onclick=()=>{resetView();$('area').value=DK;$('metric').value='count';choose(null)};
    $('area').onchange=$('metric').onchange=()=>render();
    function render(){
      const a=$('area').value,k=$('metric').value,delta=['diff','percent'].includes(k);
      say('mapOrigin',k==='density'?'Jobindsats.dk · Jobnet og Danmarks Statistik · RAS501':'Jobindsats.dk · Jobnet');
      function metric(b){
        const n=value(b,p),old=value(b,prev);
        if(n==null)return null;
        if(k==='density')return e?.values[norm(b)]?1000*n/e.values[norm(b)]:null;
        if(k==='percent')return change(n,old);
        return k==='diff'?diff(n,old):n;
      }
      const show=v=>v==null?'Ikke oplyst':(delta?sign(v):'')+(k==='percent'?pct(v):k==='density'?nf1.format(v):fmt(v));
      const ranking=municipalities.map(label=>({label,v:metric(label),display:show(metric(label))})).filter(b=>b.v!=null).sort((u,v)=>v.v-u.v);
      const palette=delta?['#146298','#8fbad1','#e1dcd5','#d8a277','#974921']:['#f0dfc9','#e4bc93','#cb8e5e','#a86133','#69341e'];
      const positive=ranking.map(b=>b.v).sort((a,b)=>a-b);
      const cuts=delta?(k==='diff'?[-50,0,1,51]:[-20,0,.000001,20]):[.2,.4,.6,.8].map(q=>positive[Math.floor(positive.length*q)]??0);
      const index=v=>cuts.filter(c=>v>=c).length;
      const bins=palette.map(()=>[]);
      for(const [b,path] of paths){
        const v=metric(b),i=index(v);
        if(v!=null)bins[i].push(v);
        path.setAttribute('fill',v==null?'#d3d5d6':palette[i]);
        path.setAttribute('aria-label',b+' · '+show(v));
        path.classList.toggle('active',b===a);
        if(b===a)map.append(path);
      }
      html('scale',bins.map((vs,i)=>vs.length?'<span style="--color:'+palette[i]+'">'+show(Math.min(...vs))+(Math.max(...vs)>Math.min(...vs)?' til '+show(Math.max(...vs)):'')+'</span>':'').join('')+'<span style="--color:#d3d5d6">Ikke oplyst</span>');
      const v=value(a,p),before=value(a,prev),d=diff(v,before),r=change(v,before);
      html('focus','<h3>'+esc(a)+' · '+esc(role==null?'Alle stillinger':roleName(j.names[role]))+'</h3><strong>'+show(metric(a))+'</strong><p>'+esc($('metric').selectedOptions[0].text)+' · '+mp(p)+'</p><p>'+(k==='count'?'':fmt(v)+' nye stillinger. ')+(d==null?'Årsændringen kan ikke beregnes.':sign(d)+fmt(d)+' på et år'+(r==null?'':' ('+sign(r)+pct(r)+')'))+'</p>');
      const dates=role==null?o.periods:j.periods;
      const series=(area,color)=>({label:area,data:dates.map(m=>value(area,m)??null),borderColor:color,backgroundColor:color,pointRadius:2,spanGaps:false});
      const sets=[series(a,C.s1)];
      if(a!==DK){
        const national=series(DK,C.s2);national.yAxisID='y1';sets.push(national);
      }
      if(window.Chart){
        Chart.getChart('trend')?.destroy();
        const opts=baseOpts();opts.animation=false;opts.scales.x.ticks.maxTicksLimit=5;
        if(a!==DK)opts.scales.y1={position:'right',beginAtZero:true,grid:{display:false},ticks:{color:C.s2}};
        new Chart($('trend'),{type:'line',data:{labels:dates,datasets:sets},options:opts});
      }
      say('compNote','Antal nye stillinger pr. måned.'+(a!==DK?' '+a+' på venstre akse og hele landet på højre.':'')+(role!=null?' Huller angiver manglende eller skjulte tal.':''));
      say('leaders',delta?'Største stigninger i kommunerne':'Kommuner med de højeste tal');
      bars('places',ranking.filter(x=>!delta||x.v>0).slice(0,5),r=>selectArea(r.label));
      if(j&&a!==rankArea)renderRanks(a);
    }
    function renderRanks(a){
      rankArea=a;
      const expanded=rankLimit===100;
      $('fag').hidden=false;
      $('fag').classList.toggle('expanded',expanded);
      say('rankPeriod',a+' · Alle stillinger i '+mp(p)+' sammenlignet med '+mp(prev)+'. Ændringer er vist i antal.');
      const current=j.areas[a].at(-1),past=j.areas[a][0];
      const list=Object.entries(current).map(([i,v])=>({i:+i,label:roleName(j.names[i]),v,d:diff(v,past[i])}));
      $('rankToggle').hidden=list.length<=10;
      $('rankToggle').setAttribute('aria-expanded',String(expanded));
      say('rankToggle',expanded?'Vis top 10':'Vis top 100');
      function showRanks(id,rows){
        const top=rows.slice(0,rankLimit);
        say(id+'Count',top.length+' af '+rows.length);
        bars(id,top,row=>choose(row.i,true));
        $(id).scrollTop=0;
      }
      showRanks('most',list.sort((l,r)=>r.v-l.v));
      for(const [id,factor] of [['up',1],['down',-1]]){
        showRanks(id,list.filter(r=>r.d*factor>0).sort((l,r)=>factor*(r.d-l.d)).map(r=>({...r,v:r.d,display:sign(r.d)+fmt(r.d)})));
      }
    }
    render();
  }
  // Map the survey's five regions to the same 98 municipal outlines as the job map.
  const regionShapes=[
    ['Nordjylland',310,195,'Aalborg|Brønderslev-Dronninglund|Frederikshavn|Hjørring|Jammerbugt|Læsø|Mariagerfjord|Morsø|Rebild|Thisted|Vesthimmerland'],
    ['Midtjylland',211,422,'Favrskov|Hedensted|Herning|Holstebro|Horsens|Ikast-Brande|Lemvig|Norddjurs|Odder|Randers|Ringkøbing-Skjern|Samsø|Silkeborg|Skanderborg|Skive|Struer|Syddjurs|Viborg|Århus'],
    ['Syddanmark',171,678,'Assens|Billund|Esbjerg|Faaborg-Midtfyn|Fanø|Fredericia|Haderslev|Kerteminde|Kolding|Langeland|Middelfart|Nordfyns|Nyborg|Odense|Svendborg|Sønderborg|Tønder|Varde|Vejen|Vejle|Ærø|Aabenraa'],
    ['Sjælland',578,699,'Faxe|Greve|Guldborgsund|Holbæk|Kalundborg|Køge|Lejre|Lolland|Næstved|Odsherred|Ringsted|Roskilde|Slagelse|Solrød|Sorø|Stevns|Vordingborg'],
    ['Hovedstaden',693,534,'Albertslund|Allerød|Ballerup|Bornholm|Brøndby|Dragør|Egedal|Fredensborg|Frederiksberg|Frederikssund|Furesø|Gentofte|Gladsaxe|Glostrup|Gribskov|Halsnæs|Helsingør|Herlev|Hillerød|Hvidovre|Høje-Taastrup|Hørsholm|Ishøj|København|Lyngby-Taarbæk|Rudersdal|Rødovre|Tårnby|Vallensbæk']
  ];
  function regionPathsAvailable(geo){
    return !!geo && regionShapes.every(s=>s[3].split('|').every(m=>geo[m]));
  }
  // Both regional maps use the same boundaries, labels and keyboard controls.
  function drawRegions(map,geo,select){
    return regionShapes.map(([name,x,y,towns])=>{
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      const path=towns.split('|').map(m=>geo[m]).join(' ');
      g.setAttribute('tabindex','0');
      g.setAttribute('role','button');
      g.innerHTML='<path class="regionLand" d="'+esc(path)+'"/><g transform="translate('+x+' '+y+')"><rect x="-112" y="-42" width="224" height="84" rx="12"/><text y="-7">'+esc(name)+'</text><text class="regionNumber" y="29"></text></g>';
      g.onclick=()=>select(name);
      g.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();g.onclick()}};
      map.append(g);
      return {name,g};
    });
  }
  function surveyMonths(period){
    const month=offset=>new Date(+period.slice(0,4),+period.slice(-2)-1-offset,1).toLocaleDateString('da-DK',{month:'long',year:'numeric'});
    return 'Jobopslag fra '+month(9)+' til '+month(4)+' · Udgivet '+month(0)+'.';
  }
  function regionalOccupations(data,period,geo){
    const names=[DK,...regionShapes.map(s=>s[0])];
    if(!period||data?.latestPeriod!==period||!regionPathsAvailable(geo)||
       data.regions?.length!==6||!names.every(name=>data.regions.includes(name))||
       data.rows?.length!==24||!data.rows.every(row=>row.name&&row.rates?.length===6&&
         row.rates.every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=100)))){
      say('surveyStatus',[$('surveyStatus').textContent,'Kortet for de 24 stillinger er ikke tilgængeligt for denne udgivelse.'].filter(Boolean).join(' '));
      return;
    }
    const choice=$('regionalRole'),map=$('roleMap'),tip=$('roleTip');
    const roles=new Map(data.rows.map(row=>[row.name,row.rates]));
    const titles=[...roles.keys()].sort((a,b)=>a.localeCompare(b,'da'));
    options('regionalRole',titles);
    choice.value=roles.has('Pædagog')?'Pædagog':titles[0];
    say('regionalPeriod',surveyMonths(period));
    const bands=[
      [10,'#f1d9bc','Under 10 %'],[20,'#dea56e','10 til 19 %'],
      [30,'#ae6537','20 til 29 %'],[Infinity,'#69341e','30 % eller mere']
    ];
    const missing='#c9cdd0';
    html('roleKey',[...bands,[null,missing,'Intet tal']].map(([,color,text])=>'<span style="--swatch:'+color+'">'+text+'</span>').join(''));
    const rate=name=>roles.get(choice.value)[data.regions.indexOf(name)];
    const percent=n=>n==null?'Intet tal':fmt(n)+' %';
    let selected='Syddanmark';
    const shapes=drawRegions(map,geo,name=>{
      selected=name;
      compare(name,true);
    });
    function comparison(name){
      const local=rate(name),dk=rate(DK),delta=diff(local,dk);
      const points=delta==null?'':fmt(Math.abs(delta))+' procentpoint';
      const difference=delta==null?'Kan ikke beregnes':(delta>0?'+':delta<0?'−':'')+points;
      const role=choice.value.toLocaleLowerCase('da-DK');
      let story;
      if(local==null){
        story='Jobindsats har ikke offentliggjort en andel for stillingen som '+role+' i '+name+'. Det kan fx skyldes for få svar.';
      }else{
        story='I '+name+' endte '+fmt(local)+' pct. af forsøgene på at rekruttere en '+role+' uden en ansættelse. ';
        if(delta==null)story+='Der er ikke offentliggjort et landstal for stillingen.';
        else if(delta===0)story+='Andelen er den samme som på landsplan.';
        else story+='Det er '+points+(delta>0?' over ':' under ')+'landsgennemsnittet for stillingen.';
      }
      return {local,dk,difference,story};
    }
    function compare(name,showTip){
      const {local,dk,difference,story}=comparison(name);
      for(const shape of shapes){
        shape.g.setAttribute('aria-pressed',String(shape.name===selected));
        shape.g.classList.toggle('reading',shape.name===name);
      }
      say('roleTitle',choice.value);
      say('roleRegion','Region '+name);
      html('roleComparison',[[name,local],[DK,dk]].map(([label,n])=>
        '<div><span>'+esc(label)+'</span><strong>'+percent(n)+'</strong></div>').join(''));
      say('roleStory',story);
      tip.hidden=!showTip;
      if(!showTip)return;
      html('roleTip','<strong>Region '+esc(name)+'</strong><span>'+esc(choice.value)+'</span>'+
        '<div>Ubesatte forsøg <b>'+percent(local)+'</b></div><div>Hele landet <b>'+percent(dk)+'</b></div>'+
        '<div>Forskel <b>'+difference+'</b></div>');
      // Place details opposite the region so the selected label stays visible on touchscreens.
      const [,x,y]=regionShapes.find(s=>s[0]===name);
      tip.classList.toggle('tipRight',x<405);
      tip.classList.toggle('tipBottom',y<475);
    }
    function render(){
      for(const {name,g} of shapes){
        const {local,dk,difference}=comparison(name);
        const color=local==null?missing:bands.find(([upper])=>local<upper)[1];
        g.style.setProperty('--regionColor',color);
        g.querySelector('.regionNumber').textContent=percent(local);
        g.setAttribute('aria-label',name+', '+choice.value+', ubesatte forsøg '+percent(local)+', hele landet '+percent(dk)+', forskel '+difference);
      }
      compare(selected,false);
    }
    for(const {name,g} of shapes){
      g.onpointerenter=ev=>{if(ev.pointerType!=='touch')compare(name,true)};
      g.onpointerleave=ev=>{if(ev.pointerType!=='touch')compare(selected,false)};
      g.onfocus=()=>{if(g.matches(':focus-visible'))compare(name,true)};
      g.onblur=()=>compare(selected,false);
    }
    document.addEventListener('keydown',ev=>{if(!tip.hidden&&ev.key==='Escape')compare(selected,false)});
    document.addEventListener('pointerdown',ev=>{if(!tip.hidden&&(ev.target===map||!map.contains(ev.target)))compare(selected,false)});
    choice.onchange=render;
    render();
    $('regionalCard').hidden=$('roleJump').hidden=false;
  }
  function surveyRegions(data,survey,geo,status){
    const areas=data?.areas,period=survey?.latestPeriod;
    const names=regionShapes.map(([name])=>name);
    const metrics={
      openRate:['Ubesatte forsøg, andel','Andel af alle rekrutteringsforsøg, hvor arbejdsgiveren ikke fik ansat nogen.'],
      open:['Ubesatte forsøg, antal','Antal rekrutteringsforsøg, hvor arbejdsgiveren ikke fik ansat nogen.'],
      otherRate:['Besat uden alle ønskede kvalifikationer, andel','Andel af alle rekrutteringsforsøg, hvor den ansatte manglede en eller flere af de ønskede kvalifikationer.'],
      other:['Besat uden alle ønskede kvalifikationer, antal','Antal ansættelser, hvor den ansatte manglede en eller flere af de ønskede kvalifikationer.'],
      ads:['Jobopslag','Antal elektroniske jobopslag i undersøgelsen. Et opslag kan dække flere stillinger.'],
      hires:['Rekrutteringer','Antal rekrutteringsforsøg, der førte til en ansættelse, også når den ansatte manglede nogle af de ønskede kvalifikationer.']
    };
    const note=msg=>say('surveyStatus',[$('surveyStatus').textContent,msg].filter(Boolean).join(' '));
    if(!period||data?.latestPeriod!==period||!geo||!areas||
       [DK,...names].some(n=>!areas[n]||Object.keys(metrics).some(k=>!Number.isFinite(areas[n][k])))||
       ['open','other','total'].some(k=>areas[DK][k]!==survey.series[period]?.[k])||
       !regionPathsAvailable(geo)){
      note('Regionskortet er ikke tilgængeligt for denne udgivelse.');return;
    }
    if(status?.sourceStatus?.regionTotals?.state==='stale')note('Kortet viser de senest gemte regionstal fra samme udgivelse.');
    const metric=$('regionMetric'),choice=$('surveyArea'),map=$('surveyMap');
    const choices=['Hovedstaden','Sjælland','Syddanmark','Midtjylland','Nordjylland'];
    if(areas['Uoplyst område'])choices.push('Uoplyst område');
    options('surveyArea',choices);
    metric.value='openRate';
    say('regionPeriod',surveyMonths(period));
    const value=(n,key)=>fmt(n)+(n!=null&&key.endsWith('Rate')?' %':'');
    const colors=['#f5dfc5','#e7ba8a','#d39860','#b87641','#94552d','#63351f'];
    const shapes=drawRegions(map,geo,name=>{choice.value=name;render()});
    function render(){
      const key=metric.value,region=choice.value;
      const vals=names.map(n=>areas[n][key]),low=Math.min(...vals),high=Math.max(...vals);
      for(const {name,g} of shapes){
        const n=areas[name][key],label=value(n,key);
        const idx=high===low?2:Math.round((n-low)/(high-low)*(colors.length-1));
        g.setAttribute('aria-label',name+', '+metrics[key][0]+', '+label);
        g.setAttribute('aria-pressed',String(region===name));
        g.style.setProperty('--regionColor',colors[idx]);
        g.querySelector('.regionNumber').textContent=label;
      }
      html('surveyScale',low===high?'Alle fem regioner har samme værdi.':'<span>'+value(low,key)+'</span><i aria-hidden="true"></i><span>'+value(high,key)+'</span>');
      say('chosenRegion',region);
      html('surveyValues',Object.keys(metrics).map(k=>'<tr'+(key===k?' class="chosen"':'')+'><th scope="row">'+metrics[k][0]+'</th><td>'+value(areas[region][k],k)+'</td><td>'+value(areas[DK][k],k)+'</td></tr>').join(''));
      say('regionDefinition',metrics[key][1]);
    }
    choice.onchange=metric.onchange=render;
    render();
    $('surveyRegions').hidden=$('regionJump').hidden=false;
  }
  function setupThemeLinks(){
    for(const button of document.querySelectorAll('.copyTheme')){
      const url=new URL('https://ai-michelklos.github.io/Dashboard/app/');
      url.searchParams.set('tema',button.dataset.theme);
      const label=button.querySelector('span');
      let reset;
      button.onclick=async()=>{
        clearTimeout(reset);
        try{
          await navigator.clipboard.writeText(url.href);
          label.textContent='Link kopieret';
          reset=setTimeout(()=>{label.textContent='Kopiér link'},2500);
        }catch{
          // In browsers that disallow clipboard writes, let the reader copy manually.
          window.prompt('Kopiér linket til temaet',url.href);
        }
      };
    }
  }
  async function showLinkedSection(){
    // Maps and rankings are hidden until the asynchronous data loads finish.
    await document.fonts?.ready;
    const id=window.location.hash.slice(1);
    const target=$(id==='tabel-1'?'regionalCard':id);
    if(!target)return;
    if(target.closest('[hidden]')){
      warn('Det valgte afsnit er ikke tilgængeligt lige nu.');
      return;
    }
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  async function start(){
    const at=Date.now();
    const [main,dst,status,geo,pend]=await Promise.all([load(root+'dashboard-data.json?v='+at),load('data/jobs-statbank.json?v='+at),load(alt+'jobs/status.json?v='+at).then(s=>s||load(root+'jobs/status.json?v='+at)),load('data/jobs-map.json'),load('data/jobs-pendling.json?v='+at)]);
    const file=async name=>{
      const path='jobs/'+name+'.json?v='+(status?.checkedAt||at);
      let d=await load(root+path);
      if(!d||d.latestPeriod!==status?.sourceStatus[name]?.latestPeriod)d=await load(alt+path)||d;
      return d;
    };
    const [survey,o,e,j,regional,regionTotals]=await Promise.all(['survey','overview','employment','occupations','regional','regionTotals'].map(file));
    say('status','');
    if(!window.Chart)warn('Tidsserierne kunne ikke vises. Prøv at genindlæse siden.');
    if(!status)warn('Kildernes opdateringsstatus er ikke tilgængelig.');
    else{
      say('updated','Jobnet kontrolleret '+new Date(status.checkedAt).toLocaleDateString('da-DK',{dateStyle:'long'}));
      const names={survey:'Rekruttering',overview:'Jobnet',employment:'Beskæftigelse',occupations:'Stillinger'};
      for(const [k,d] of Object.entries({survey,overview:o,employment:e,occupations:j})){
        const info=status.sourceStatus[k];
        if(!d||info?.state!=='ok'||d.latestPeriod!==info.latestPeriod){
          if(k==='survey')say('surveyStatus','Opdateringen af rekrutteringstal er ufuldstændig.');
          else warn(names[k]+': Opdateringen er ufuldstændig.');
        }
      }
    }
    
    const history={};
    main?.vacancies?.labels.forEach((p,i)=>history[p]=main.vacancies.values[i]);
    Object.assign(history,o?.areas[DK]);
    const dates=Object.keys(history).sort(),p=dates.at(-1);
    if(p){
      html('jobCount',kpi('Nyopslåede stillinger',fmt(history[p]),mp(p)+annual(history[p],history[lastYear(p)])));
      line('vacancies',dates,[{label:'Nyopslåede stillinger',data:dates.map(d=>history[d]),borderColor:C.s1,backgroundColor:C.s1,pointRadius:0}]);
    }
    $('jobnetSummary').hidden=$('jobhistorik').hidden=!p;
    const recruitmentCards=recruitmentPanel(survey,main?.failedRecruitment);
    $('surveySummary').hidden=!recruitmentCards.length;
    html('kpis',recruitmentCards.join(''));
    if(status?.sourceStatus?.regional?.state==='stale')say('surveyStatus','Seneste opdatering af regionstal mislykkedes. Her vises de gemte tal fra samme udgivelse.');
    if(status?.sourceStatus?.survey?.checkedAt)say('surveyUpdated','Kontrolleret '+new Date(status.sourceStatus.survey.checkedAt).toLocaleDateString('da-DK',{dateStyle:'long'}));
    if(recruitmentCards.length)regionalOccupations(regional,survey?.latestPeriod||main?.failedRecruitment?.topPeriod,geo);
    if(dst){
      const a=dst.allVacancies,i=a.labels.length-1,year=a.labels.indexOf(lastYear(a.labels[i]));
      const publicCounts=a.count.map((v,k)=>diff(v,a.privateCount[k]));
      const total=a.count[i],priv=a.privateCount[i],pub=publicCounts[i];
      const distribution=v=>v==null||!total?'Andel ikke oplyst':pct(100*v/total)+' af de ledige stillinger';
      say('dstPeriod',qp(a.labels[i])+' · Kvartalstal uden sæsonkorrektion');
      if(dst.meta?.tableUpdated)say('dstUpdated','Statistikbanken opdateret '+new Date(dst.meta.tableUpdated).toLocaleDateString('da-DK',{dateStyle:'long'}));
      html('dstCounts',[
        kpi('Ledige stillinger i alt',fmt(total),'Alle sektorer'+annual(total,a.count[year])),
        kpi('Heraf i den private sektor',fmt(priv),distribution(priv)+annual(priv,a.privateCount[year])),
        kpi('Heraf i den offentlige sektor',fmt(pub),distribution(pub)+annual(pub,publicCounts[year]))
      ].join(''));
      if(a.privateRate?.[i]!=null && total && priv!=null){
        html('rateNote','<strong>Hvad betyder procenterne?</strong> Den private sektor stod for '+pct(100*priv/total)+' af alle ledige stillinger. Ser man på samtlige stillinger i den private sektor, både besatte og ledige, var <strong>'+pct(a.privateRate[i])+'</strong> ledige.');
      }
      sectorVacancies('allVacancies',a,publicCounts);
      say('branchPeriod',qp(dst.privateVacancies.latestPeriod)+' · Antal og andel ledige stillinger i branchen');
      bars('branches',dst.privateVacancies.branches.filter(b=>b.count!=null).map(b=>({label:b.code==='JK'&&b.name==='og medier'?'Branchegruppe J og K':b.name,v:b.count,display:fmt(b.count)+' · '+pct(b.rate)})));
    }else{
      $('dstSummary').hidden=$('branche').hidden=true;warn('Statistikbankens kvartalstal kunne ikke hentes.');
    }
    const u=main?.unemployment;
    if(u?.labels?.length){
      const m=u.labels.at(-1);
      $('people').hidden=false;
      const n=u.total.at(-1);
      html('people','<div class="origin">Ledighed · Månedstal</div><h3>Hvor stor var ledigheden?</h3><p>Jobindsats omregner de ledige timer til fuldtidspersoner og korrigerer for sæsonudsving.</p><div class="numbers">'+kpi('Bruttoledige',fmt(n),mp(m)+' · fuldtidspersoner'+annual(n,u.total[u.labels.indexOf(lastYear(m))]))+'</div><a class="more" href="https://jobindsats.dk/information/om-malinger/om-arbejdsmarked/om-status-pa-arbejdsmarkedet/ledighed-saesonkorrigeret-antal-fuldtidsledige/">Om målingen af ledighed</a>');
    }else warn('Bruttoledighed mangler.');
    
    if(o)explorer(o,j?.latestPeriod===o.latestPeriod?j:null,e,geo);
    else warn('Kommunetallene kunne ikke hentes.');
    if(!commuting(pend,geo))warn('Pendlingstallene kunne ikke hentes.');
    if(recruitmentCards.length)surveyRegions(regionTotals,survey,geo,status);
    $('stillinger').hidden=$('fag').hidden&&$('jobhistorik').hidden;
    for(const a of document.querySelectorAll('nav a'))a.hidden=$(a.hash.slice(1)).hidden;
  }
  setupThemeLinks();
  start().then(showLinkedSection).catch(error=>{console.error(error);warn('En del af visningen kunne ikke indlæses. Prøv at genindlæse siden.')});
})();
