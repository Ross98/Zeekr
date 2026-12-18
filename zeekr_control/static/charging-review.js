(function(root){
  'use strict';
  const dateAt=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
  const clock=t=>Number.isFinite(t)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t)):'起点未知';
  const number=(n,digits=1)=>Number.isFinite(n)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:digits}).format(n):'未知';
  const money=n=>Number.isFinite(n)?(n/100).toFixed(2)+' 元':'费用待补';
  const modes={ac:'交流充电（AC）',dc:'直流充电（DC）',unknown:'类型未知'};
  const energyNote=s=>[s.metered_energy_samples?`${s.metered_energy_samples} 次账单`:'',s.soc_energy_samples?`${s.soc_energy_samples} 次 SOC 估算`:'',s.unknown_energy_samples?`${s.unknown_energy_samples} 次未知`:''].filter(Boolean).join(' · ')||'暂无电量记录';
  const duration=n=>{if(!Number.isFinite(n))return '时长未知';if(n>0&&n<60)return '<1 分钟';const m=Math.round(n/60),h=Math.floor(m/60);return (h?h+' 小时 ':'')+(m%60||!h?(m%60)+' 分钟':'');};
  function create({getState,request,escape:esc,active,openRecord,openLedger,openManagement}){
    let node=null,owner='',month=dateAt(Date.now()).slice(0,7),data=null,loading=false,error='',expanded='',pending=false,serial=0,controller=null,revision='',loadedMonth='',attempted=false,placeFilter='',placesOpen=false;
    const places=root.ChargingPlaceEditor.create({request,escape:esc,context:()=>context(),active,paint:()=>paint(),onSaved:async()=>{error='';await load();},onError:message=>{error=message;paint();}});
    const context=()=>getState()?.insights_context||'';
    const valid=token=>token===serial&&owner===context()&&active();
    const button=(label,action,attrs='')=>`<button type="button" class="cursor-interaction cr-action" data-review="${action}" ${attrs}>${label}</button>`;
    function battery(e){
      const valid=n=>Number.isFinite(n)&&n>=0&&n<=100;
      const known=valid(e.start_soc)&&valid(e.end_soc)&&e.end_soc>=e.start_soc&&e.energy_soc_delta!=null;
      const marker=(n,side)=>valid(n)?`<span class="cr-soc" style="left:${n}%;transform:translateX(${n===0?'0':n===100?'-100%':'-50%'})">${number(n)}%</span>`:`<span class="cr-soc" style="${side==='start'?'left:0':'right:0'}">${side==='start'?'起点':'终点'}未知</span>`;
      return `<div class="cr-battery">${marker(e.start_soc,'start')}${marker(e.end_soc,'end')}<div class="cr-bar" role="img" aria-label="${known?`历史电量 ${e.start_soc}% 至 ${e.end_soc}%，补能 ${number(e.end_soc-e.start_soc)} 个百分点`:'历史电量区间未知'}">${known?`<span class="cr-before" style="width:${e.start_soc}%"></span><span class="cr-added" style="width:${e.end_soc-e.start_soc}%"></span>`:''}</div><span class="cr-delta" style="left:${known?Math.max(22,Math.min(78,(e.start_soc+e.end_soc)/2)):50}%">${known?`补能 +${number(e.end_soc-e.start_soc)} 个百分点`:'补能幅度未知'}</span></div>`;
    }
    function analysis(){
      const s=data.summary,a=data.analysis,c=data.comparison,d=data.intervals.summary;
      const groups=data.groups.filter(g=>g.actual_cents!=null);
      const total=s.actual_cents||0;
      const change=Number.isFinite(c.change_percent)?(c.change_percent>0?'+':'')+number(c.change_percent,1):'—';
      return `<section class="cr-analysis" aria-label="本月充电分析"><div class="cr-analysis-head"><h3>充电花费构成</h3><span class="cr-muted">按已知费用 · ${s.pending_count} 次待补账未计入</span></div>${groups.length?`<div class="cr-share-labels" style="grid-template-columns:${groups.map(g=>`minmax(180px,${Math.max(1,g.actual_cents)}fr)`).join(' ')}">${groups.map(g=>`<div class="cr-share-label" data-cost-mode="${g.mode}"><div class="cr-share-name">${modes[g.mode]}<span>${Number.isFinite(g.share_percent)?number(g.share_percent)+'%':'占比未知'}</span></div><strong>${money(g.actual_cents)}</strong></div>`).join('')}</div><svg class="cr-share-guides" aria-hidden="true"></svg><div class="cr-share" role="img" aria-label="${esc(groups.map(g=>modes[g.mode]+' '+money(g.actual_cents)).join('；'))}">${total>0?groups.map(g=>`<span data-share-mode="${g.mode}" class="cr-share-${g.mode}" style="width:${Math.max(0,g.actual_cents/total*100)}%"></span>`).join(''):''}</div>`:'<p class="cr-muted">暂无已填费用，不能计算金额占比。</p>'}<div class="cr-analysis-metrics"><div><span>实际综合电价</span><strong class="cr-analysis-value">${a.unit_price_cents_per_kwh==null?'—':number(a.unit_price_cents_per_kwh/100,2)} <small>元/kWh</small></strong><p class="cr-muted">${a.metered_samples?a.metered_samples+' 次账单'+(a.metered_kwh!=null?' · '+number(a.metered_kwh)+' kWh':''):'暂无配对账单'}</p></div><div><span>较上月${data.window.end>data.as_of?'同期':'整月'} · 已知费用</span><strong class="cr-analysis-value">${change}<small>${c.change_percent==null?'':'%'}</small></strong><p class="cr-muted">${c.change_cents==null?'同期费用依据不足':c.change_cents===0?'费用持平':(c.change_cents>0?'多花 ':'少花 ')+money(Math.abs(c.change_cents))}</p></div><div data-interval-metric><span>区间综合电耗 · SOC 估算</span><strong class="cr-analysis-value">${d.kwh_per_100km==null?'样本不足':number(d.kwh_per_100km,2)}${d.kwh_per_100km==null?'':' <small>kWh/100 km</small>'}</strong><p class="cr-muted">${d.kwh_per_100km==null?'区间依据不足，暂无法估算':d.valid_count+' 个有效区间 · '+number(d.distance_km)+' km'}</p></div><div data-interval-cost><span>百公里参考电费</span><strong class="cr-analysis-value">${d.cents_per_100km==null?'样本不足':(d.cents_per_100km/100).toFixed(2)}${d.cents_per_100km==null?'':' <small>元/100 km</small>'}</strong><p class="cr-muted">${d.cents_per_100km==null?'缺少有效区间或匹配账单':'按区间电价估算'}</p></div></div><details data-analysis-details><summary>计算依据与数据范围</summary><p>费用比较日期：${esc(data.window.start_date)} 至 ${esc(c.current_end_date||'未来日期')}，对比 ${esc(c.previous_start_date)} 至 ${esc(c.previous_end_date||'—')}。${s.pending_count||c.previous_pending_count?'存在待补账，比较仅包含已知费用。':''}</p><p>电耗样本：纳入 ${d.valid_count} / ${d.interval_count} 个区间，${number(d.distance_km)} km · ${number(d.estimated_kwh)} kWh，含行驶、停车及空调用电。${d.reference_count?'含 '+d.reference_count+' 个参考端点区间，时间差见下方明细。':''}</p><p>电费样本：${d.priced_count} 个计价区间 · ${number(d.priced_distance_km)} km，按各区间参考电价估算，不含充电损耗。</p><p>累计充电量逐笔优先采用账单电表电量，缺失时回退到 SOC 估算，来源次数单列。两者包含充电损耗的口径不同，合计不代表精确电池净补能；区间综合电耗仍按原电池 SOC 端点计算。</p><p>综合电价使用同一批账单费用与电表电量，不使用 SOC 估算电量计算桩端电价。类型优先使用已保存的手动修正，否则以历史 AC／DC 记录为准，不能确认的单列未知，不按地点判断。</p><p>当月比较上月相同已过时段，已结束月份比较整月；费用未填不按零计算。上期为 0 或缺少记录时，不计算变化百分比。</p><p>综合电耗使用上次充电结束 SOC 到下次充电开始 SOC 的差，乘当时保存的电池容量，再除以两端里程表之差；包含这段时间内行驶、停车及空调用电，属于电池侧 SOC 估算，不含充电损耗。整数 SOC 存在误差；未被采集到的充电也可能影响结果。</p><p>单段电耗通常要求至少 ${data.intervals.rules.min_distance_km} km、SOC 下降至少 ${data.intervals.rules.min_soc_drop} 个百分点。若此前漏算的短段有紧邻充电的停车采样支持，可只计入月度合计。端点缺失且无可用充电前状态、容量或解码版本变化、里程回退、SOC 回升及中间充电记录不完整时不纳入。首次观测已在充电时，使用充电前上一段非充电状态的 SOC 和同一时刻里程作为参考端点。区间截止该观测时刻，与首次充电观测之间的空档不补算，也不当成零耗电。跨月区间按北京时间自然月切分。起点取月初后、终点取月末前最接近月界的有效采样，最多查找一天。月界两侧采样之间的变化不分摊。汇总按本月有效段的总耗电量除以总里程。</p><p>参考电费按各区间前一次充电账单的实际费用 ÷ 电表电量估算；不代表电池存量的精确成本，不含充电损耗。缺少费用或电表电量的区间仅计算电耗，费用汇总只使用有价格的区间及其里程。</p><p>最多回看 180 天寻找前次充电。${data.history_quality.unreadable_or_undated?'有 '+data.history_quality.unreadable_or_undated+' 条历史无法归期或读取。':''}充电费用按关联充电结束日归期，与账单支付月份可能不同；SOC 补能与桩端电表电量口径分开。</p></details>${provisionalInterval(data.intervals.open_interval)}${intervalDetails()}</section>`;
    }
    function provisionalInterval(row){
      if(row?.status!=='provisional')return '';
      return `<p class="cr-muted cr-provisional" data-provisional-interval><strong>暂计 · 最近一次充电后</strong>
        ${esc(clock(row.start_time))} 至 ${esc(clock(row.end_time))} · SOC ${number(row.start_soc)}% → ${number(row.end_soc)}%
        · ${number(row.distance_km)} km · ${number(row.estimated_kwh,2)} kWh。待下次充电闭合后计入正式统计。</p>`;
    }
    function intervalDetails(){
      const i=data.intervals;
      const reasons={missing_previous:'缺少前一次充电记录',hidden_charge:'相邻充电记录已隐藏，不能跨过计算',undated_charge:'有无法归期的充电记录',unclosed_charge:'中间存在未配对的充电开始记录',overlap:'充电时间交叠或边界缺失',late_start:'首次观测已在充电，且无可用的充电前状态',decoder_changed:'解码版本变化',missing_endpoint:'缺少有效的历史端点 SOC 或里程',missing_month_boundary:'缺少本月侧的月初或月末 SOC、里程采样',missing_capacity:'缺少历史电池容量',capacity_changed:'两端电池容量配置不同',odometer_reset:'里程表回退',odometer_jump:'区间里程与时间明显不符',no_distance:'区间没有可用行驶里程',soc_increase:'区间 SOC 回升，可能存在未记录补能',soc_resolution:'SOC 变化太小，无法可靠估算',short_distance:'区间里程太短'};
      return `<details class="cr-intervals" data-detail="charging-intervals"><summary>两次充电之间的综合电耗 · ${i.summary.valid_count} 个有效区间</summary><p class="cr-muted">按北京时间自然月拆分。跨月段用本月侧最靠近月界的实际 SOC 和里程采样，采样空档不分摊。参考电费按前次账单单价估算。</p>${i.open_interval?.status==='waiting'?`<p class="cr-muted">自 ${esc(clock(i.open_interval.start_time))} 起的区间尚无下一次已结束充电记录，等待闭合。</p>`:''}${i.records.length?`<div class="cr-interval-list">${i.records.map(r=>`<article class="cr-interval" data-charge-interval="${esc(r.id)}"><div><strong>${esc(clock(r.start_time))} 至 ${esc(clock(r.end_time))}${r.cross_month?' · 跨月拆分':''}</strong><p class="cr-muted">${r.reason?esc(reasons[r.reason]||'依据不足'):`SOC ${number(r.start_soc)}% 至 ${number(r.end_soc)}% · ${number(r.distance_km)} km · ${number(r.estimated_kwh)} kWh`}</p>${r.start_boundary_source==='month_start_observation'||r.end_boundary_source==='month_end_observation'?'<p class="cr-muted">月界取本月侧的实际 SOC 与里程采样。</p>':''}${r.start_boundary_source==='charge_end_departure_observation'?'<p class="cr-muted">起点取充电结束同一时刻的出发采样，已与充电和停车状态核对。</p>':''}${r.reference_gap_seconds!=null?`<p class="cr-muted" data-reference-boundary>${r.end_boundary_source==='precharge_parked_observation'?'终点取与首次充电采样吻合的停车状态（推定）':'终点取充电前上一段状态'} · 距首次充电观测 ${number(r.reference_gap_seconds/60,1)} 分钟；该间隔未计入耗电或里程</p>`:''}</div><div>${r.reason?'<strong>未纳入</strong>':r.aggregate_only?'<strong>仅计入月度合计</strong>':`<strong>${number(r.kwh_per_100km,2)} <small>kWh/100 km</small></strong><p class="cr-muted">${r.estimated_cents==null?'参考电费依据不足':'参考电费 '+money(r.estimated_cents)}</p>`}</div></article>`).join('')}</div>`:'<p class="cr-muted">该月暂无可归期的闭合区间。</p>'}${i.quality.undated_charge_count?'<p class="cr-muted">存在无法读取或归期的充电记录，暂不计算区间电耗。</p>':''}</details>`;
    }
    function record(e){
      const day=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',day:'numeric'}).format(new Date(e.end_time));
      const weekday=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'}).format(new Date(e.end_time));
      const open=expanded===e.id,bill=e.bill,primary=e.station_name||e.place_label;
      return `<article class="cr-event" data-review-record="${esc(e.id)}"><div class="cr-date"><strong>${esc(day.replace('日',''))}</strong><span class="cr-muted">${Number(dateAt(e.end_time).slice(5,7))} 月 · ${esc(weekday)}</span></div><div class="cr-content"><div class="cr-line"><div><button type="button" class="cr-place" data-review="place" data-id="${esc(e.id)}" aria-label="查看充电地点 ${esc(primary)}">${esc(primary)}</button><span class="cr-place-source">${e.station_name?'站点已确认':e.place_source==='manual'?'名称已确认':e.place_source==='unknown'?'名称待确认':'已有地点'}${e.place_reference?' · 参考位置':''}</span>${e.station_name?`<p class="cr-station-name">${esc(e.place_label)}</p>`:''}</div><span class="cr-money">${money(bill?.actual_cents)}</span></div><div class="cr-observed"><span>${esc(clock(e.start_time))}–${esc(clock(e.end_time))}</span><span>${duration(e.duration_seconds)}</span><span>${modes[e.mode]}${e.mode_source==='manual'?' · 手动修正':''}${e.partial?' · 部分记录':''}</span></div><div class="cr-energy">${battery(e)}<div class="cr-kwh"><strong>${number(e.charging_kwh)}</strong> <small>${e.charging_energy_source==='metered'?'kWh · 账单电量':e.charging_energy_source==='soc_estimate'?'kWh · SOC 估算':'电量未知'}</small></div>${button(open?'收起':'展开','expand',`data-review-expand="${esc(e.id)}" aria-expanded="${open}" aria-controls="review-detail-${esc(e.id)}"`)}</div>${places.html(e.id)}${open?`<section class="cr-detail" id="review-detail-${esc(e.id)}"><div><span class="cr-muted">账单电表电量</span><strong>${bill?.metered_kwh==null?'未填写':number(bill.metered_kwh)+' kWh'}</strong></div><div><span class="cr-muted">实际费用</span><strong>${money(bill?.actual_cents)}</strong></div><div><span class="cr-muted">历史地点</span><strong>${esc(e.place_label)}</strong></div><div><span class="cr-muted">记录完整性</span><strong>${e.partial?'部分记录':'已结束记录'}</strong></div><p class="cr-quality">${e.partial?'实际起点可能更早，只展示已观测片段。':'起止时间来自历史采集，不代表精确插拔枪时间。'}电量估算使用当时保存的容量；没有地点依据时不使用当前位置补填。</p><div class="cr-detail-actions">${button('查看充电曲线','curve',`data-id="${esc(e.id)}"`)}${button(bill?'打开账单':'补充充电账单','ledger',`data-id="${esc(e.id)}"`)}</div></section>`:''}</div></article>`;
    }
    function placeSummary(){
      const groups=[...(data.place_summary||[])].sort((a,b)=>(b.actual_cents??-1)-(a.actual_cents??-1)||b.charge_count-a.charge_count),knownCost=groups.reduce((sum,g)=>sum+(g.actual_cents??0),0);
      const rows=groups.map(g=>{
        const title=g.unlocated?'地点待确认':g.station_names.length===1?g.station_names[0]:g.name;
        const venue=g.station_names.length===1&&title!==g.name?g.name:g.station_names.length>1?g.station_names.join(' · '):'';
        const share=g.actual_cents!=null&&knownCost>0?Math.min(100,Math.max(0,g.actual_cents/knownCost*100)):null;
        const shareText=share==null?(g.actual_cents===0?'已记账 · 费用为 0':'未计入占比'):'已知花费 '+(share>0&&share<.1?'<0.1':number(share))+'%';
        return `<article data-charge-place-summary="${esc(g.key)}" class="${placeFilter===g.key?'cr-place-selected':''}"><button type="button" class="cr-place-row" data-review="place-filter" data-place-key="${esc(g.key)}" aria-pressed="${placeFilter===g.key}" aria-label="查看${esc(title)}的 ${g.charge_count} 次充电记录"><span class="cr-site-heading"><span class="cr-site-identity"><strong class="cr-site-title">${esc(title)}</strong>${venue?`<span class="cr-site-venue">${esc(venue)}</span>`:''}</span><span class="cr-site-money"><strong class="cr-site-cost">${money(g.actual_cents)}</strong><span class="cr-site-share-label">${esc(shareText)}</span></span></span>${share!=null?`<span class="cr-site-share" data-place-share="${share}" role="img" aria-label="占本月已知充电花费 ${esc(share>0&&share<.1?'不足 0.1':number(share))}%"><span style="width:${share}%"></span></span>`:''}<span class="cr-site-facts"><span>${g.charge_count} 次充电</span><span>充电量 ${g.charging_kwh==null?'未知':number(g.charging_kwh)+' kWh'} · ${energyNote(g)}</span><span>综合电价 ${g.cents_per_kwh==null?'依据不足':number(g.cents_per_kwh/100,2)+' 元/kWh'}</span>${g.pending_count?`<span class="cr-site-pending">${g.pending_count} 次费用待补</span>`:''}</span></button></article>`;
      }).join('');
      if(!groups.length)return '';
      const named=groups.filter(g=>!g.unlocated),unknown=groups.filter(g=>g.unlocated).reduce((sum,g)=>sum+g.charge_count,0);
      const title=g=>g.station_names.length===1?g.station_names[0]:g.name;
      const visits=Math.max(0,...named.map(g=>g.charge_count)),frequent=named.filter(g=>g.charge_count===visits);
      let brief=named.length===1&&!unknown?'全部在'+title(named[0])+' · '+named[0].charge_count+' 次':named.length+' 个站点';
      if(named.length>1&&visits===1)brief+=' · 各 1 次';
      else if(named.length>1&&visits>1&&frequent.length===1)brief+=' · 常去：'+title(frequent[0]);
      if(unknown)brief=(named.length?brief+' · ':'')+unknown+' 次地点待确认';
      return `<section class="cr-place-summary" aria-label="本月充电地点统计"><button type="button" class="cr-footprint-toggle" data-review="places-toggle" aria-expanded="${placesOpen}" aria-controls="cr-place-distribution"><strong>本月充电足迹</strong><span class="cr-footprint-brief">${esc(brief)}</span><span class="cr-footprint-action">${placesOpen?'收起分布 ‹':'查看分布 ›'}</span></button><div id="cr-place-distribution" class="cr-place-distribution" ${placesOpen?'':'hidden'}><div class="cr-place-tools">${placeFilter?button('显示全部地点','places-all'):''}${data.place_can_undo?button('撤销最近地点修改','place-undo'):''}</div><p class="cr-muted">按已知花费排序，占比不含待补费用。</p><div class="cr-place-list">${rows}</div><p class="cr-muted">点击整行查看该地点记录；综合电价仅使用费用与电表电量配对账单。定位依据与 AC/DC 类型可在记录中查看。</p></div></section>`;

    }
    function guides(){
      const svg=node?.querySelector('.cr-share-guides'),bar=node?.querySelector('.cr-share');if(!svg||!bar)return;
      const bounds=svg.getBoundingClientRect();svg.setAttribute('viewBox',`0 0 ${Math.max(1,bounds.width)} 14`);
      svg.innerHTML=[...node.querySelectorAll('[data-cost-mode]')].map(label=>{
        const segment=bar.querySelector(`[data-share-mode="${label.dataset.costMode}"]`);if(!segment)return '';
        const a=label.getBoundingClientRect(),b=segment.getBoundingClientRect();
        return `<path d="M${a.x+a.width/2-bounds.x} 0 L${b.x+b.width/2-bounds.x} 14"/>`;
      }).join('');
    }
    function paint(){if(!node?.isConnected||!active()||places.deferRefresh(paint))return;return root.RefreshView?root.RefreshView.preserve(node,draw):draw();}
    function draw(){
      if(root.deferDateRender?.(paint))return;
      places.removeMap();
      const s=data?.summary;
      node.dataset.loadedMonth=data?loadedMonth:'';
      node.innerHTML=`<div class="cr-toolbar"><h3>充电回顾</h3><div class="cr-month-controls"><label class="cr-muted" for="charging-review-month">月份</label><input id="charging-review-month" type="month" value="${esc(month)}" aria-label="充电月份">${button('本月','today')}${button('刷新充电回顾','load',loading?'aria-busy="true"':'')}</div></div>${error?`<p role="alert" class="notice error">${esc(error)}</p>`:''}${loading?'<p class="cr-muted" role="status">正在读取本地充电记录与账单…</p>':''}<section class="cr-totals" aria-label="本月充电汇总">${[
        ['已知充电花费',s?.actual_cents==null?'—':(s.actual_cents/100).toFixed(2)+' <small>元</small>',s?`${s.known_count} 次已记账 ${button(pending?'显示全部':s.pending_count+' 次待补账','pending',`aria-pressed="${pending}"`)}`:'等待本地记录'],
        ['累计充电量 · 账单优先',s?.charging_kwh==null?'—':number(s.charging_kwh)+' <small>kWh</small>',s?energyNote(s):''],
        ['充电次数',s?s.charge_count+' <small>次</small>':'—',s?`${s.charge_count-s.partial_count} 次完整 · ${s.partial_count} 次片段`:'']
      ].map(([label,value,note])=>`<div class="cr-total"><span class="cr-muted">${label}</span><strong>${value}</strong><span class="cr-muted">${note}</span></div>`).join('')}</section>${data?analysis()+placeSummary():''}<div class="cr-records-heading"><h3>本月充电记录</h3><div class="cr-records-tools"><span class="cr-muted">按结束时间 · 新记录在前</span>${button('管理记录','manage-records')}</div></div>${data?.records.length?`<section class="cr-timeline" aria-label="本月充电时间轴">${data.records.filter(e=>(!pending||e.bill?.actual_cents==null)&&(!placeFilter||e.place_key===placeFilter)).map(record).join('')||'<p class="cr-empty">当前筛选没有充电记录。</p>'}</section>`:`<p class="cr-empty">${loading?'等待本月记录…':data?'该月暂无已结束充电记录；不代表车辆没有充电。':'等待当前账号车辆缓存。'}</p>`}<div class="cr-legend"><span><i></i>充电前 SOC</span><span><i class="cr-green"></i>本次补入</span><span>条形展示历史电量变化</span></div>${data?`<p class="cr-muted">数据截至 ${esc(clock(data.as_of))} · 仅读取本地记录，不请求车辆。</p>`:''}`;
      guides();places.mount(node);
    }
    async function load(){
      if(!active()||!owner||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return;
      controller?.abort();controller=new AbortController();const token=++serial,target=month;
      attempted=true;loading=true;error='';paint();
      try{
        const result=await request('/api/insights/charging-review?date='+encodeURIComponent(target+'-01'),undefined,50000,{signal:controller.signal,active});
        if(!valid(token)||target!==month)return;if(result.context!==owner)throw Error('账号或车辆已切换，请重新读取。');
        data=result;loadedMonth=target;if(placeFilter&&!data.place_summary?.some(g=>g.key===placeFilter))placeFilter='';
        if(!data.records.some(e=>e.id===expanded))expanded='';
      }catch(failure){if(valid(token))error=failure.message;}
      finally{if(valid(token)){loading=false;paint();}}
    }
    function suspend(){places.close(false);if(loading){controller?.abort();serial++;loading=false;attempted=false;}}
    function mount(container){
      if(!container||!active())return;
      const identity=context(),nextRevision=JSON.stringify([getState()?.charge_records_revision,getState()?.trip_records_revision,getState()?.charging_places_revision,root.recallPersonalRevision]);
      const changed=owner!==identity,updated=revision!==nextRevision;
      node=container;
      if(changed){suspend();owner=identity;data=null;loadedMonth=expanded=error='';pending=false;placeFilter='';placesOpen=false;attempted=false;}
      revision=nextRevision;paint();
      if(owner&&(!data&&!attempted&&!loading||updated&&!loading))load();
    }
    function handle(event){
      if(!active()||!node?.contains(event.target))return false;
      if(places.handle(event))return true;
      if(event.type==='change'&&event.target.id==='charging-review-month'){
        if(month!==event.target.value){month=event.target.value;suspend();data=null;expanded='';pending=false;placeFilter='';placesOpen=false;paint();load();}return true;
      }
      if(event.type!=='click')return false;
      const target=event.target.closest('[data-review]');if(!target||target.disabled)return false;
      const action=target.dataset.review;
      if(action==='manage-records')openManagement?.();
      if(action==='load'){places.close(false);load();}
      if(action==='place')places.open(target.dataset.id);
      if(action==='place-undo')places.undo(data.place_revision);
      if(action==='place-filter'){places.close(false);placeFilter=target.dataset.placeKey;expanded='';paint();}
      if(action==='places-toggle'){placesOpen=!placesOpen;paint();}
      if(action==='places-all'){placeFilter='';paint();}
      if(action==='today'){places.close(false);placeFilter='';placesOpen=false;month=dateAt(Date.now()).slice(0,7);pending=false;expanded='';data=null;load();}
      if(action==='pending'){pending=!pending;expanded='';paint();}
      if(action==='expand'){expanded=expanded===target.dataset.reviewExpand?'':target.dataset.reviewExpand;paint();}
      if(action==='curve'||action==='ledger'){
        const row=data?.records.find(e=>e.id===target.dataset.id);if(row)(action==='curve'?openRecord:openLedger)(row);
      }
      return true;
    }
    root.addEventListener('resize',()=>{if(active()&&node?.isConnected)guides();});
    return {mount,handle,suspend,deferRefresh:places.deferRefresh};
  }
  root.ChargingReviewPage={create};
})(window);
