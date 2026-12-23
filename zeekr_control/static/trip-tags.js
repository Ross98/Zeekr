(function(root){
  'use strict';
  const number=value=>Number.isFinite(value)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(value):'—';
  const parkingGapDuration=seconds=>{if(seconds<60)return `${number(seconds)} 秒`;const minutes=Math.round(seconds/60);return minutes>=60?`${Math.floor(minutes/60)} 小时 ${minutes%60} 分钟`:`${number(seconds/60)} 分钟`;};
  const monthNow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date());
  function freehandVertices(samples){
    if(samples.length<3)return [];
    const first=samples[0],points=[...samples];
    if(Math.hypot(points.at(-1).x-first.x,points.at(-1).y-first.y)<=2)points.pop();
    points.push(first);
    function simplify(tolerance){
      const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
      while(stack.length){
        const [start,end]=stack.pop(),a=points[start],b=points[end],dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
        let farthest=-1,distance=tolerance*tolerance;
        for(let i=start+1;i<end;i++){
          const p=points[i],fraction=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)):0;
          const squared=(p.x-a.x-fraction*dx)**2+(p.y-a.y-fraction*dy)**2;
          if(squared>distance){distance=squared;farthest=i;}
        }
        if(farthest!==-1){keep.add(farthest);stack.push([start,farthest],[farthest,end]);}
      }
      return [...keep].sort((a,b)=>a-b).slice(0,-1).map(index=>points[index]);
    }
    let tolerance=2,ring=simplify(tolerance);
    while(ring.length>100){tolerance*=1.5;ring=simplify(tolerance);}
    const area=Math.abs(ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a.x*b.y-b.x*a.y;},0))/2;
    return ring.length>=3&&area>=20?ring.map(p=>[p.lat,p.lng]):[];
  }
  function placePairGroups(places){
    const groups=new Map();
    for(const place of places){
      const key=place.statistics_key||place.id;
      if(!groups.has(key))groups.set(key,{key,label:place.label,alias:place.commute_alias||'',ids:[]});
      groups.get(key).ids.push(place.id);
    }
    return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,'zh-CN')||a.key.localeCompare(b.key));
  }
  function placePairStatistics(events,places,a,b,direction='both',tag=''){
    const groups=placePairGroups(places),keys=new Map(groups.flatMap(g=>g.ids.map(id=>[id,g.key])));
    const valid=!!a&&!!b&&a!==b&&groups.some(g=>g.key===a)&&groups.some(g=>g.key===b);
    const selected=valid?events.filter(e=>tag==='untagged'?!(e.tags||[]).length:!tag||(e.tags||[]).includes(tag.slice(4))):[];
    const forward=selected.filter(e=>keys.get(e.start_place)===a&&keys.get(e.end_place)===b);
    const backward=selected.filter(e=>keys.get(e.start_place)===b&&keys.get(e.end_place)===a);
    const summarize=rows=>{
      const metric=key=>{const values=rows.map(e=>e[key]).filter(v=>Number.isFinite(v)&&v>=0);return {total:values.length?values.reduce((a,b)=>a+b,0):null,samples:values.length};};
      return {count:rows.length,partial:rows.filter(e=>e.partial).length,start_inferred:rows.filter(e=>e.start_place_evidence?.source==='parking_inferred').length,end_inferred:rows.filter(e=>e.end_place_evidence?.source==='parking_inferred').length,distance:metric('distance_km'),duration:metric('duration_seconds'),energy:metric('estimated_kwh')};
    };
    return {valid,forward:summarize(forward),backward:summarize(backward),total:summarize(direction==='forward'?forward:direction==='backward'?backward:[...forward,...backward])};
  }
  // All buckets use Beijing dates. Missing numeric observations remain missing.
  function tagAnalysis(events,tag,places=[],month=monthNowValue(),now=Date.now()){
    const dateParts=value=>{if(!Number.isFinite(value))return null;const d=new Date(value+8*3600000);return {day:d.getUTCDate(),weekday:d.getUTCDay(),hour:d.getUTCHours(),month:d.toISOString().slice(0,7)};};
    const rows=events.filter(e=>new Set(e.tags||[]).has(tag)),metric=key=>{const values=rows.map(r=>r[key]).filter(v=>Number.isFinite(v)&&v>=0);return {samples:values.length,total:values.length?values.reduce((a,b)=>a+b,0):null,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};};
    const labels=new Map(places.map(p=>[p.id,p])),routes=new Map(),overlap=new Map();let only=0,weekdays=0,dated=0;
    for(const r of rows){const tags=[...new Set(r.tags||[])];if(tags.length===1)only++;for(const t of tags)if(t!==tag)overlap.set(t,(overlap.get(t)||0)+1);const d=dateParts(r.end_time);if(d){dated++;if(d.weekday!==0&&d.weekday!==6)weekdays++;}
      const a=labels.get(r.start_place),b=labels.get(r.end_place);if(a&&b){const keys=[a.statistics_key||a.id,b.statistics_key||b.id].sort(),key=JSON.stringify(keys);if(!routes.has(key)){const names=keys.map(k=>[a,b].find(p=>(p.statistics_key||p.id)===k)?.label||'未知');routes.set(key,{key,label:names.join(' ↔ '),count:0});}routes.get(key).count++;}}
    const today=dateParts(now),days=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
    const cutoff=month<today.month?days:month===today.month?today.day:0;
    const weeks=Array.from({length:Math.ceil(days/7)},(_,i)=>{const start=i*7+1,end=Math.min(days,start+6),known=start<=cutoff,matched=rows.filter(r=>{const d=dateParts(r.end_time);return d&&d.month===month&&d.day>=start&&d.day<=end&&d.day<=cutoff;}),values=matched.map(r=>r.distance_km).filter(v=>Number.isFinite(v)&&v>=0);return {start,end,count:known?matched.length:null,distance:known?(matched.length?(values.length?values.reduce((a,b)=>a+b,0):null):0):null,partial:known&&cutoff<end};});
    const hours=[[0,6,'凌晨'],[6,10,'早间'],[10,14,'午间'],[14,18,'下午'],[18,24,'晚间']].map(([start,end,label])=>({start,end,label,count:rows.filter(r=>{const d=dateParts(r.start_time);return d&&d.hour>=start&&d.hour<end;}).length}));
    return {count:rows.length,share:events.length?rows.length/events.length:0,distance:metric('distance_km'),duration:metric('duration_seconds'),partial:rows.filter(r=>r.partial).length,only,overlap:[...overlap].map(([tag,count])=>({tag,count})).sort((a,b)=>b.count-a.count||a.tag.localeCompare(b.tag)),weekdays,weekends:dated-weekdays,dated,hours,weeks,routes:[...routes.values()].sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key))};
  }
  function monthNowValue(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date());}

  function create({getState,request,escape:esc,active,time}){
    let node=null,owner='',month=monthNow(),data=null,selected=null,tags='',note='',attempted=false,loading=false,busy=false;
    let analysisTag='',overlap='',batchLabel='',checked=new Set(),listScroll=0,tagResize=null;
    let serial=0,writeSerial=0,error='',status='',filter='',completeness='all',groupA='',groupB='',page=0,trashPage=0;
    let routeShown=false,routeBusy=false,routeData=null,routeError='',routeSerial=0,routeMap=null;
    let namePlace=null,nameDraft='',nameRadius=150,namePreview=null;
    let nameShape='circle',nameVertices=[],nameDrawing=false,nameMap=null,nameViewport=null,nameVertex=null,nameFreehand=true;
    let placesShown=false,placesMap=null,placePage=0,focusedPlace=null,focusedRegion=null,placesViewport=null;
    let placesPanelShown=false,placesPanelTab='places',placesPanelScroll=0,placesTableScroll=0;
    let pairA='',pairB='',pairDirection='both',pairTag='';
    let placeRuleDraft={region_id:'',tag:'充电',direction:'arrive',require_charge:true,enabled:true},placeRuleId='',placeRulePreview=null,placeRuleHistory=null,placeRuleDirty=false;
    let toolPanel=null,toolReturn='',toolScroll=0;
    let commuteDraft={home:null,work:null,homeRadius:300,workRadius:300},commuteDirty=false;
    let commuteMap=null,commuteShown=false,placeMode=null,commuteBusy=false;
    let commuteRule=null,ruleLoading=false,ruleSerial=0,commutePreview=null,previewPage=0;
    const context=()=>getState()?.insights_context||'';
    const valid=(token,current,identity)=>token===current&&owner===identity&&context()===identity;
    const button=(label,action,disabled=false,extra='')=>`<button class="button secondary" data-tag="${action}" ${disabled||busy||commuteBusy?'disabled':''} ${extra}>${label}</button>`;
    const options=value=>(data?.groups||[]).map(g=>`<option value="${esc(g.tag)}" ${g.tag===value?'selected':''}>${esc(g.tag)}</option>`).join('');
    const labelList=()=>[...new Set(tags.split(/[,，\n]/).map(s=>s.trim()).filter(Boolean))];
    function syncQuickLabels(){
      const selected=new Set(labelList());
      node?.querySelectorAll('[data-tag="toggle-label"]').forEach(button=>{
        const used=selected.has(button.dataset.label);
        button.setAttribute('aria-pressed',String(used));
        button.setAttribute('aria-label',`${used?'取消':'选择'}标签 ${button.dataset.label}`);
      });
    }
    const tripDate=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
    function closeRoute(){routeSerial++;routeShown=routeBusy=false;routeData=null;routeError='';routeMap?.remove();routeMap=null;}
    function closeCommuteMap(){commuteMap?.remove();commuteMap=null;commuteShown=false;placeMode=null;}
    function syncCommuteRule(){
      if(commuteDirty)return;
      const rule=commuteRule||data?.commute_rule;
      commuteDraft={home:rule?.home?{latitude:rule.home.latitude,longitude:rule.home.longitude}:null,
        work:rule?.work?{latitude:rule.work.latitude,longitude:rule.work.longitude}:null,
        homeRadius:rule?.home?.radius_m||300,workRadius:rule?.work?.radius_m||300,homeRegion:data?.place_statistics?.commute_place_regions?.home||'',workRegion:data?.place_statistics?.commute_place_regions?.work||''};
    }
    const regionName=r=>r.display_name||r.name;
    const placeLabel=id=>data?.place_statistics?.places.find(p=>p.id===id)?.label||'未知';
    const placeLink=id=>data?.place_statistics?.places.some(p=>p.id===id)?`<button type="button" class="tag-place-link" data-tag="place-focus" data-id="${esc(id)}" aria-label="在地图定位 ${esc(placeLabel(id))}" ${busy?'disabled':''}>${esc(placeLabel(id))}</button>`:esc(placeLabel(id));
    const endpointLabel=(row,side)=>{
      if(row.manual_place_labels?.[side])return esc(row.manual_place_labels[side]);
      const resolved=row.resolved_places?.[side];
      // A per-record label is not a replacement GPS point or a global place name.
      if(resolved?.evidence==='adjacent_charge')return `<span title="根据相邻充电记录识别">${esc(resolved.label)}</span>`;
      if(resolved&&['confirmed','rejected'].includes(resolved.decision))return esc(resolved.label);
      return placeLink(row[side+'_place']);
    };
    function closeNameEditor(){nameMap?.remove();nameMap=null;namePlace=null;nameDraft='';namePreview=null;nameVertices=[];nameDrawing=false;nameVertex=null;nameViewport=null;}
    function closePlacesMap(){pairA=pairB=pairTag='';pairDirection='both';placesPanelShown=false;placesPanelTab='places';placesPanelScroll=placesTableScroll=0;closeNameEditor();placesMap?.remove();placesMap=null;placesShown=false;placePage=0;focusedPlace=focusedRegion=placesViewport=null;namePlace=null;nameDraft='';namePreview=null;}
    function selectMapPlace(id,region=false){
      focusedPlace=region?null:id;focusedRegion=region?id:null;placesViewport=null;
      placesPanelShown=placesShown=true;placesMap?.remove();placesMap=null;
    }
    function focusPlace(id,region=false){
      const items=region?data?.place_statistics?.name_regions:data?.place_statistics?.places;
      if(!items?.some(p=>p.id===id))return;
      if(namePlace&&(region?(namePlace.region_id||namePlace.manual_name_id)!==id:namePlace.id!==id))closeNameEditor();
      toolPanel=null;selectMapPlace(id,region);paint();
      const map=node.querySelector('#tag-places-map');map?.focus({preventScroll:true});map?.scrollIntoView({block:'center'});
    }
    function regionLayer(map,region,color='#20776e'){
      return region.shape==='polygon'?L.polygon(region.vertices,{color,fillOpacity:.12}).addTo(map):
        L.circle([region.latitude,region.longitude],{radius:region.radius_m||150,color,fillOpacity:.12}).addTo(map);
    }
    function invalidateName(){namePreview=null;}
    function openNameEditor(place){
      closeNameEditor();namePlace=place;nameDraft=place.name_source==='manual'?place.label:'';
      nameRadius=place.name_radius_m||150;nameShape=place.name_shape||'circle';
      nameVertices=(place.name_vertices||[]).map(p=>[...p]);nameDrawing=false;
      selectMapPlace(place.region_id||place.id,Boolean(place.region_id));paint();
      node.querySelector('#tag-place-name')?.focus({preventScroll:true});
      node.querySelector('#tag-place-name-editor')?.scrollIntoView({block:'nearest'});
    }
    function unknownEndpoints(){
      const rows=[];
      for(const row of data.events){
        for(const side of ['start','end']){
          if(row.manual_place_labels?.[side])continue;
          const place=row.resolved_places?.[side];
          if(place?place.source!=='unknown':row[side+'_place'])continue;
          const reason=place?.decision==='rejected'?'已拒绝自动匹配':row[side+'_place']?'未命名':'缺少可信定位';
          rows.push({row,side,reason});
        }
      }
      return rows;
    }
    function unknownView(rows){
      if(!rows.length)return '<p class="insight-note">本月行程没有待处理的未知地点。</p>';
      const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
      return `<p class="insight-note">按本月行程起终点列出。缺少可信定位时，可选择已有地点，仅确认本次名称，不补写 GPS。</p>
        <div class="tag-place-routes">${rows.map(({row,side,reason})=>{
          const label=side==='start'?'起点':'终点';
          const when=stamp.format(row.start_time??row.end_time);
          return `<p><span>${when} · ${label} · ${reason}<br>${endpointLabel(row,'start')} → ${endpointLabel(row,'end')}</span>
            ${button('修正'+label,'unknown-edit',false,`data-id="${esc(row.id)}" data-side="${side}"`)}</p>`;
        }).join('')}</div>`;
    }
    function placesView(){
      const stats=data?.place_statistics;if(!stats)return '';
      const unknown=unknownEndpoints();
      const places=[...stats.places].sort((a,b)=>(b.departures+b.arrivals)-(a.departures+a.arrivals)||a.id.localeCompare(b.id));
      const regions=stats.name_regions||[],ids=new Set(regions.map(r=>r.id));
      const labels=regions.filter(r=>!ids.has(r.inherited_region_id)),children=new Map();
      for(const r of regions)if(ids.has(r.inherited_region_id))children.set(r.inherited_region_id,(children.get(r.inherited_region_id)||0)+1);
      const pages=Math.max(1,Math.ceil(places.length/20));placePage=Math.min(placePage,pages-1);
      return `<div id="tag-place-statistics">
        <dialog id="tag-place-panel" class="tag-place-panel ${placesPanelTab==='auto'?'tag-rule-management':''}" aria-labelledby="tag-place-panel-title">
        <div class="tag-place-panel-header"><div><h3 id="tag-place-panel-title">地点统计与管理</h3><p class="insight-note">${esc(month)} · ${places.length} 个参考地点</p></div>${button('关闭地点面板','places-panel-close',false,'id="tag-places-panel-close" autofocus')}</div>
        <div class="tag-place-panel-body">
        ${status?`<p role="status" class="insight-note">${esc(status)}</p>`:''}${error?`<p role="alert" class="notice error">${esc(error)}</p>`:''}
        <div class="insight-actions tag-place-panel-tabs" role="group" aria-label="地点分类">${[['places','本月地点'],['unknown',`未知地点（${unknown.length}）`],['regions','已保存区域'],['routes','常见方向'],['pair','两地点统计'],['auto','自动标注规则']].map(([key,label])=>button(label,'places-panel-tab',false,`data-id="${key}" aria-pressed="${placesPanelTab===key}"`)).join('')}</div>
        ${placesPanelTab==='unknown'?unknownView(unknown):''}
        <details class="tag-place-statistics-notes" ${placesPanelTab==='auto'?'hidden':''}><summary>统计说明 · 未知出发 ${stats.unknown_departures} 次 / 到达 ${stats.unknown_arrivals} 次</summary>
        <p class="insight-note">已命名区域内的起止点共用地点标签，历史与后续月份自动匹配；按点位圆心判断区域归属，圆心在多边形边界上也算范围内；圆心在外仅圆边重叠不归入。未命名点仍按固定中心 ${stats.radius_m} 米分组，不沿相邻点串联合并。使用起止三分钟内的可信采样，原始坐标保留。</p>
        <p class="insight-note">名称优先使用手动命名，其次按当前设置匹配家／公司，再采用已有可信地址。地址带“附近”，无法确认时保留编号；读取统计不会额外查询地址。</p>
        <p class="insight-note">出发地点未知 ${stats.unknown_departures} 次 · 到达地点未知 ${stats.unknown_arrivals} 次。完整与片段均按有效端点计入；次数表示行程端点，不表示停车时长。</p></details>
        <div ${placesPanelTab!=='places'?'hidden':''}>
        ${places.length?`<div class="tag-place-table-scroll" role="region" tabindex="0" aria-label="本月地点列表"><table class="tag-place-table"><thead><tr><th scope="col">地点</th><th scope="col">出发</th><th scope="col">到达</th><th scope="col">名称</th></tr></thead><tbody>${places.slice(placePage*20,placePage*20+20).map(p=>`<tr><th scope="row">${placeLink(p.id)}<small class="tag-place-source">${({manual:'手动名称',commute:'按当前设置',address:'已有地址',reference:'参考编号'})[p.name_source]||'参考编号'}</small></th><td>${p.departures}</td><td>${p.arrivals}</td><td>${button('改名','place-name-edit',!p.name_key,`data-id="${esc(p.id)}" aria-label="修改地点名称 ${esc(p.label)}"`)}</td></tr>`).join('')}</tbody></table></div>${pages>1?`<div class="insight-pagination">${button('上一页地点','places-previous',placePage===0)}<span>${placePage+1} / ${pages}</span>${button('下一页地点','places-next',placePage+1===pages)}</div>`:''}`:'<p>本月暂无可信起止定位，仍可创建或管理地点区域。</p>'}
        </div><div ${placesPanelTab!=='regions'?'hidden':''}><h4>已保存地点区域</h4><p class="insight-note">区域跨月保留，本月没有行程也可修改。已归入的点位合并显示在所属区域下；区域外的同名点位分别保留。</p>
        <div class="tag-region-list">${labels.map(r=>`<div><button type="button" class="tag-place-link" data-tag="region-focus" data-id="${esc(r.id)}" aria-label="在地图定位 ${esc(regionName(r))}">${esc(regionName(r))}</button><span>${r.inherited_region_id?'归属自定义区域 · ':''}${r.shape==='polygon'?`多边形 · ${r.vertices.length} 个顶点`:`圆形 · ${r.radius_m||150} 米`}${children.has(r.id)?` · 已归入 ${children.get(r.id)} 个点位`:''}</span>${button(r.inherited_region_id?'编辑归属区域':'编辑区域','region-edit',false,`data-id="${esc(r.id)}" aria-label="编辑区域 ${esc(regionName(r))}"`)}</div>`).join('')||'<p class="insight-note">暂无已保存区域。</p>'}</div>
        <div class="insight-actions">${button('新建多边形地点','region-new')}${button('撤销地点操作','place-name-undo',!stats.name_can_undo)}</div></div>
        <div ${placesPanelTab!=='routes'?'hidden':''}><h4>常见方向</h4>${stats.routes.length?`<div class="tag-place-routes">${stats.routes.slice(0,10).map(r=>`<p><span>${placeLink(r.start_place)} → ${placeLink(r.end_place)}</span><strong>${r.count} 趟</strong></p>`).join('')}</div><p class="insight-note">按方向分别统计，仅列次数最多的前 10 组；缺少任一端点不计入方向。同地点往返也保留。</p>`:'<p class="insight-note">尚无两端都能归类的行程。</p>'}</div>
        <div ${placesPanelTab!=='pair'?'hidden':''}>${pairStatisticsView()}</div>
        ${placesPanelTab==='auto'?window.PlaceTagRuleView.render({data,draft:placeRuleDraft,id:placeRuleId,preview:placeRulePreview,history:placeRuleHistory,dirty:placeRuleDirty,busy,escape:esc,time,button}):''}
        ${namePlace?nameEditor():''}
        <div class="insight-actions" ${placesPanelTab==='auto'?'hidden':''}>${button(placesShown?'隐藏地点地图':'查看地点地图','places-map',!places.length&&!regions.length)}${placesShown?button('查看全部地点','places-all'):''}</div>${placesShown?'<p class="insight-note">点地点名称可放大定位；点编号查看详情和地图网站跳转。小点为本月实际起止观测。</p><div id="tag-places-map" role="region" tabindex="0" aria-label="本月地点地图"></div>':''}
        </div></dialog></div>`;
    }
    function pairStatisticsView(){
      const places=data?.place_statistics?.places||[],groups=placePairGroups(places),keys=new Set(groups.map(g=>g.key));
      if(!keys.has(pairA))pairA='';if(!keys.has(pairB))pairB='';
      if(pairTag&&pairTag!=='untagged'&&!data.groups.some(g=>'tag:'+g.tag===pairTag))pairTag='';
      const optionList=value=>'<option value="">选择地点标签</option>'+groups.map(g=>`<option value="${esc(g.key)}" ${value===g.key?'selected':''}>${esc(g.label)}${g.alias&&g.label!==g.alias?`（${esc(g.alias)}）`:''}${groups.filter(other=>other.label===g.label).length>1?` · 地点 ${groups.indexOf(g)+1}`:''}</option>`).join('');
      const stats=placePairStatistics(data.events,places,pairA,pairB,pairDirection,pairTag);
      const name=key=>{const group=groups.find(g=>g.key===key);return group?group.label+(group.alias&&group.label!==group.alias?'（'+group.alias+'）':''):'未选择';};
      const metric=(value,unit,divisor=1)=>`${number(value.total===null?null:value.total/divisor)} ${unit}<small>${value.samples} 趟有效样本</small>`;
      const row=(label,summary)=>`<tr><th scope="row">${esc(label)}</th><td>${summary.count}<small>${summary.partial} 趟片段</small></td><td>${metric(summary.distance,'km')}</td><td>${metric(summary.duration,'分钟',60)}</td><td>${metric(summary.energy,'kWh')}</td></tr>`;
      return `<section id="tag-pair-statistics" aria-label="两地点统计"><h4>两地点统计</h4><p class="insight-note">${esc(month)} · 选择两个地点标签，查看往返或单向的已记录行程。</p><div class="ledger-form"><label>地点 A<select id="tag-pair-a" aria-label="统计地点 A">${optionList(pairA)}</select></label><label>地点 B<select id="tag-pair-b" aria-label="统计地点 B">${optionList(pairB)}</select></label><label>统计方向<select id="tag-pair-direction" aria-label="两地点统计方向"><option value="both" ${pairDirection==='both'?'selected':''}>双向合计</option><option value="forward" ${pairDirection==='forward'?'selected':''}>A → B</option><option value="backward" ${pairDirection==='backward'?'selected':''}>B → A</option></select></label><label>行程标签<select id="tag-pair-tag" aria-label="两地点行程标签"><option value="">全部标签与未标注</option><option value="untagged" ${pairTag==='untagged'?'selected':''}>未标注</option>${data.groups.map(g=>`<option value="${esc('tag:'+g.tag)}" ${pairTag==='tag:'+g.tag?'selected':''}>${esc(g.tag)}</option>`).join('')}</select></label></div>${!stats.valid?'<p class="insight-note">请选择两个不同地点。</p>':`<div class="insight-table-scroll"><table class="tag-place-table tag-pair-table"><thead><tr><th scope="col">方向</th><th scope="col">趟数</th><th scope="col">已记录里程</th><th scope="col">已记录时长</th><th scope="col">电量估算</th></tr></thead><tbody>${row(pairDirection==='both'?'双向合计':pairDirection==='forward'?name(pairA)+' → '+name(pairB):name(pairB)+' → '+name(pairA),stats.total)}${pairDirection==='both'?row(name(pairA)+' → '+name(pairB),stats.forward)+row(name(pairB)+' → '+name(pairA),stats.backward):''}</tbody></table></div><p class="insight-note" role="status">共 ${stats.total.count} 趟，其中 ${stats.total.partial} 趟观测片段；${stats.total.start_inferred} 处起点、${stats.total.end_inferred} 处终点为停车位置推定。</p>${!stats.total.count?'<p class="insight-note">本月没有符合所选地点、方向和标签的行程。</p>':''}`}<p class="insight-note">按结束日期归入本月。片段只累计已观测有效值；每项单列有效样本，— 表示无有效样本。推定位置仍是推定，不补原始定位或缺失指标。电量由 SOC 与容量估算，不是电表计量。</p></section>`;
    }
    function commuteLabelOptions(role){
      const regions=(data?.place_statistics?.name_regions||[]).filter(r=>!r.inherited_region_id);
      const selected=commuteDraft[role+'Region']||'';
      return '<option value="">保留当前地图选点</option>'+regions.map(r=>`<option value="${esc(r.id)}" ${selected===r.id?'selected':''}>${esc(regionName(r))}${regions.filter(other=>regionName(other)===regionName(r)).length>1?` · ${r.shape==='polygon'?'区域':number(r.radius_m||150)+' 米'} · 地点 ${regions.indexOf(r)+1}`:''}</option>`).join('');
    }
    function nameEditor(){
      const polygon=nameShape==='polygon',ready=!polygon||nameVertices.length>=3&&!nameDrawing;
      const conflicts=namePreview?.conflicts||[],blocking=polygon&&conflicts.some(c=>c.shape==='polygon');
      return `<div id="tag-place-name-editor" role="group" aria-labelledby="tag-place-name-heading"><h4 id="tag-place-name-heading">修改地点名称 · ${esc(namePlace.label)}</h4><label>地点名称<input id="tag-place-name" aria-label="地点名称" maxlength="40" value="${esc(nameDraft)}" ${busy?'disabled':''}></label>
        <label>区域形状<select id="tag-name-shape" aria-label="区域形状" ${busy?'disabled':''}>${[['circle','圆形范围'],['polygon','自定义多边形']].map(([value,label])=>`<option value="${value}" ${nameShape===value?'selected':''} ${value==='circle'&&namePlace.isNew?'disabled':''}>${label}</option>`).join('')}</select></label>
        ${polygon?`<p class="insight-note">${nameDrawing?(nameFreehand?'按住鼠标左键沿边界连续圈画，松开后自动闭合。圈画时地图不随鼠标平移。':'点击地图添加顶点，按顺序沿边界绘制，再按“闭合区域”。'):'可拖动顶点调整边界，点顶点选中后可删除。要重新圈画，请按“重新圈画”；浏览地图时可拖动地图平移。'}按点位圆心判断归属，圆心在边界上也归入；圆边重叠但圆心在外不归入。</p>
        <label>绘制方式<select id="tag-region-method" aria-label="绘制方式" ${busy?'disabled':''}><option value="freehand" ${nameFreehand?'selected':''}>鼠标连续圈画</option><option value="points" ${!nameFreehand?'selected':''}>逐点绘制</option></select></label>
        <div class="insight-actions">${nameFreehand?button('重新圈画','region-freehand'):button(nameDrawing?'闭合区域':'继续添加顶点',nameDrawing?'region-finish':'region-draw',nameDrawing&&nameVertices.length<3)}${button('浏览地图','region-browse')}${button('撤回最后一个点','region-pop',!nameVertices.length)}${button('重新绘制','region-reset')}</div>
        <div id="tag-name-map" class="${nameDrawing&&nameFreehand?'region-freehand':''}" role="region" tabindex="0" aria-label="地点区域绘制地图"></div>
        <div class="tag-vertex-controls"><label>选择顶点<select id="tag-region-vertex" aria-label="选择顶点" ${busy?'disabled':''}><option value="">未选择</option>${nameVertices.map((_,i)=>`<option value="${i}" ${nameVertex===i?'selected':''}>顶点 ${i+1}</option>`).join('')}</select></label>${button('删除选中顶点','region-delete-vertex',nameVertex===null)}${button('将地图中心加入边界','region-add-center',nameFreehand||!nameDrawing||nameVertices.length>=100)}</div><p class="insight-note">${nameVertices.length} 个顶点。圈画松开后自动闭合，细小抖动会整理为可调整的顶点。小点为本月实际起止观测；其他已保存区域作为边界参考。</p>`:
        `<label>命名匹配范围<select id="tag-name-radius" aria-label="命名匹配范围" ${busy?'disabled':''}>${[25,50,100,150].map(r=>`<option value="${r}" ${nameRadius===r?'selected':''}>${r} 米</option>`).join('')}</select></label>`}
        <p class="insight-note">先预览本月受影响行程，保存后历史与新行程按区域自动命名。预览不改记录，恢复自动名称只清除这个区域的手动标签。</p>
        ${namePreview?`<div id="tag-name-preview"><p>本月可能影响 ${namePreview.affected_count} 趟行程 · ${polygon?`多边形 ${namePreview.vertex_count} 个顶点`:`命名范围 ${namePreview.radius_m} 米`}</p>${conflicts.length?`<p class="notice ${blocking?'error':''}">与 ${conflicts.map(c=>esc(c.name)).join('、')} 的命名范围重叠；${blocking?'多边形之间不能重叠，请调整边界后重新预览。':polygon||conflicts.some(c=>c.shape==='polygon')?'可以保存，圆心落入多边形的点位采用多边形名称，圆心在外保留圆形名称。':'可以保存，重叠的圆形范围按最近中心归属。'}</p>`:''}<div class="report-event-list">${namePreview.affected.slice(0,20).map(r=>`<article><span>${esc(time(data.events.find(e=>e.id===r.id)?.end_time))}</span><span>${r.sides.map(side=>side==='start'?'出发':'到达').join('、')} · ${r.within_range?'范围内':'调整后在范围外'}</span></article>`).join('')}</div>${namePreview.affected_count>20?'<p>仅展示前 20 趟；数量为本月全部可能受影响行程。</p>':''}</div>`:''}
        <div class="insight-actions">${button('预览影响行程','place-name-preview',loading||!ready)}${button('保存地点名称','place-name-save',loading||!ready||!namePreview||blocking)}${namePlace.manual_name_id?button('恢复自动名称','place-name-clear',loading):''}${button('取消地点命名','place-name-cancel')}</div></div>`;
    }
    function paintNameMap(){
      const el=node?.querySelector('#tag-name-map');if(!el||nameMap)return;
      nameMap=AmapMaps.createMap(el,{scrollWheelZoom:false,doubleClickZoom:false});AmapMaps.addTiles(nameMap);
      const regions=data.place_statistics.name_regions||[],points=data.place_statistics.observed_points||[];
      for(const region of regions){
        if(region.id===namePlace.region_id||region.id===namePlace.manual_name_id)continue;
        regionLayer(nameMap,region,'#66746e').bindTooltip(esc(regionName(region)));
      }
      for(const p of points)L.circleMarker([p.latitude,p.longitude],{radius:3,color:'#16594f',fillOpacity:.6}).addTo(nameMap);
      if(nameVertices.length>=3)L.polygon(nameVertices,{color:'#20776e',fillOpacity:.16,interactive:false}).addTo(nameMap);
      else if(nameVertices.length)L.polyline(nameVertices,{color:'#20776e',interactive:false}).addTo(nameMap);
      nameVertices.forEach((point,index)=>{
        const icon=L.divIcon({className:'tag-place-marker',html:`<span>${index+1}</span>`,iconSize:[32,32],iconAnchor:[16,16]});
        L.marker(point,{draggable:!busy,icon,title:`区域顶点 ${index+1}`}).addTo(nameMap).on('dragend',event=>{
          if(busy)return;const p=event.target.getLatLng();nameVertices[index]=[p.lat,p.lng];nameVertex=index;invalidateName();paint();
        }).on('click',()=>{if(busy)return;nameVertex=index;paint();});
      });
      if(nameViewport)nameMap.setView(nameViewport.center,nameViewport.zoom,{animate:false});
      else if(nameVertices.length>=3)nameMap.fitBounds(nameVertices,{padding:[40,40],maxZoom:18});
      else if(namePlace.latitude!==undefined)nameMap.setView([namePlace.latitude,namePlace.longitude],17);
      else if(points.length)nameMap.fitBounds(points.map(p=>[p.latitude,p.longitude]),{padding:[40,40],maxZoom:17});
      else if(regions.length)nameMap.setView([regions[0].latitude,regions[0].longitude],16);
      else nameMap.setView([35,105],4);
      if(nameFreehand&&nameDrawing&&!busy){nameMap.dragging.disable();bindFreehand(el,nameMap);}
      nameMap.on('click',event=>{if(!nameDrawing||nameFreehand||busy||nameVertices.length>=100)return;nameVertices.push([event.latlng.lat,event.latlng.lng]);nameVertex=nameVertices.length-1;invalidateName();paint();});
    }
    function bindFreehand(el,map){
      let pointer=null,stroke=[],line=null;
      function add(event){
        const pixel=map.mouseEventToContainerPoint(event),point=map.containerPointToLatLng(pixel),previous=stroke.at(-1);
        if(previous&&Math.hypot(previous.x-pixel.x,previous.y-pixel.y)<2)return;
        const sample={x:pixel.x,y:pixel.y,lat:point.lat,lng:point.lng};
        if(stroke.length<8192)stroke.push(sample);else stroke[stroke.length-1]=sample;
        line.setLatLngs(stroke.map(p=>[p.lat,p.lng]));
      }
      function cancel(){pointer=null;line?.remove();line=null;stroke=[];}
      el.addEventListener('pointerdown',event=>{
        if(event.button!==0||event.pointerType!=='mouse'||pointer!==null||event.target.closest('.leaflet-control,.leaflet-marker-icon'))return;
        event.preventDefault();event.stopPropagation();pointer=event.pointerId;stroke=[];
        el.setPointerCapture(pointer);line=L.polyline([],{color:'#20776e',weight:3,interactive:false}).addTo(map);add(event);
      },true);
      el.addEventListener('pointermove',event=>{if(event.pointerId!==pointer)return;event.preventDefault();event.stopPropagation();add(event);},true);
      el.addEventListener('pointerup',event=>{
        if(event.pointerId!==pointer)return;event.preventDefault();event.stopPropagation();add(event);
        const vertices=freehandVertices(stroke),capture=pointer;cancel();el.releasePointerCapture(capture);
        if(vertices.length){nameVertices=vertices;nameDrawing=false;nameVertex=null;invalidateName();error='';}
        else error='圈画太小或没有围成区域，请按住鼠标重新圈画。';
        paint();
      },true);
      el.addEventListener('pointercancel',cancel);
      el.addEventListener('lostpointercapture',cancel);
      el.addEventListener('keydown',event=>{if(event.key==='Escape'&&pointer!==null){const capture=pointer;cancel();el.releasePointerCapture(capture);event.preventDefault();}},true);
    }
    function paintPlacesMap(){
      const el=node?.querySelector('#tag-places-map'),places=data?.place_statistics?.places||[],regions=data?.place_statistics?.name_regions||[];if(!el||(!places.length&&!regions.length)||placesMap)return;
      placesMap=AmapMaps.createMap(el,{scrollWheelZoom:false});
      AmapMaps.addTiles(placesMap);
      const bounds=[],markers=new Map(),regionLayers=new Map();
      for(const region of regions){
        const layer=regionLayer(placesMap,region).bindTooltip(esc(regionName(region)))
          .bindPopup(`<strong>${esc(regionName(region))}</strong><p>已保存地点区域 · ${region.shape==='polygon'?'自定义多边形':(region.radius_m||150)+' 米圆形范围'}</p>`);
        layer.on('click',()=>focusPlace(region.id,true));regionLayers.set(region.id,layer);
        bounds.push(...(region.shape==='polygon'?region.vertices:[[region.latitude,region.longitude]]));
      }
      for(const p of data.place_statistics.observed_points||[])L.circleMarker([p.latitude,p.longitude],{radius:3,color:'#16594f',fillOpacity:.6}).addTo(placesMap);
      for(const [index,p] of places.entries()){
        const center=[p.latitude,p.longitude];bounds.push(center);
        if(p.name_shape==='polygon')L.polygon(p.name_vertices,{color:'#20776e',fillOpacity:.12}).addTo(placesMap);else L.circle(center,{radius:p.name_radius_m||data.place_statistics.radius_m,color:'#20776e',fillOpacity:.12}).addTo(placesMap);
        const icon=L.divIcon({className:'tag-place-marker',html:`<span>${index+1}</span>`,iconSize:[32,32],iconAnchor:[16,16]});
        const href=`https://uri.amap.com/marker?position=${p.longitude},${p.latitude}&coordinate=wgs84&name=${encodeURIComponent(p.display_name||p.name||"地点")}`;
        const marker=L.marker(center,{icon,title:p.label}).addTo(placesMap)
          .bindTooltip(esc(p.label))
          .bindPopup(`<strong>${esc(p.label)}</strong><p>出发 ${p.departures} 次 · 到达 ${p.arrivals} 次<br>归并范围 ${p.name_shape==='polygon'?'自定义多边形':(p.name_radius_m||data.place_statistics.radius_m)+' 米'}</p><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">打开地图网站</a>`);
        marker.on('click',()=>focusPlace(p.id));markers.set(p.id,marker);
      }
      const selectedPlace=places.find(p=>p.id===focusedPlace),selectedRegion=regions.find(r=>r.id===focusedRegion);
      if(placesViewport)placesMap.setView(placesViewport.center,placesViewport.zoom,{animate:false});
      else if(selectedRegion?.shape==='polygon')placesMap.fitBounds(selectedRegion.vertices,{padding:[35,35],maxZoom:18,animate:false});
      else if(selectedRegion)placesMap.setView([selectedRegion.latitude,selectedRegion.longitude],17,{animate:false});
      else if(selectedPlace)placesMap.setView([selectedPlace.latitude,selectedPlace.longitude],17,{animate:false});
      else if(bounds.length===1)placesMap.setView(bounds[0],16);else placesMap.fitBounds(bounds,{padding:[35,35],maxZoom:16});
      if(selectedPlace)markers.get(selectedPlace.id)?.openPopup();
      if(selectedRegion)regionLayers.get(selectedRegion.id)?.openPopup();
    }

    function commuteEvidence(row){
      const evidence=row.commute_evidence;
      if(!evidence)return row.commute_reason==='insufficient'?'<p class="insight-note">起止位置证据不足，等待采样补齐后重试。</p>':'';
      const backward=evidence.direction==='backward',direction=(backward?'返程':'去程')+(row.commute_reason==='outside'?'范围对照':'');
      const facts=evidence.direction?`${direction} · 起点距${backward?'公司':'家'}中心 ${number(evidence.start_distance_m)} 米（范围 ${number(evidence.start_radius_m)} 米）；终点距${backward?'家':'公司'}中心 ${number(evidence.end_distance_m)} 米（范围 ${number(evidence.end_radius_m)} 米）。`:evidence.legacy?'历史判定保留；方向信息未记录。':'';
      const reason=row.commute_reason==='insufficient'?'起止位置证据不足，等待采样补齐后重试。':row.commute_reason==='outside'?'位置未同时进入家和公司范围；采样变化后重试。':'';
      return `<p class="insight-note">${esc(facts)} ${esc(reason)} ${(evidence.partial||row.partial)?'仅观测片段位置匹配，不能确认完整通勤。':''}${row.commute_excluded?'本趟已手动排除，历史重判也会保留。':''}</p>`;
    }
    function previewView(){
      if(!commutePreview)return '';
      const {counts,rows,date}=commutePreview,pages=Math.max(1,Math.ceil(rows.length/20));
      previewPage=Math.max(0,Math.min(previewPage,pages-1));
      return `<div id="commute-preview"><h4>${esc(date.slice(0,7))} 历史重判预览</h4><p>共 ${rows.length} 条 · 新增 ${counts.add} 条 · 移除 ${counts.remove} 条 · 不变 ${counts.unchanged} 条 · 手动排除 ${counts.excluded} 条 · 证据不足 ${counts.insufficient} 条。</p><p class="insight-note">使用已保存的当前规则重判本月自动标签。手工标签、备注与手动排除保留；证据不足数量包含在上述分类中。</p><div class="insight-table-scroll"><table class="tag-place-table"><thead><tr><th>结束时间</th><th>标签变化</th><th>判定依据</th></tr></thead><tbody>${rows.slice(previewPage*20,previewPage*20+20).map(row=>`<tr><td>${esc(time(row.end_time))}</td><td>${({add:'新增自动通勤',remove:'移除自动通勤',unchanged:'不变',excluded:'保留手动排除'})[row.change]}</td><td>${row.result==='insufficient'?'证据不足':`${row.direction==='backward'?'返程':'去程'} · 起点 ${number(row.start_distance_m)} / ${number(row.start_radius_m)} 米 · 终点 ${number(row.end_distance_m)} / ${number(row.end_radius_m)} 米 · ${row.result==='matched'?'位置匹配':'超出范围'}`}${row.partial?' · 观测片段':''}</td></tr>`).join('')}</tbody></table></div>${pages>1?`<div class="insight-pagination">${button('上一页重判预览','commute-preview-previous',previewPage===0)}<span>${previewPage+1} / ${pages}</span>${button('下一页重判预览','commute-preview-next',previewPage+1===pages)}</div>`:''}<div class="insight-actions">${button('应用本月历史重判','commute-apply',commuteBusy||commuteDirty)}${button('取消历史重判','commute-preview-cancel',commuteBusy)}</div></div>`;
    }
    function commuteView(){
      const rule=commuteRule||data?.commute_rule||{},ready=!!commuteRule;
      return `<section class="card insight-panel"><div class="insight-heading"><h3>通勤自动标注</h3><span class="insight-badge">${!ready?'待读取':rule.deleted?'已删除':rule.enabled?'运行中':rule.revision?'已暂停':'未设置'}</span></div>
        <p class="insight-note">可从已保存地点标签选择家和公司，也可在地图上选点。采集后台对近期结束行程匹配可信起止位置，两个方向都可自动标“通勤”；证据不足时等待采样后重试。位置匹配不代表已确认完整通勤。</p>
        <div class="insight-actions">${button('重新读取通勤设置','commute-reload',!owner||ruleLoading||commuteBusy)}${ruleLoading?'<span role="status">正在读取通勤设置…</span>':''}</div>
        <div class="ledger-form"><label>家地点标签<select id="commute-home-label" aria-label="家地点标签" ${!ready||commuteBusy?'disabled':''}>${commuteLabelOptions('home')}</select></label><label>公司地点标签<select id="commute-work-label" aria-label="公司地点标签" ${!ready||commuteBusy?'disabled':''}>${commuteLabelOptions('work')}</select></label></div><p class="insight-note">选择标签先更新选点草稿，保存后才生效；匹配范围仍使用下方半径。重新选择当前标签时保留原中心。</p>
        <div class="ledger-form"><label>家范围半径（米）<input id="commute-home-radius" aria-label="家范围半径" type="number" min="100" max="1000" step="50" value="${esc(commuteDraft.homeRadius)}" ${commuteBusy?'disabled':''}></label><label>公司范围半径（米）<input id="commute-work-radius" aria-label="公司范围半径" type="number" min="100" max="1000" step="50" value="${esc(commuteDraft.workRadius)}" ${commuteBusy?'disabled':''}></label></div>
        <p class="insight-note">家：${commuteDraft.home?'已选点':'未选点'} · 公司：${commuteDraft.work?'已选点':'未选点'}。${commuteDirty?'设置有未保存修改。':'范围可在地图上查看后调整。'}</p>
        <div class="insight-actions">${button(commuteShown?'隐藏选点地图':'打开选点地图','commute-map',commuteBusy)}${button('保存通勤规则','commute-save',!owner||!ready||!commuteDraft.home||!commuteDraft.work||commuteBusy||ruleLoading)}${rule.revision&&!rule.deleted?button(rule.enabled?'暂停自动标注':'恢复自动标注',rule.enabled?'commute-pause':'commute-resume',commuteBusy):''}${rule.revision&&!rule.deleted?button('删除通勤规则','commute-delete',commuteBusy):''}</div>
        <p class="insight-note">保存、暂停或删除只影响后续行程；已有自动标签保留。历史纠错请先预览，再应用。</p>
        <div class="insight-actions">${button('预览本月历史重判','commute-preview',!owner||!ready||!rule.enabled||commuteDirty||commuteBusy||!month)}</div>
        ${previewView()}
        ${commuteShown?`<div class="insight-actions"><button class="button secondary" data-tag="commute-place-home" aria-pressed="${placeMode==='home'}" ${commuteBusy?'disabled':''}>选择家地点</button><button class="button secondary" data-tag="commute-place-work" aria-pressed="${placeMode==='work'}" ${commuteBusy?'disabled':''}>选择公司地点</button>${button('将地图中心设为家','commute-center-home',commuteBusy)}${button('将地图中心设为公司','commute-center-work',commuteBusy)}</div><div id="commute-map" aria-label="通勤地点选点地图"></div><p class="insight-note">${placeMode?`点击地图放置${placeMode==='home'?'家':'公司'}地点。放置后退出选点，再次修改请重新按“选择地点”。`:'选点已结束。要修改地点，请先按“选择家地点”或“选择公司地点”。'}也可拖动标记调整中心；键盘可平移地图，再用“将地图中心设为”按钮选点。圆圈是当前匹配边界。</p>`:''}</section>`;
    }
    async function loadCommuteRule(){
      if(!owner||ruleLoading||commuteBusy)return;
      const identity=owner,token=++ruleSerial;ruleLoading=true;paint();
      try{
        const result=await request('/api/insights/commute-rule');
        if(!valid(token,ruleSerial,identity))return;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        commuteRule=result.commute_rule;commutePreview=null;syncCommuteRule();
      }catch(failure){if(valid(token,ruleSerial,identity))error=failure.message;}
      finally{if(valid(token,ruleSerial,identity)){ruleLoading=false;paint();}}
    }
    function paintCommuteMap(){
      const el=node?.querySelector('#commute-map');if(!el||commuteMap)return;
      commuteMap=AmapMaps.createMap(el,{scrollWheelZoom:false});
      AmapMaps.addTiles(commuteMap);
      const points=[commuteDraft.home,commuteDraft.work].filter(Boolean);
      if(points.length===2)commuteMap.fitBounds(points.map(p=>[p.latitude,p.longitude]),{padding:[45,45],maxZoom:15});
      else if(points.length)commuteMap.setView([points[0].latitude,points[0].longitude],14);
      else commuteMap.setView([35,105],4);
      for(const [key,color] of [['home','#20776e'],['work','#bd5a32']]){
        const point=commuteDraft[key];if(!point)continue;
        const center=[point.latitude,point.longitude];
        L.circle(center,{radius:commuteDraft[key+'Radius'],color,fillOpacity:.12}).addTo(commuteMap);
        const icon=L.divIcon({className:`commute-pin commute-pin-${key}`,html:`<span>${key==='home'?'家':'公司'}</span>`,iconSize:[38,38],iconAnchor:[19,19]});
        L.marker(center,{draggable:!commuteBusy,icon,title:key==='home'?'家地点':'公司地点'}).addTo(commuteMap).bindTooltip(key==='home'?'家':'公司').on('dragend',event=>{
          if(commuteBusy)return;const where=event.target.getLatLng();commuteDraft[key]={latitude:where.lat,longitude:where.lng};commuteDraft[key+'Region']='';commuteDirty=true;commutePreview=null;placeMode=null;commuteMap.remove();commuteMap=null;paint();
        });
      }
      commuteMap.on('click',event=>{if(commuteBusy||!placeMode)return;commuteDraft[placeMode]={latitude:event.latlng.lat,longitude:event.latlng.lng};commuteDraft[placeMode+'Region']='';commuteDirty=true;commutePreview=null;placeMode=null;commuteMap.remove();commuteMap=null;paint();});
    }
    function routeView(){
      if(!selected)return '';
      return `<div id="tag-route" class="tag-route"><div class="insight-actions">${routeShown?button('隐藏路线小地图','hide-route'):button('查看路线小地图','show-route')}</div>${routeShown?`${routeBusy?'<p role="status">正在读取本趟路线…</p>':''}${routeError?`<p role="alert" class="notice error">${esc(routeError)}</p>`:''}${routeData?'<div id="tag-route-map" aria-label="本趟采样路线小地图"></div><p class="insight-note">仅连接可信采样点；首末点不一定是真实出发地和目的地。稀疏连线不代表实际道路。</p>':''}`:'<p class="insight-note">位置默认隐藏。点击后才读取本趟采样并加载地图底图。</p>'}</div>`;
    }
    function editorView(){
      return selected?`<section class="card insight-panel"><div class="insight-heading"><h3>标注这趟行程</h3>${button('取消标注','cancel')}</div><p>${esc(time(selected.start_time))} → ${esc(time(selected.end_time))}<br>${number(selected.distance_km)} km · ${number(selected.duration_seconds===null?null:selected.duration_seconds/60)} 分钟 · ${selected.partial?'观测片段':'完整记录'}</p>${selected.automatic_commute?`<p class="insight-note">本趟“通勤”为自动标注；手工标签可另行编辑。</p>${button('取消本趟自动通勤','commute-exclude',false,`data-id="${esc(selected.id)}"`)}`:selected.commute_excluded?button('恢复本趟自动通勤','commute-include',false,`data-id="${esc(selected.id)}"`):''}${(selected.automatic_place_tags||[]).filter(r=>r.result==='matched'||r.excluded).map(r=>`<div class="place-rule-provenance"><p class="insight-note">${esc(r.tag)} · 地点规则 · ${r.excluded?'本趟已排除':esc(window.PlaceTagRuleView?.reasons[r.reason]||'自动匹配')}</p>${button(r.excluded?'恢复本趟地点规则标签':'排除本趟地点规则标签',r.excluded?'place-rule-include':'place-rule-exclude',false,`data-id="${esc(r.rule_id)}"`)}</div>`).join('')}${routeView()}<form id="tag-form" class="ledger-form" novalidate><div class="ledger-wide"><strong>点选已有标签</strong><div class="tag-quick-list">${(data?.suggested_tags||[]).map(tag=>`<button type="button" class="tag-quick" data-tag="toggle-label" data-label="${esc(tag)}" aria-label="${labelList().includes(tag)?'取消':'选择'}标签 ${esc(tag)}" aria-pressed="${labelList().includes(tag)}" ${busy?'disabled':''}>${esc(tag)}</button>`).join('')||'<span class="insight-note">还没有已有标签，可在下方输入新标签。</span>'}</div></div><label class="ledger-wide">行程标签（逗号分隔）<input id="tag-labels" aria-label="行程标签（逗号分隔）" type="text" maxlength="300" value="${esc(tags)}" ${busy?'disabled':''}></label><label class="ledger-wide">行程备注<textarea id="tag-note" aria-label="行程备注" maxlength="1000" rows="3" ${busy?'disabled':''}>${esc(note)}</textarea></label></form><p class="insight-note">可用中文或英文逗号分隔，每趟最多 10 个标签，每个 24 字。留空可清除标签；备注单独保留。</p><div class="insight-actions">${button('保存行程标签','save',loading)}</div></section>`:'';
    }
    function comparisonView(){
      return data?`<section class="card insight-panel"><div class="insight-heading"><h3>同类比较</h3><span class="insight-badge">${data.groups.length} 类标签</span></div>${data.groups.length?`<div class="ledger-form"><label>比较标签 A<select id="tag-group-a" aria-label="比较标签 A">${options(groupA)}</select></label><label>比较标签 B<select id="tag-group-b" aria-label="比较标签 B">${options(groupB)}</select></label></div>`:'<p class="insight-empty">从下方选择行程添加标签，即可比较。</p>'}<div id="tag-comparison"></div><p class="insight-note">完整与片段均按有效观测计入，每项单列样本数；均值表示每条记录的观测值，不代表完整行程均值。SOC 回升不算负耗电。百公里估算使用同一批至少 10 km、SOC 下降至少 3 个百分点且电量可估算的记录，按总估算电量 ÷ 总里程计算。SOC 电量不是电表计量。</p><p class="insight-note">距离、时长、样本量不同都可能影响结果。没有天气、路况或驾驶方式证据，不据此归因或排名。</p></section>`:'';
    }
    function toolsView(){
      if(!toolPanel)return '';
      const title={commute:'通勤设置',comparison:'标签比较',edit:'行程标注'}[toolPanel];
      return `<dialog id="tag-tools-panel" class="tag-place-panel tag-tools-panel" aria-labelledby="tag-tools-title"><div class="tag-place-panel-header"><h3 id="tag-tools-title">${title}</h3>${button('关闭工具面板','tool-close',false,'id="tag-tools-close" autofocus')}</div><div class="tag-place-panel-body">${status?`<p role="status" class="insight-note">${esc(status)}</p>`:''}${error?`<p role="alert" class="notice error">${esc(error)}</p>`:''}${toolPanel==='commute'?`<label class="tag-tool-month">历史重判月份<input id="tag-tools-month" type="month" aria-label="历史重判月份" value="${esc(month)}" ${commuteBusy?'disabled':''}></label>${commuteView()}`:toolPanel==='comparison'?comparisonView():editorView()}</div></dialog>`;
    }
    function closeToolPanel(){
      if(busy||commuteBusy)return;
      if(node.querySelector('#tag-tools-panel')?.contains(document.activeElement))document.activeElement.blur();
      toolPanel=null;paint();node.querySelector('#'+CSS.escape(toolReturn))?.focus({preventScroll:true});
    }
    function paintToolPanel(){
      const panel=node.querySelector('#tag-tools-panel');if(!panel)return;
      panel.showModal();panel.querySelector('.tag-place-panel-body').scrollTop=toolScroll;
      panel.addEventListener('cancel',event=>{event.preventDefault();closeToolPanel();});
      panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();closeToolPanel();}});
    }
    const vocabulary=()=>[...new Set([...(data?.groups||[]).map(g=>g.tag),...(data?.suggested_tags||[]),...(data?.events||[]).flatMap(r=>r.tags||[])])];
    function currentTag(){const tags=vocabulary();if(!tags.includes(analysisTag))analysisTag=tags.includes('通勤')?'通勤':tags[0]||'';return analysisTag;}
    const analysisRows=()=>data?.events.filter(r=>(r.tags||[]).includes(currentTag()))||[];
    function selectedEvents(){return data.events.filter(r=>(!filter||(filter==='untagged'?!r.tags.length:r.tags.includes(filter.slice(4))))&&(completeness==='all'||r.partial===(completeness==='partial'))&&(!overlap||(r.tags.includes(currentTag())&&(overlap==='alone'?new Set(r.tags).size===1:r.tags.includes(overlap)))));}
    function analysisView(){
      const tag=currentTag(),a=tagAnalysis(data.events,tag,data.place_statistics?.places||[],month);
      const counts=vocabulary().map(label=>({label,count:data.events.filter(row=>(row.tags||[]).includes(label)).length}));
      const total=counts.reduce((sum,row)=>sum+row.count,0);
      const color=label=>{const hash=[...label].reduce((value,c)=>(value*31+c.codePointAt(0))>>>0,0);return `color-mix(in srgb,var(--accent) ${[40,32,24,18,12,8][hash%6]}%,var(--paper))`;};
      const percent=v=>number(v*100)+'%',metric=(label,value,unit,samples)=>`<div><span>${label}</span><strong>${number(value)}<small>${unit}</small></strong>${samples===undefined?'':`<small>${samples} 趟有效样本</small>`}</div>`;
      return `<section class="card insight-panel tag-visual-analysis"><div class="insight-heading"><h3>按标签看出行</h3><span class="insight-note">${data.events.length} 趟 · ${total} 次标签标注</span></div>${total?`<div class="tag-share-strip" data-tag-occurrences="${total}" role="group" aria-label="标签标注次数分布">${counts.filter(t=>t.count).map(t=>`<button type="button" data-tag="analysis-segment" data-id="${esc(t.label)}" data-count="${t.count}" style="flex:${t.count};--tag-fill:${color(t.label)}" aria-pressed="${tag===t.label}" aria-label="${esc(t.label)} ${t.count} 趟，标签标注占比 ${percent(t.count/total)}" title="${esc(t.label)} · ${t.count} 趟 · 标签标注占比 ${percent(t.count/total)}">${t.count/total>=.08?esc(t.label):''}</button>`).join('')}</div>`:''}<div class="tag-analysis-tabs" role="group" aria-label="选择分析标签">${counts.map(t=>`<button type="button" data-tag="analysis-select" data-id="${esc(t.label)}" style="--tag-fill:${color(t.label)}" aria-pressed="${tag===t.label}"><i aria-hidden="true"></i><strong>${esc(t.label)}</strong><span>${t.count} 趟 · ${percent(data.events.length?t.count/data.events.length:0)}</span></button>`).join('')||'<p class="insight-note">尚无标签，先为下方行程添加标签。</p>'}</div><div class="insight-heading tag-analysis-title"><h3 data-tag-analysis-title>${tag?esc(tag)+'分析':'标签分析'}</h3><span class="insight-note">${esc(month)}</span></div><div class="tag-analysis-metrics">${metric('累计观测里程',a.distance.total,'km')}${metric('累计观测时长',a.duration.total===null?null:a.duration.total/3600,'小时')}${metric('单趟平均里程',a.distance.mean,'km')}${metric('单趟平均用时',a.duration.mean===null?null:a.duration.mean/60,'分钟')}</div>
      <div class="tag-analysis-charts tag-week-time"><section><div class="insight-heading"><h4>每周变化</h4><span class="insight-note">${a.weeks.some(w=>w.partial)?'当前周截至目前':'按结束日期'}</span></div><div class="tag-trend-pair"><div><span>频次 · 趟</span><svg class="tag-trend-svg" data-series="count" role="img" aria-label="${esc(tag)}每周频次"></svg></div><div><span>里程 · km</span><svg class="tag-trend-svg" data-series="distance" role="img" aria-label="${esc(tag)}每周观测里程"></svg></div></div></section><section><div class="insight-heading"><h4>什么时候出发</h4><span class="insight-note">按出发时间 · 趟</span></div><div class="tag-hour-bars">${a.hours.map(h=>`<div><span>${h.label}<small>${String(h.start).padStart(2,'0')}—${h.end}</small></span><i><b style="width:${a.count?h.count/a.count*100:0}%"></b></i><strong>${h.count}</strong></div>`).join('')}</div></section></div>
      <div class="tag-analysis-charts tag-analysis-bottom"><section><div class="insight-heading"><h4>工作日 / 周末</h4><span class="insight-note">按自然日</span></div><div class="tag-weekday-labels"><span>工作日 ${a.weekdays} 趟</span><span>周末 ${a.weekends} 趟</span></div><div class="tag-weekday-track"><i style="width:${a.dated?a.weekdays/a.dated*100:0}%"></i></div></section><section><div class="insight-heading"><h4>常见路线</h4><span class="insight-note">合并往返方向</span></div><div class="tag-route-ranks">${a.routes.slice(0,3).map(r=>`<div><span>${esc(r.label)}</span><strong>${r.count} 趟</strong><i><b style="width:${a.count?r.count/a.count*100:0}%"></b></i></div>`).join('')||'<p class="insight-note">暂无可归类的起止地点。</p>'}</div></section></div><details class="tag-analysis-notes"><summary>计算依据与数据范围</summary><p>条宽按标签标注次数分配；图例占比以全部行程为分母。一趟可有多个标签，行程占比不相加。${a.partial} 趟为观测片段；累计与均值仅使用有效观测，缺失值不按零计。里程 ${a.distance.samples} 趟、时长 ${a.duration.samples} 趟有效样本。按北京时间结束日期归期，出发时段按开始时间；未来日期留空。地点未知或任一端缺失时不计入路线。</p></details></section>`;
    }
    function paintTrends(){
      if(!data||!node)return;const a=tagAnalysis(data.events,currentTag(),data.place_statistics?.places||[],month);
      node.querySelectorAll('.tag-trend-svg').forEach(svg=>{const w=svg.clientWidth;if(w<40)return;const h=128,left=16,right=w-16,top=24,bottom=94,values=a.weeks.map(r=>r[svg.dataset.series]),maximum=Math.max(1,...values.filter(Number.isFinite));const x=i=>left+i*(right-left)/Math.max(1,values.length-1),y=v=>bottom-v/maximum*(bottom-top);let parts=[],part=[];values.forEach((v,i)=>{if(Number.isFinite(v))part.push(`${x(i)},${y(v)}`);else if(part.length){parts.push(part);part=[];}});if(part.length)parts.push(part);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=`<title>${esc(currentTag())}每周${svg.dataset.series==='count'?'频次':'里程'}</title><path d="M${left} ${bottom}H${right}" fill="none" stroke="var(--line)"/>${parts.map(points=>`<polyline points="${points.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2"/>`).join('')}${a.weeks.map((v,i)=>`<text x="${x(i)}" y="${bottom+22}" text-anchor="${i===0?'start':i===values.length-1?'end':'middle'}">${String(v.start).padStart(2,'0')}</text>${Number.isFinite(values[i])?`<circle cx="${x(i)}" cy="${y(values[i])}" r="3.5" fill="var(--paper)" stroke="var(--accent)" stroke-width="2"><title>${v.start}—${v.end}日：${number(values[i])}${svg.dataset.series==='count'?'趟':'km'}${v.partial?'（截至目前）':''}</title></circle><text x="${x(i)}" y="${y(values[i])-10}" text-anchor="${i===0?'start':i===values.length-1?'end':'middle'}">${number(values[i])}</text>`:''}`).join('')}`;});
    }
    function overlapView(){const tag=currentTag(),a=tagAnalysis(data.events,tag,data.place_statistics?.places||[],month),rows=analysisRows(),shared=a.count-a.only;return `<section class="card insight-panel tag-overlap-card"><div class="insight-heading"><h3>标签重叠</h3><span class="insight-note">${esc(tag)||'尚无标签'} · ${a.count} 趟</span></div><div class="tag-overlap-total"><strong>${shared}<small> 趟</small></strong><span>同时带有其他标签</span></div><div class="tag-overlap-track"><i style="width:${a.count?a.only/a.count*100:0}%"></i></div><div class="tag-overlap-labels"><span>仅当前标签 ${a.only} 趟</span><span>多标签 ${shared} 趟</span></div><div class="tag-overlap-combinations">${[{tag:'alone',label:'仅'+(tag||'当前标签'),count:a.only},...a.overlap.map(o=>({...o,label:tag+' ＋ '+o.tag}))].map(o=>`<button type="button" data-tag="overlap-select" data-id="${esc(o.tag)}" aria-pressed="${overlap===o.tag}"><span>${esc(o.label)}</span><strong>${o.count} 趟</strong><small>${number(a.count?o.count/a.count*100:0)}%</small></button>`).join('')}</div><div class="insight-heading"><h4>对应行程</h4><span class="insight-note">序号 · 点击标注</span></div><div class="tag-overlap-grid" role="region" tabindex="0" aria-label="标签关联行程">${rows.map((r,i)=>button(String(i+1),'edit',false,`data-id="${esc(r.id)}" data-multiple="${new Set(r.tags).size>1}" aria-label="标注第 ${i+1} 趟：${esc(time(r.end_time))}，${esc(r.tags.join('、'))}"`)).join('')||'<span class="insight-note">暂无对应行程。</span>'}</div><div class="tag-overlap-legend"><span>默认：仅当前标签</span><span>高亮：多标签</span></div><div class="tag-overlap-footer">${overlap?button('清除重叠筛选','overlap-clear'):'<span class="insight-note">点击组合，筛选左侧行程。</span>'}</div></section>`;}
    function batchControls(){const all=selectedEvents(),count=all.filter(r=>checked.has(r.id)).length;return `<div class="tag-batch-toolbar"><label><input type="checkbox" id="tag-check-all" ${all.length&&count===all.length?'checked':''} ${busy?'disabled':''}> 全选</label><span>已选 ${count} 趟</span><input id="tag-batch-label" aria-label="批量添加标签" maxlength="24" placeholder="添加标签" value="${esc(batchLabel)}" list="tag-vocabulary" ${busy?'disabled':''}><datalist id="tag-vocabulary">${vocabulary().map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>${button('批量添加','batch-add',!count||!batchLabel.trim())}</div>`;}
    async function batchAdd(){
      if(busy||loading||!data)return;const label=batchLabel.trim(),rows=selectedEvents().filter(r=>checked.has(r.id));if(!rows.length||!label)return;
      if(label.length>24||/[\x00-\x1f]/.test(label)||rows.some(r=>new Set([...(r.manual_tags||r.tags),label]).size>10)){error='标签需为 1–24 字，且每趟最多 10 个标签。';paint();return;}
      const token=++writeSerial,identity=owner;let completed=0;busy=true;error=status='';paint();
      try{for(const row of rows){if(!valid(token,writeSerial,identity))return;const result=await request('/api/insights/trip-tags',{action:'save',id:row.annotation_id,event_id:row.id,tags:[...new Set([...(row.manual_tags||row.tags),label])],note:row.note||'',revision:data.revision,context:identity});if(!valid(token,writeSerial,identity))return;if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');data.revision=result.revision;data.can_undo=result.can_undo;checked.delete(row.id);completed++;}status=`已为 ${completed} 趟添加「${label}」，原有手工标签与备注保留。`;}
      catch(failure){if(valid(token,writeSerial,identity))error=`已完成 ${completed} / ${rows.length} 趟；${failure.message} 未继续后续行程，请重新读取核对。`;}
      finally{if(valid(token,writeSerial,identity)){const batchError=error;await load(true);if(valid(token,writeSerial,identity)){if(batchError)error=batchError;busy=false;paint();}}}
    }

    function paint(){
      return root.RefreshView?root.RefreshView.preserve(node,paintContent):paintContent();
    }
    function paintContent(){
      if(root.deferDateRender?.(paint))return;
      if(!node?.isConnected||!active())return;
      const oldList=node.querySelector('.tag-event-list');if(oldList)listScroll=oldList.scrollTop;
      const focus=node.contains(document.activeElement)?document.activeElement.id:null;
      const oldTools=node.querySelector('#tag-tools-panel');
      if(oldTools?.open){toolScroll=oldTools.querySelector('.tag-place-panel-body').scrollTop;oldTools.close();}
      const oldPanel=node.querySelector('#tag-place-panel');
      if(oldPanel?.open){placesPanelScroll=oldPanel.querySelector('.tag-place-panel-body').scrollTop;placesTableScroll=oldPanel.querySelector('.tag-place-table-scroll')?.scrollTop||0;oldPanel.close();}
      if(nameMap)nameViewport={center:nameMap.getCenter(),zoom:nameMap.getZoom()};nameMap?.remove();nameMap=null;
      routeMap?.remove();routeMap=null;commuteMap?.remove();commuteMap=null;if(placesMap)placesViewport={center:placesMap.getCenter(),zoom:placesMap.getZoom()};placesMap?.remove();placesMap=null;
      node.innerHTML=`<section class="tag-month-panel"><div class="insight-toolbar"><label>标签月份<input id="tag-month" type="month" aria-label="标签月份" value="${esc(month)}" ${busy||commuteBusy?'disabled':''}></label>${button('读取行程标签','load',!owner||!month||loading)}${button('撤销标签操作','undo',!data?.can_undo)}<span class="tag-toolbar-spacer"></span>${button('查看与管理地点','places-panel-open',!data,'id="tag-places-panel-open" aria-haspopup="dialog"')}${button('通勤设置','tool-open',false,'data-id="commute" id="tag-commute-panel-open" aria-haspopup="dialog"')}${button('打开同类比较','tool-open',!data,'data-id="comparison" id="tag-comparison-panel-open" aria-haspopup="dialog"')}</div>${loading?'<p role="status">正在读取…</p>':''}${status&&!placesPanelShown&&!toolPanel?`<p role="status" class="insight-note">${esc(status)}</p>`:''}${error&&!placesPanelShown&&!toolPanel?`<p role="alert" class="notice error">${esc(error)}</p>`:''}${!owner?'<p>连接车辆账号并取得当前车辆绑定后，可管理标签。</p>':''}</section>
        ${data?`<div class="tag-visual-summary"><div><span>本月行程</span><strong>${data.events.length}<small>趟</small></strong></div><div><span>已标注</span><strong>${data.events.filter(r=>r.tags.length).length}<small>趟</small></strong></div><div><span>待标注</span><strong>${data.events.filter(r=>!r.tags.length).length}<small>趟</small></strong></div>${button('去标注剩余行程','show-untagged')}</div>${analysisView()}<div class="tag-work-grid"><section class="card insight-panel tag-trip-work"><div class="insight-heading"><h3>${filter.startsWith('tag:')?esc(filter.slice(4))+'行程':'本月行程'}</h3><span class="insight-note">${selectedEvents().length} 趟</span></div><div class="tag-list-filters"><label>筛选标签<select id="tag-filter" aria-label="筛选标签"><option value="">全部标签与未标注</option><option value="untagged" ${filter==='untagged'?'selected':''}>未标注</option>${vocabulary().map(t=>`<option value="${esc('tag:'+t)}" ${filter==='tag:'+t?'selected':''}>${t==='未标注'?'标签：':''}${esc(t)}</option>`).join('')}</select></label><label>完整性<select id="tag-completeness" aria-label="标签行程完整性">${[['all','全部记录'],['complete','完整记录'],['partial','仅片段']].map(([key,label])=>`<option value="${key}" ${key===completeness?'selected':''}>${label}</option>`).join('')}</select></label></div><div id="tag-batch-controls">${batchControls()}</div><div id="tag-events"></div></section>${overlapView()}</div><div id="tag-trash"></div>`:''}${placesView()}${toolsView()}`;
      paintPlacesPanel();paintToolPanel();paintGroups();paintEvents();paintTrends();paintRoute();paintCommuteMap();paintPlacesMap();paintNameMap();if(focus)document.getElementById(focus)?.focus({preventScroll:true});
    }
    function closePlacesPanel(){
      if(busy||commuteBusy)return;
      placesPanelShown=false;closeNameEditor();placesShown=false;focusedPlace=focusedRegion=placesViewport=null;
      paint();node.querySelector('#tag-places-panel-open')?.focus({preventScroll:true});
    }
    function paintPlacesPanel(){
      const panel=node.querySelector('#tag-place-panel');if(!panel||!placesPanelShown)return;
      panel.showModal();
      panel.querySelector('.tag-place-panel-body').scrollTop=placesPanelScroll;
      const table=panel.querySelector('.tag-place-table-scroll');if(table)table.scrollTop=placesTableScroll;
      panel.addEventListener('cancel',event=>{event.preventDefault();if(!nameDrawing)closePlacesPanel();});
    }
    function paintGroups(){
      const el=node?.querySelector('#tag-comparison');if(!data||!el)return;
      const metric=(label,value,unit,divisor=1)=>`<div><strong>${label}</strong><span>均值 ${number(value.mean===null?null:value.mean/divisor)} ${unit} · 中位 ${number(value.median===null?null:value.median/divisor)} ${unit}</span><span>范围 ${number(value.minimum===null?null:value.minimum/divisor)}–${number(value.maximum===null?null:value.maximum/divisor)} ${unit} · ${value.samples} 个有效样本</span></div>`;
      el.innerHTML=`<div class="tag-comparison">${[groupA,groupB].map((tag,i)=>{
        const g=data.groups.find(g=>g.tag===tag);if(!g)return '';
        return `<article><h4>${i?'B':'A'} · ${esc(tag)}</h4><p>${g.count} 条记录 · 完整 ${g.complete_count} · 片段 ${g.partial_count}</p>${metric('已观测里程',g.distance_km,'km')}${metric('观测时段',g.duration_seconds,'分钟',60)}${metric('观测 SOC 下降',g.soc_consumed,'百分点')}${metric('SOC 电量估算',g.estimated_kwh,'kWh')}<div><strong>百公里电量估算</strong><span>${number(g.efficiency.value)} kWh/100km</span><span>${g.efficiency.samples} 个有效样本 · 合计 ${number(g.efficiency.distance_km)} km</span></div></article>`;
      }).join('')}</div>`;
    }
    function paintRoute(){
      const el=node?.querySelector('#tag-route-map');if(!el||!routeData)return;
      const points=(routeData.observations||[]).filter(p=>p.trusted===true&&p.plottable===true&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
      if(!points.length){el.textContent='本趟暂无位置采样，无法绘制路线。';return;}
      routeMap=AmapMaps.createMap(el,{zoomControl:false,scrollWheelZoom:false});
      AmapMaps.addTiles(routeMap);
      const layer=L.layerGroup().addTo(routeMap);
      const density=RouteQuality.analyze(routeData.observations||[],routeData.segments||[],'state_time');
      density.parts.forEach(part=>L.polyline(part.points.map(p=>[p.latitude,p.longitude]),RouteQuality.lineOptions(part)).addTo(layer));
      for(const [point,label] of [[points[0],'首个采样点'],[points.at(-1),'末个采样点']])
        L.circleMarker([point.latitude,point.longitude],{radius:6,color:'#20776e',fillOpacity:1}).addTo(layer).bindTooltip(label);
      const bounds=points.map(p=>[p.latitude,p.longitude]);
      if(bounds.length===1)routeMap.setView(bounds[0],14);
      else routeMap.fitBounds(bounds,{padding:[24,24],maxZoom:15});
    }
    async function loadRoute(){
      if(!selected||routeShown)return;
      const identity=owner,eventId=selected.id,token=++routeSerial;
      routeShown=routeBusy=true;routeData=null;routeError='';paint();
      try{
        const result=await request(`/api/tracks?date=${encodeURIComponent(tripDate(selected.end_time))}&trip=${encodeURIComponent(eventId)}`);
        if(token!==routeSerial||owner!==identity||context()!==identity||selected?.id!==eventId)return;
        routeData=result;
      }catch(failure){if(token===routeSerial&&owner===identity&&selected?.id===eventId)routeError=failure.message;}
      finally{if(token===routeSerial&&owner===identity&&selected?.id===eventId){routeBusy=false;paint();}}
    }
    function paintEvents(){
      const el=node?.querySelector('#tag-events');if(!el||!data)return;
      const rows=selectedEvents();
      el.innerHTML='<div id="tag-event-scroll" class="tag-event-list" role="region" tabindex="0" aria-label="本月标签行程列表">'+(rows.map(r=>{const date=new Date(r.start_time);const day=Number.isFinite(r.start_time)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'}).format(date):'日期未知',clock=Number.isFinite(r.start_time)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(r.start_time)):'—';return `<article class="tag-compact-record" data-tag-event="${esc(r.id)}"><div class="tag-record-line"><input type="checkbox" data-tag-check="${esc(r.id)}" aria-label="选择行程 ${esc(r.id)}" ${checked.has(r.id)?'checked':''} ${busy?'disabled':''}><div class="tag-record-time">${esc(day)}<br>${esc(clock)}</div><div class="tag-record-main"><strong>${endpointLabel(r,'start')} → ${endpointLabel(r,'end')}</strong><div class="tag-record-meta"><span>${number(r.distance_km)} km</span>${r.tags.map(tag=>`<span class="tag-small-label">${esc(tag)}${tag==='通勤'&&r.automatic_commute?' · 自动':!(r.manual_tags||[]).includes(tag)&&(r.automatic_place_tags||[]).some(a=>a.tag===tag&&a.result==='matched'&&!a.excluded)?' · 地点规则':''}</span>`).join('')||'<span>待标注</span>'}${r.partial?'<span>片段</span>':''}</div></div>${button('标注','edit',false,`data-id="${esc(r.id)}" id="tag-edit-${esc(r.id)}"`)}</div><details class="tag-record-details"><summary>详情</summary><div class="tag-trip-facts"><span>开始<strong>${esc(time(r.start_time))}</strong></span><span>结束<strong>${esc(time(r.end_time))}</strong></span><span>里程<strong>${number(r.distance_km)} km</strong></span><span>时长<strong>${number(r.duration_seconds===null?null:r.duration_seconds/60)} 分钟</strong></span></div>${[['起点',r.start_place_evidence],['终点',r.end_place_evidence]].filter(([,ev])=>ev).map(([side,ev])=>`${ev.source==='parking_inferred'?`<p class="insight-note">${side}由相邻停车位置推定，非可信 GPS 定位。</p>`:''}${Number.isFinite(ev.sampling_gap_seconds)&&ev.sampling_gap_seconds>0?`<p class="insight-note">定位采样缺口约 ${parkingGapDuration(ev.sampling_gap_seconds)}，间隔内移动情况未知。</p>`:''}`).join('')}<p class="insight-note">${r.partial?'观测片段':'完整记录'} · SOC ${number(r.start_soc)}% → ${number(r.end_soc)}% · 电量估算 ${number(r.estimated_kwh)} kWh</p>${commuteEvidence(r)}${r.note?`<p class="ledger-note">${esc(r.note)}</p>`:''}${r.annotation_id?button('删除行程标签','delete',false,`data-id="${esc(r.annotation_id)}"`):''}</details></article>`;}).join('')||'<p class="insight-empty">本月没有符合筛选的行程</p>')+`</div><div class="tag-list-footer"><span>${rows.length} 趟</span><span>行程多时，在列表内滚动</span></div>`;
      node.querySelector('.tag-event-list').scrollTop=listScroll;
      const trashPages=Math.max(1,Math.ceil(data.trash.length/10));trashPage=Math.min(trashPage,trashPages-1);
      node.querySelector('#tag-trash').innerHTML=data.trash.length?`<details class="card insight-panel tag-trash-details"><summary>已删除的行程标签 · ${data.trash.length} 条</summary><div class="ledger-trash-list">${data.trash.slice(trashPage*10,trashPage*10+10).map(r=>`<div><span>${esc(time(r.end_time))} · ${esc(r.tags.join('、')||'无标签')}</span>${button('恢复行程标签','restore',false,`data-id="${esc(r.id)}"`)}</div>`).join('')}</div><div class="insight-pagination">${button('上一页删除标签','trash-previous',trashPage===0)}<span>${trashPage+1} / ${trashPages}</span>${button('下一页删除标签','trash-next',trashPage+1===trashPages)}</div></details>`:'';
    }
    async function load(preservePages=false){
      if(!owner||!month)return false;
      const token=++serial,identity=owner;attempted=true;loading=true;error='';if(status==='日期已修改，请重新读取行程标签。')status='';paint();
      try{const result=await request('/api/insights/trip-tags?date='+encodeURIComponent(month+'-01'));
        if(!valid(token,serial,identity))return false;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        data=result;commuteRule=result.commute_rule;if(!preservePages)page=trashPage=0;syncCommuteRule();
        if(selected){selected=data.events.find(row=>row.id===selected.id)||null;if(!selected){closeRoute();if(toolPanel==='edit')toolPanel=null;}}
        if(!data.groups.some(g=>g.tag===groupA))groupA=data.groups[0]?.tag||'';
        if(!data.groups.some(g=>g.tag===groupB))groupB=data.groups[1]?.tag||data.groups[0]?.tag||'';
        if(filter&&filter!=='untagged'&&!data.groups.some(g=>'tag:'+g.tag===filter))filter='';return true;
      }catch(failure){if(valid(token,serial,identity))error=failure.message;return false;}
      finally{if(valid(token,serial,identity)){loading=false;paint();}}
    }
    function resetPlaceRule(id=''){
      const rule=data?.place_rules?.rules.find(r=>r.id===id);placeRuleId=rule?.id||'';
      placeRuleDraft=rule?Object.fromEntries(['region_id','tag','direction','require_charge','enabled'].map(k=>[k,rule[k]])):{region_id:'',tag:'充电',direction:'arrive',require_charge:true,enabled:true};
      placeRulePreview=placeRuleHistory=null;placeRuleDirty=false;
    }
    async function mutatePlaceRule(action,id){
      if(busy||loading||!data)return;
      const token=++writeSerial,identity=owner,payload={action,id:id||placeRuleId||undefined,revision:data.place_rules?.revision||0,date:month+'-01',context:owner};
      if(action==='place-rule-preview'||action==='place-rule-save')Object.assign(payload,placeRuleDraft);
      if(action==='place-rule-save'){if(!placeRulePreview)return;payload.preview_token=placeRulePreview.token;}
      if(action==='place-rule-history-apply'){if(!placeRuleHistory||placeRuleDirty)return;payload.token=placeRuleHistory.token;}
      if(action==='place-rule-exclude'||action==='place-rule-include')payload.event_id=selected?.id;
      busy=true;status=error='';paint();
      try{
        const result=await request('/api/insights/trip-tags',payload);if(!valid(token,writeSerial,identity))return;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        if(action==='place-rule-preview')placeRulePreview=result;
        else if(action==='place-rule-history-preview')placeRuleHistory=result;
        else{
          if(action==='place-rule-save')placeRuleId=result.rule.id;
          placeRulePreview=placeRuleHistory=null;
          status=action==='place-rule-save'?'已保存，默认用于后续行程':action==='place-rule-history-apply'?'历史匹配已应用':action==='place-rule-exclude'?'已排除本趟':action==='place-rule-include'?'已恢复本趟地点规则标签':'后续自动标注规则已更新';
          const refreshed=await load(true);if(!valid(token,writeSerial,identity))return;
          if(refreshed)resetPlaceRule(placeRuleId);else status+='；列表尚未刷新，请重新读取核对。';
        }
      }catch(failure){if(valid(token,writeSerial,identity)){error=failure.message;placeRulePreview=placeRuleHistory=null;}}
      finally{if(valid(token,writeSerial,identity)){busy=false;paint();}}
    }
    async function mutate(action,id){
      if(busy||loading||!data||action==='save'&&!selected)return;
      const token=++writeSerial,identity=owner,payload={action,id,revision:data.revision,context:owner};
      if(action==='save')Object.assign(payload,{id:selected.annotation_id,event_id:selected.id,tags:tags.split(/[,，\n]/).map(s=>s.trim()).filter(Boolean),note});
      busy=true;error='';status='';paint();
      try{const result=await request('/api/insights/trip-tags',payload);if(!valid(token,writeSerial,identity))return;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        data.revision=result.revision;data.can_undo=result.can_undo;status='行程标签操作已保存。';
        if(action==='delete'&&selected?.annotation_id===id){selected=null;tags=note='';closeRoute();}
        const refreshed=await load();
        if(!valid(token,writeSerial,identity))return;
        if(!refreshed)status+=' 列表尚未刷新，请重新读取核对。';
        if(action==='save'){toolPanel=null;selected=null;tags=note='';closeRoute();}
      }catch(failure){if(valid(token,writeSerial,identity))error=failure.message+' 填写内容保留；请重新读取核对后操作。';}
      finally{if(valid(token,writeSerial,identity)){busy=false;paint();if(action==='save'&&!toolPanel)node.querySelector('#'+CSS.escape(toolReturn))?.focus({preventScroll:true});}}
    }
    async function mutatePlaceName(action){
      if(busy||loading||!data||!namePlace&&action!=='place-name-undo')return;
      const identity=owner,token=++writeSerial;
      const payload={action,date:month+'-01',place_id:namePlace?.id,place_key:namePlace?.name_key,region_id:namePlace?.region_id,name:nameDraft,radius_m:nameRadius,shape:nameShape,vertices:nameShape==='polygon'?nameVertices:undefined,preview_token:namePreview?.preview_token,revision:data.place_statistics.name_revision,context:owner};
      busy=true;error='';status='';paint();
      try{
        const result=await request('/api/insights/trip-tags',payload);
        if(!valid(token,writeSerial,identity))return;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        if(action==='place-name-preview'){namePreview=result;return;}
        data.place_statistics.name_revision=result.name_revision;closeNameEditor();status=action==='place-name-undo'?'已撤销地点操作。':'地点名称已保存。';
        if(!await load()&&valid(token,writeSerial,identity))status+=' 列表尚未刷新，请重新读取核对。';
      }catch(failure){if(valid(token,writeSerial,identity))error=failure.message+' 名称草稿保留；请重新读取后再保存。';}
      finally{if(valid(token,writeSerial,identity)){busy=false;paint();}}
    }
    async function mutateCommute(action,eventId){
      if(commuteBusy||busy||loading||ruleLoading||!owner||!commuteRule)return;
      if(action==='commute-apply'&&!commutePreview)return;
      if(['commute-preview','commute-apply'].includes(action)&&commuteDirty){error='请先保存通勤设置，再预览历史重判。';paint();return;}
      const identity=owner,token=++writeSerial;
      const payload={action,context:owner,revision:commuteRule.revision||0};
      if(action==='commute-save'){
        const {home,work,homeRadius,workRadius}=commuteDraft;
        if(!home||!work||![homeRadius,workRadius].every(v=>Number.isInteger(v)&&v>=100&&v<=1000)){
          error='请选好两个地点，并将半径设为 100–1000 米。';paint();return;
        }
        payload.home={...home,radius_m:homeRadius};payload.work={...work,radius_m:workRadius};
      }
      if(eventId)payload.event_id=eventId;
      if(action==='commute-preview'||action==='commute-apply'){payload.date=month+'-01';if(action==='commute-apply')payload.token=commutePreview.token;}
      commuteBusy=true;error=status='';paint();
      try{
        const result=await request('/api/insights/trip-tags',payload);
        if(!valid(token,writeSerial,identity))return;
        if(result.context!==identity)throw Error('账号或车辆已切换，请重新读取。');
        if(action==='commute-preview'){commutePreview=result;previewPage=0;status='历史重判预览已生成，尚未修改标签。';return;}
        commutePreview=null;
        if(action==='commute-save'){commuteDirty=false;commuteRule=result;syncCommuteRule();}
        else if(['commute-pause','commute-resume','commute-delete'].includes(action)){commuteRule=result;}
        status=action==='commute-apply'?'历史重判已应用，手工标签、备注和手动排除保留。':action==='commute-exclude'?'已取消本趟自动通勤。':action==='commute-include'?'已恢复本趟自动通勤。':'通勤设置已保存。';
        if(data||action==='commute-apply')await load();
      }catch(failure){if(valid(token,writeSerial,identity)){error=failure.message+' 当前设置已保留。';if(action==='commute-apply')commutePreview=null;}}
      finally{if(valid(token,writeSerial,identity)){commuteBusy=false;paint();}}
    }
    let tripRevision,placeSourceRevision;
    function mount(container){
      const state=getState(), nextTripRevision=state?.trip_records_revision;
      const personal=state?.personal_records_revision;
      const nextPlaceRevision=JSON.stringify([state?.place_tag_rules_revision,state?.charge_records_revision,
        personal?.place_corrections,personal?.place_names,personal?.charging_places]);
      const contextChanged=owner!==context(),remount=node!==container;
      const recordsChanged=!busy&&!commuteBusy&&(tripRevision!==nextTripRevision||placeSourceRevision!==nextPlaceRevision);
      node=container;
      if(remount){tagResize?.disconnect();tagResize=new ResizeObserver(()=>paintTrends());tagResize.observe(node);}
      if(contextChanged||recordsChanged){tripRevision=nextTripRevision;placeSourceRevision=nextPlaceRevision;}
      if(recordsChanged){placeRulePreview=placeRuleHistory=null;commutePreview=null;node.querySelector('#commute-preview')?.remove();}
      if(contextChanged){resetPlaceRule();toolPanel=null;toolScroll=0;ruleSerial++;ruleLoading=commuteBusy=false;commuteRule=commutePreview=null;owner=context();analysisTag=overlap=batchLabel='';checked.clear();listScroll=0;data=null;selected=null;tags=note='';attempted=false;loading=busy=false;serial++;writeSerial++;error=status='';filter=groupA=groupB='';closeRoute();closePlacesMap();closeCommuteMap();commuteDraft={home:null,work:null,homeRadius:300,workRadius:300};commuteDirty=false;}
      else if(recordsChanged&&attempted){
        if(selected||namePlace||commuteDirty||placeRuleDirty){serial++;loading=false;status='行程记录已变化；填写内容保留，请重新读取核对后再保存。';}
        else load(true);
      }
      if(contextChanged||remount||recordsChanged)paint();
      if(owner&&!commuteRule&&!ruleLoading)loadCommuteRule();
    }
    function handle(event){
      if(!active()||!node?.contains(event.target))return false;const el=event.target;
      if((event.type==='input'||event.type==='change')&&['tag-month','tag-tools-month'].includes(el.id)){if(commuteBusy||month===el.value)return true;month=el.value;placeRulePreview=placeRuleHistory=null;if(toolPanel!=='commute')toolPanel=null;serial++;writeSerial++;commutePreview=null;node.querySelector('#commute-preview')?.remove();loading=busy=false;data=selected=null;analysisTag=overlap='';checked.clear();listScroll=0;tags=note=error='';status='日期已修改，请重新读取行程标签。';page=trashPage=0;filter=groupA=groupB='';closeRoute();closeCommuteMap();closePlacesMap();paint();return true;}
      if((event.type==='input'||event.type==='change')&&el.id==='place-rule-selected'){resetPlaceRule(el.value);paint();return true;}
      if((event.type==='input'||event.type==='change')&&['place-rule-region','place-rule-tag','place-rule-direction','place-rule-charge','place-rule-enabled'].includes(el.id)){
        const key={'place-rule-region':'region_id','place-rule-tag':'tag','place-rule-direction':'direction','place-rule-charge':'require_charge','place-rule-enabled':'enabled'}[el.id];
        const value=el.type==='checkbox'?el.checked:el.value;if(placeRuleDraft[key]===value)return true;
        placeRuleDraft[key]=value;placeRuleDirty=true;placeRulePreview=placeRuleHistory=null;
        if(el.id==='place-rule-tag'){for(const a of ['place-rule-save','place-rule-history-apply','place-rule-history-preview'])node.querySelector(`[data-tag="${a}"]`)?.setAttribute('disabled','');node.querySelector('[data-tag="place-rule-preview"]').disabled=busy||!placeRuleDraft.region_id||!value.trim();node.querySelector('.place-rule-results').innerHTML='<h4>条件已修改</h4><p>请重新预览匹配。</p>';}
        else paint();return true;
      }
      if(event.type==='input'&&el.id==='tag-batch-label'){batchLabel=el.value;node.querySelector('[data-tag="batch-add"]').disabled=busy||!checked.size||!batchLabel.trim();return true;}
      if(event.type==='input'&&el.id==='tag-place-name'){nameDraft=el.value;namePreview=null;node.querySelector('[data-tag="place-name-save"]')?.setAttribute('disabled','');node.querySelector('#tag-name-preview')?.remove();return true;}
      if(event.type==='input'&&el.id==='tag-labels'){tags=el.value;syncQuickLabels();return true;}
      if(event.type==='input'&&el.id==='tag-note'){note=el.value;return true;}
      if(event.type==='input'&&['commute-home-radius','commute-work-radius'].includes(el.id)){
        commuteDraft[el.id==='commute-home-radius'?'homeRadius':'workRadius']=Number(el.value);commuteDirty=true;commutePreview=null;
        node.querySelector('#commute-preview')?.remove();paint();return true;
      }
      if(event.type==='change'){
        if(el.id==='tag-check-all'||el.dataset.tagCheck){if(busy)return true;if(el.id==='tag-check-all')selectedEvents().forEach(r=>el.checked?checked.add(r.id):checked.delete(r.id));else el.checked?checked.add(el.dataset.tagCheck):checked.delete(el.dataset.tagCheck);paint();return true;}
        if(['tag-pair-a','tag-pair-b','tag-pair-direction','tag-pair-tag'].includes(el.id)){
          if(el.id==='tag-pair-a')pairA=el.value;if(el.id==='tag-pair-b')pairB=el.value;if(el.id==='tag-pair-direction')pairDirection=el.value;if(el.id==='tag-pair-tag')pairTag=el.value;paint();return true;
        }
        if(['commute-home-label','commute-work-label'].includes(el.id)){
          const role=el.id==='commute-home-label'?'home':'work';
          const region=data?.place_statistics?.name_regions.find(r=>r.id===el.value);
          if(!region)return true;
          if(commuteDraft[role+'Region']!==region.id)commuteDraft[role]={latitude:region.latitude,longitude:region.longitude};
          commuteDraft[role+'Region']=region.id;commuteDirty=true;commutePreview=null;placeMode=null;closeCommuteMap();paint();return true;
        }

        if(el.id==='tag-name-shape'){nameShape=el.value;nameDrawing=nameShape==='polygon'&&nameVertices.length<3;invalidateName();paint();return true;}
        if(el.id==='tag-region-method'){nameFreehand=el.value==='freehand';nameDrawing=nameFreehand||nameVertices.length<3;invalidateName();paint();return true;}
        if(el.id==='tag-region-vertex'){nameVertex=el.value===''?null:Number(el.value);paint();return true;}
        if(el.id==='tag-name-radius'){nameRadius=Number(el.value);namePreview=null;paint();return true;}
        if(el.id==='tag-group-a'){groupA=el.value;paintGroups();return true;}
        if(el.id==='tag-group-b'){groupB=el.value;paintGroups();return true;}
        if(el.id==='tag-filter'){filter=el.value;if(filter.startsWith('tag:'))analysisTag=filter.slice(4);overlap='';checked.clear();listScroll=0;page=0;paint();return true;}
        if(el.id==='tag-completeness'){completeness=el.value;checked.clear();listScroll=0;page=0;paint();return true;}
      }
      if(event.type!=='click')return false;
      const target=el.closest('[data-tag]');if(!target||target.disabled)return false;
      const action=target.dataset.tag,id=target.dataset.id;
      if(action.startsWith('place-rule-')){mutatePlaceRule(action,id);return true;}
      if(action==='analysis-select'||action==='analysis-segment'){analysisTag=id;filter='tag:'+id;overlap='';checked.clear();listScroll=0;paint();return true;}
      if(action==='show-untagged'){filter='untagged';overlap='';checked.clear();listScroll=0;paint();return true;}
      if(action==='overlap-select'||action==='overlap-clear'){overlap=action==='overlap-clear'?'':id;filter='tag:'+currentTag();checked.clear();listScroll=0;paint();return true;}
      if(action==='batch-add'){batchAdd();return true;}
      if(action==='tool-open'){if(['commute','comparison'].includes(id)){closePlacesMap();toolPanel=id;toolReturn=target.id;toolScroll=0;paint();}return true;}
      if(action==='tool-close'){closeToolPanel();return true;}
      if(action==='places-panel-open'){toolPanel=null;placesPanelShown=true;paint();return true;}
      if(action==='unknown-edit'){
        const row=data.events.find(r=>r.id===id);
        if(!row)return true;
        const date=new Date(row.end_time+8*3600000).toISOString().slice(0,10);
        closePlacesPanel();
        root.recallOpenDay(date,id,target.dataset.side);
        return true;
      }
      if(action==='places-panel-close'){closePlacesPanel();return true;}
      if(action==='places-panel-tab'){if(['places','unknown','regions','routes','pair','auto'].includes(id)){placesPanelTab=id;placesPanelScroll=0;paint();node.querySelector(`[data-tag="places-panel-tab"][data-id="${id}"]`)?.focus({preventScroll:true});}return true;}
      if(action==='place-name-edit'){openNameEditor(data.place_statistics.places.find(p=>p.id===id));return true;}
      if(action==='region-edit'){
        const regions=data.place_statistics.name_regions;
        let r=regions.find(r=>r.id===id);if(!r)return true;
        if(r.inherited_region_id)r=regions.find(parent=>parent.id===r.inherited_region_id)||r;
        openNameEditor({label:r.name,name_source:'manual',region_id:r.id,manual_name_id:r.id,latitude:r.latitude,longitude:r.longitude,name_shape:r.shape||'circle',name_vertices:r.vertices,name_radius_m:r.radius_m});return true;
      }
      if(action==='region-new'){closeNameEditor();namePlace={label:'新建地点区域',isNew:true};nameShape='polygon';nameDrawing=true;nameFreehand=true;paint();node.querySelector('#tag-place-name')?.focus({preventScroll:true});return true;}
      if(action==='region-freehand'||action==='region-browse'){nameDrawing=action==='region-freehand';if(nameDrawing)nameFreehand=true;invalidateName();paint();return true;}
      if(action==='region-finish'||action==='region-draw'){nameDrawing=action==='region-draw';invalidateName();paint();return true;}
      if(action==='region-reset'){nameVertices=[];nameVertex=null;nameDrawing=true;invalidateName();paint();return true;}
      if(action==='region-pop'||action==='region-delete-vertex'){
        if(action==='region-pop')nameVertices.pop();else if(nameVertex!==null)nameVertices.splice(nameVertex,1);
        nameVertex=null;if(nameVertices.length<3)nameDrawing=true;invalidateName();paint();return true;
      }
      if(action==='region-add-center'){const point=nameMap?.getCenter();if(point&&nameDrawing&&nameVertices.length<100){nameVertices.push([point.lat,point.lng]);nameVertex=nameVertices.length-1;invalidateName();paint();}return true;}
      if(action==='place-name-cancel'){closeNameEditor();paint();return true;}
      if(['place-name-save','place-name-clear','place-name-preview','place-name-undo'].includes(action)){mutatePlaceName(action);return true;}
      if(action==='place-focus'){focusPlace(id);return true;}
      if(action==='region-focus'){focusPlace(id,true);return true;}
      if(action==='places-all'){focusedPlace=focusedRegion=placesViewport=null;placesMap?.remove();placesMap=null;paint();return true;}
      if(action==='places-map'){placesShown=!placesShown;if(!placesShown){focusedPlace=focusedRegion=placesViewport=null;placesMap?.remove();placesMap=null;}paint();return true;}
      if(action==='places-previous'||action==='places-next'){placePage+=action==='places-next'?1:-1;paint();return true;}
      if(action==='commute-reload'){loadCommuteRule();return true;}
      if(action==='commute-preview-cancel'){commutePreview=null;paint();return true;}
      if(action==='commute-preview-previous'||action==='commute-preview-next'){previewPage+=action==='commute-preview-next'?1:-1;paint();return true;}
      if(action==='commute-map'){commuteShown=!commuteShown;placeMode=commuteShown&&!commuteDraft.home?'home':null;paint();return true;}
      if(action==='commute-place-home'||action==='commute-place-work'){const key=action.endsWith('home')?'home':'work';commuteDraft[key+'Region']='';placeMode=placeMode===key?null:key;paint();return true;}
      if(action==='commute-center-home'||action==='commute-center-work'){
        const where=commuteMap?.getCenter(),key=action.endsWith('home')?'home':'work';
        if(where){commuteDraft[key]={latitude:where.lat,longitude:where.lng};commuteDraft[key+'Region']='';commuteDirty=true;commutePreview=null;placeMode=null;paint();}return true;
      }
      if(action.startsWith('commute-')){mutateCommute(action,id);return true;}
      if(action==='load')load();
      else if(action==='edit'){closePlacesMap();if(selected?.id!==id){closeRoute();selected=data.events.find(r=>r.id===id);tags=(selected.manual_tags||selected.tags).join(', ');note=selected.note;}toolPanel='edit';toolReturn=target.id;toolScroll=0;error='';paint();node.querySelector('#tag-labels')?.focus({preventScroll:true});}
      else if(action==='cancel'){selected=null;tags=note='';closeRoute();closeToolPanel();}
      else if(action==='show-route')loadRoute();
      else if(action==='hide-route'){closeRoute();paint();}
      else if(action==='toggle-label'){
        const labels=labelList(),label=target.dataset.label,index=labels.indexOf(label);
        if(index<0)labels.push(label);else labels.splice(index,1);
        tags=labels.join(', ');paint();
      }
      else if(action==='previous'){page--;paintEvents();}else if(action==='next'){page++;paintEvents();}
      else if(action==='trash-previous'){trashPage--;paintEvents();}else if(action==='trash-next'){trashPage++;paintEvents();}
      else mutate(action,id);return true;
    }
    return {mount,handle};
  }
  root.TripTagsPage={create,freehandVertices,placePairGroups,placePairStatistics,tagAnalysis};
})(window);
