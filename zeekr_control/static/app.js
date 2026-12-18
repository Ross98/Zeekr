'use strict';

// Native date editors emit input while their date segments are incomplete.
// Keep the live control until editing finishes, including during state polling.
const pendingDateRenders = new Set();
function deferDateRender(redraw) {
  if (document.activeElement?.matches('input[type="date"], input[type="month"]')) {
    pendingDateRenders.add(redraw);
    return true;
  }
  pendingDateRenders.delete(redraw);
  return false;
}
window.deferDateRender = deferDateRender;
document.addEventListener('focusout', event => {
  if (!event.target.matches('input[type="date"], input[type="month"]')) return;
  setTimeout(() => {
    const redraws = [...pendingDateRenders];
    pendingDateRenders.clear();
    redraws.forEach(redraw => redraw());
  }, 0);
});

/*
Local vehicle-status glyph subset from https://github.com/lucide-icons/lucide
Full upstream notice retained with the bundled SVG paths:

ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
const icons = {
  statusDoor: '<path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"></path><path d="M7 14h.01"></path><path d="M17 14h.01"></path><rect width="18" height="8" x="3" y="10" rx="2"></rect><path d="M5 18v2"></path><path d="M19 18v2"></path>',
  statusWindow: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path>',
  statusLock: '<circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path>',
  statusUnlock: '<rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10-1"></path><circle cx="12" cy="16" r="1"></circle>',
  statusUnknown: '<circle cx="12" cy="12" r="9"></circle><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"></path>',
  statusCentral: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>',
  statusHood: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path>',
  statusTrunk: '<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 15h18"></path>',
  statusPressure: '<path d="m12 14 4-4"></path><path d="M3.34 19a10 10 0 1 1 17.32 0"></path>',
  statusTemperature: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"></path>',
  statusAir: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"></path><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"></path><path d="M9.8 4.4A2 2 0 1 1 11 8H2"></path>',
  statusCharge: '<path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"></path><path d="m2 22 3-3"></path><path d="M7.5 13.5 10 11"></path><path d="M10.5 16.5 13 14"></path><path d="m18 3-4 4h6l-4 4"></path>',
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h2m4 0h2"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  car: '<path d="m4 10 2-6h12l2 6M4 10h16v8H4zM2 10h20M7 18v2m10-2v2M7 13h1m8 0h1"/>',
  books: '<path d="M6 3h14v18H6a3 3 0 0 1 0-6h14M6 3a3 3 0 0 0-3 3v12M9 7h7M9 11h5"/>',
  energy: '<path d="m13 2-8 12h6l-1 8 9-13h-7z"/>',
  map: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  tracks: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M5 7v6a3 3 0 0 0 3 3h2a3 3 0 0 0 0-6h4a5 5 0 0 1 5 5v2"/>',
  fields: '<path d="M8 4h12M8 12h12M8 20h12"/><circle cx="3" cy="4" r=".5"/><circle cx="3" cy="12" r=".5"/><circle cx="3" cy="20" r=".5"/>',
  settings: '<path d="m9 3-1 3-3 1v4l-2 1 2 2v3l3 1 1 3h5l1-3 3-1v-3l3-2-3-2V7l-3-1-1-3z"/><circle cx="11.5" cy="12" r="3"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  battery: '<rect x="2" y="6" width="18" height="12" rx="2"/><path d="M22 10v4M5 9v6m4-6v6m4-6v6"/>',
  range: '<path d="m8 3-5 18m13-18 5 18M12 3v4m0 4v3m0 4v3"/>',
  odometer: '<path d="M4 19a10 10 0 1 1 16 0Z"/><path d="m12 13 5-5"/><circle cx="12" cy="13" r="1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const pages = { overview: '总览', calendar: '用车日历', tracks: '行程与轨迹', energy: '能源与充电', books: '用车账本', report: '用车周报', car: '车辆', fields: '参数研究与核实', insights: '用车研究', settings: '设置', more: '更多' };
const descriptions = { overview: '', calendar: '按日期回看行程、充电与费用，补齐待录记录。', report: '查看每周用车汇总，也可切换月报。', car: '完整参数与状态总览，保留原值、解释依据和来源时间。', energy: '按月回顾充电、电量与花费，查看单次记录和计算依据。', books: '统一记录充电、保险、停车与保养支出，查看实际费用与待办。', tracks: '留住走过的路，也如实保留数据的空白。', fields: '查看中文解释、原始字段与验证状态。', insights: '从历史观测，看懂每一次变化。', settings: '管理本机连接、隐私与轨迹采集。', more: '更多车辆信息与本机设置。' };
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.info}</svg>`;
// Decorative parameter glyphs use the same local SVG registry as navigation.
const statusIcon = name => icon('status'+name).replace('class="icon"','class="icon status-parameter-icon"');
let state = null, page = 'overview', busy = false, transientError = '', showPosition = true, showTrackPosition = false, showCoordinates = false;
let locationZoom=15;
let map = null, mapMarker = null, generation = 0, toastTimer;
let trackSource = 'local', trackDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date());
let trackData = null, playback = [], search = '', groupFilter = '', unknownOnly = false;
const beijingDate = value => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
let chargeDate = beijingDate(Date.now()), chargeDateInitialized = false;
let chargeQueryMode='day', chargeEndDate=chargeDate, chargeQuery=null, chargeOwner=null;
let chargeEvents = [], chargeSelected = null, chargeCursor = null, chargeCursorStack = [], chargeNextCursor = null, chargeBusy = false, chargeError = '', chargeRequest = 0;
let chargingTab = 'summary', chargingView = 'power-soc', chargingDays = 30, chargingMode = 'all';
let chargingSelection = 'current', chargeManagementOpen = false;
let chargingVisible = {power_kw:true,soc:true,voltage:true,current:true};
let chargingSession = null, chargingSeries = null, chargingStats = null, chargingAnalyticsError = '', chargingAnalyticsBusy = false, chargingAnalyticsRequest = 0, chargingPoint = 0;
let chargingAnalyticsLoadedKey = '', chargingAnalyticsLoadingKey = '';
let connectionFailures = 0, polling = false;
let pollFinished=Promise.resolve(),pollFollowup=null;
let stateChangeVersion=0,stateChangesPending=0;
let refreshMessage = '';
let samplingDraft = null;
const refreshMessages = {cached:'已复用本机缓存，未请求云端。',unchanged:'已读取云端，返回重复缓存，车辆时间与内容均未变化。',revision:'已读取云端，同一车辆时间的状态内容有修订。',superseded:'较旧的读取结果晚到，已保留较新的状态。',regression:'已读取云端，返回的车辆时间倒退，保留最后有效状态。',new:'已获得新车辆数据。',time_unknown:'已读取云端，车辆更新时间未知。'};

const vehiclePage = window.VehiclePage.create({getState:()=>state,request:api,redraw:render,escape:esc,age,active:()=>page==='car'});

let sectionTask='';
function openSectionTask(task){
  if(page==='energy'&&(!task||task==='records')){sectionTask='';selectChargingTab(task==='records'?'records':'summary');}
  else {if(page==='books')window.BookSession.write(state?.insights_context,'navigation',{task});sectionTask=task;}
  render();if(task&&task!=='records')insightsPage.openTool(task);
  window.scrollTo({top:0,left:0,behavior:'instant'});focusPageHeading();
}
const insightSections = ['car','energy','books','tracks','insights','settings','calendar','report'];
window.RefreshView.context=()=>[state?.insights_context||'',page,sectionTask,trackSource].join('|');
const insightsPage = window.InsightsPage.create({getState:()=>state,request:api,escape:esc,active:()=>insightSections.includes(page),review:openResearchReview,dictionary:{mount:container=>{reviewSync();if(!container.querySelector('#field-results'))container.innerHTML=fieldsPage();renderFields();},handle:()=>false,selected:()=>reviewSelected,select:selectReviewField,catalog:setReviewCatalog,study:setReviewStudy,onPanel:callback=>{reviewPanelMount=callback;},refresh:renderFields,editing:()=>reviewEditing,edit:editReviewStep,canEdit:canEditReview,propose:proposeReview},
  navigate:(section,view,date,eventId)=>{if(['ledger','life','costs'].includes(view)){enterBooks(view,date,eventId);return;}page=['calendar','report'].includes(view)?view:section;sectionTask=['insights','calendar','report'].includes(page)?'':view;render();if(date===undefined)insightsPage.openTool(view);else insightsPage.openDate(view,date);$('#insights-workspace')?.scrollIntoView({block:'start'});}});
const chargingReview = window.ChargingReviewPage.create({getState:()=>state,request:api,escape:esc,active:()=>page==='energy'&&!sectionTask&&chargingTab==='summary',openRecord:openOverviewRecord,openManagement:()=>selectChargingTab('records'),openLedger:row=>enterBooks('ledger',row.bill?.date||beijingDate(row.end_time),row.id)});
const overviewDashboard = window.OverviewDashboard.create({getState:()=>state,request:api,escape:esc,active:()=>page==='overview',attention:overviewAttentionItems,time:value=>Number.isFinite(value)?tripTagTime(value):'时间未知',openRecord:openOverviewRecord,
  openTool:(tool,date)=>{if(tool==='calendar'){page='calendar';sectionTask='';render();insightsPage.openDate('calendar',date);}else if(tool==='parameters'){openVehicleParameters();}else if(tool==='settings'){page='settings';sectionTask='';render();}else if(tool==='places'){page='tracks';sectionTask='';trackSource='tags';render();}else{if(tool==='ledger'||tool==='costs'){enterBooks(tool,date);return;}page='settings';sectionTask=tool;render();insightsPage.openDate(tool,date);}window.scrollTo(0,0);}});
async function openOverviewRecord(record){
  const context=state?.insights_context,date=beijingDate(record.end_time);
  if(record.kind==='trip_end'){
    page='tracks';sectionTask='';trackSource='local';trackDate=date;render();
    const h=syncLocalTrips();const finish=window.RefreshView.guard(()=>window.scrollTo(0,0));await loadLocalTrips(true);
    if(page!=='tracks'||context!==state?.insights_context||localTrips!==h)return;
    clearLocalRoute();h.selection=record.id;h.selected=h.events?.find(e=>e.id===record.id)||{...record,status:'ended'};renderLocalTripList();renderLocalTripDetail();if(showTrackPosition)loadLocalRoute();finish();
  }else{
    page='energy';sectionTask='';render();chargeDate=date;chargeQueryMode='day';chargeQuery={start:date};chargeCursor=null;chargeCursorStack=[];chargeSelected=record;selectChargingTab('records');render();const finish=window.RefreshView.guard(()=>window.scrollTo(0,0));await loadChargeEvents();finish();
  }
}
const tripTagTime = value => Number.isFinite(value) ? new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value)) : '未知';
const tripTagsPage = window.TripTagsPage.create({getState:()=>state,request:api,escape:esc,active:()=>page==='tracks'&&!sectionTask&&trackSource==='tags',time:tripTagTime});
const tripManager = window.TripManagement.create({getState:()=>state,getDate:()=>trackDate,request:api,escape:esc,
  active:()=>page==='tracks'&&!sectionTask&&trackSource==='local'&&tripManagementOpen,
  changed:revision=>{
    state.trip_records_revision=revision;
    if(localTrips){clearLocalRoute();localTrips.selection='day';localTrips.selected=null;localTrips.events=null;
      localTrips.cursor=null;localTrips.previous=[];localTrips.listRequest++;localTrips.listTask=null;
      renderLocalTripDetail();loadLocalTrips();}
    pollState(true);
  }});
const chargeManager = window.ChargeManagement.create({getState:()=>state,getDate:()=>chargeDate,request:api,escape:esc,
  active:()=>page==='energy'&&!sectionTask&&chargingTab==='records'&&chargeManagementOpen&&!!state?.model,
  changed:revision=>{
    const refreshStatistics=page==='energy'&&chargingTab==='statistics'&&!!chargingStats;
    state.charge_records_revision=revision;
    chargeRequest++;chargeBusy=false;chargeError='';
    chargingAnalyticsRequest++;chargingAnalyticsBusy=false;chargingAnalyticsError='';
    chargeEvents=[];chargeSelected=null;chargeCursor=null;chargeCursorStack=[];chargeNextCursor=null;
    chargingSession=chargingSeries=chargingStats=null;
    chargingSelection=chargingTab==='records'?'':'current';
    chargingAnalyticsLoadedKey=chargingAnalyticsLoadingKey='';
    render();
    if(page==='energy'){if(chargeQuery)loadChargeEvents();if(refreshStatistics)loadChargingAnalytics();}
    pollState(true);
  }});

const navigationGroups = [
  {label:'日常用车',pages:['overview','tracks','energy','car','books']},
  {label:'回顾与研究',pages:['calendar','report','insights']},
  {label:'采集与设置',pages:['settings']}
];

function navigation() {
  const nav=$('#navigation');
  if(!nav.children.length)nav.innerHTML=navigationGroups.map(group=>`<section class="navigation-group" aria-label="${group.label}"><h2>${group.label}</h2>${group.pages.map(key=>`<button class="nav-item" data-page="${key}">${icon(key)}${pages[key]}</button>`).join('')}</section>`).join('');
  for(const button of nav.querySelectorAll('[data-page]')){
    const selected=button.dataset.page===page;button.classList.toggle('active',selected);
    if(selected)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
  const compact=$('#mobile-navigation');
  if(!compact.children.length)compact.innerHTML=['overview','car','tracks','more'].map(key=>`<button data-page="${key}" aria-label="${pages[key]}">${icon(key)}<span>${{overview:'总览',car:'车辆',tracks:'轨迹',more:'更多'}[key]}</span></button>`).join('');
  for(const button of compact.querySelectorAll('[data-page]'))button.classList.toggle('active',page===button.dataset.page||button.dataset.page==='more'&&!['overview','car','tracks'].includes(page));
}
function focusPageHeading(){ navigationRestoreSerial++;navigationRestoring=false;$('#page-heading')?.focus({preventScroll:true}); }
function samplingSeconds(value){return Number.isFinite(value)&&value>0?`${value} 秒`:'未知';}
function samplingDescription(recording){
  const p=recording?.policy||{},normal=recording?.interval,wait=recording?.effective_interval;
  return `正常采样间隔 ${samplingSeconds(normal)}；后台最近等待 ${samplingSeconds(wait)}。${p.parking_mode==='same_as_normal'?'停车保持相同间隔。':''}${p.backoff_enabled?'故障或限流时会延长等待。':''}更快查询不保证车辆上传更快。`;
}
window.samplingDescription=samplingDescription;

async function api(path, data, timeout = 50000, analysisOptions = {}) {
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const stateResponse=['/api/state','/api/refresh','/api/recording'].includes(path.split('?')[0]);
  const analysis=data===undefined&&/^\/api\/(?:insights\/(?:calendar|parking|report|quality|charging-review|charging-place)|charging\/(?:process|statistics|series)|timeline|trip-overview|place-history|year-review|place-corrections)(?:\?|$)/.test(path);
  const identity=state?.insights_context,originPage=page,originTask=sectionTask,deadline=performance.now()+600000;
  const requestKey=state?.request_key||'';
  const options=data===undefined?{cache:'no-store',...(analysis?{headers:{Prefer:'respond-async'}}:{})}:{method:'POST',headers:{'Content-Type':'application/json','X-Request-Key':requestKey},body:JSON.stringify(data)};
  const lifetime=new AbortController();
  let target=path,ticket='',completed=false,cancelReason='分析已取消。';
  const stop=()=>lifetime.abort();
  const check=()=>{
    if(identity!==state?.insights_context){cancelReason='车辆或账号已切换，请重新读取分析。';stop();}
    else if(page!==originPage||sectionTask!==originTask||analysisOptions.active?.()===false)stop();
    else if(performance.now()>=deadline){cancelReason='分析等待超过 10 分钟，请稍后重试。';stop();}
  };
  const monitor=analysis?setInterval(check,100):null;
  if(analysis){analysisOptions.signal?.addEventListener('abort',stop,{once:true});window.addEventListener('pagehide',stop);if(analysisOptions.signal?.aborted)stop();}
  const changing=data!==undefined;
  if(changing){stateChangeVersion++;stateChangesPending++;}
  try{
    while(true){
      if(analysis){check();if(lifetime.signal.aborted)throw Error(cancelReason);}
      const controller=new AbortController(),abort=()=>controller.abort();
      lifetime.signal.addEventListener('abort',abort,{once:true});
      const timer=setTimeout(abort,analysis?Math.min(timeout,deadline-performance.now()):timeout);
      let response,value;
      try{
        response=await fetch(target,{...options,signal:controller.signal});
        if(response.status===401){location.replace('/');throw Error('请重新登录。');}
        try{value=await response.json();}catch(error){
          if(controller.signal.aborted||error.name==='AbortError')throw error;
          throw Error('本机服务响应无效，请重试。');
        }
        if(!object(value))throw Error('本机服务响应无效，请重试。');
        if(!response.ok){
          const failure=Error(typeof value.error==='string'&&value.error.trim()?value.error:'请求失败，请稍后重试。');
          Object.assign(failure,{status:response.status,code:value.code||'request_failed',retryable:value.retryable===true,retry_after_seconds:value.retry_after_seconds});
          throw failure;
        }
        if(stateResponse&&(
          typeof value.request_key!=='string'||!value.request_key||typeof value.authenticated!=='boolean'||
          !object(value.recording)||!object(value.monitoring)||
          !(value.recording.active===null||typeof value.recording.active==='boolean')||
          !(value.recording.interval===null||Number.isInteger(value.recording.interval))||
          typeof value.recording.status!=='string'||
          !(value.model===null||object(value.model)&&
            ['metrics','charging','lock','closure','metric_details'].every(key=>object(value.model[key]))&&
            ['fields','doors','tyres'].every(key=>Array.isArray(value.model[key])))))
          throw Error('本机服务响应无效，请重试。');
        if(analysis&&response.status===202){
          if(!/^\/api\/analysis\/[a-f0-9]{32}$/.test(value.analysis_job_url||''))throw Error('本机分析任务地址无效，请重新读取。');
          target=ticket=value.analysis_job_url;
        }
      }catch(error){if(controller.signal.aborted||error.name==='AbortError')throw Error(lifetime.signal.aborted?cancelReason:'本机服务响应超时，请稍后重试。');throw error;}
      finally{clearTimeout(timer);lifetime.signal.removeEventListener('abort',abort);}
      if(analysis){check();if(lifetime.signal.aborted)throw Error(cancelReason);}
      if(analysis&&response.status===202){
        const wait=Math.min(5000,Math.max(50,Number(value.retry_after_ms)||1000),Math.max(0,deadline-performance.now()));
        await new Promise(resolve=>{
          const finish=()=>{clearTimeout(delay);lifetime.signal.removeEventListener('abort',finish);resolve();};
          const delay=setTimeout(finish,wait);lifetime.signal.addEventListener('abort',finish,{once:true});
        });continue;
      }
      completed=true;
      if(data&&value.context===state?.insights_context&&['/api/place-corrections','/api/insights/ledger','/api/insights/trip-tags'].includes(path)&&data.operation!=='preview'&&!String(data.action||'').endsWith('preview'))window.recallInvalidate?.();
      if(changing&&value.context===state?.insights_context&&Object.hasOwn(value,'personal_records_revision'))state.personal_records_revision=value.personal_records_revision;
      return value;
    }
  }finally{
    if(changing){stateChangesPending--;stateChangeVersion++;}
    clearInterval(monitor);analysisOptions.signal?.removeEventListener('abort',stop);window.removeEventListener('pagehide',stop);
    if(ticket&&!completed){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2000);
      try{await fetch(ticket+'/cancel',{method:'POST',headers:{'Content-Type':'application/json','X-Request-Key':requestKey},body:'{}',keepalive:true,signal:controller.signal});}catch{}finally{clearTimeout(timer);}
    }
  }
}

function relativeTime(value) {
  if (!Number.isFinite(value)) return '更新时间未知';
  const seconds = Math.floor((Date.now()-value)/1000);
  if(seconds < -60) return '时间异常，请核对时钟';
  if(seconds < 60) return '不足 1 分钟前';
  if(seconds < 3600) return `${Math.floor(seconds/60)} 分钟前`;
  if(seconds < 86400) return `${Math.floor(seconds/3600)} 小时 ${Math.floor(seconds%3600/60)} 分钟前`;
  return `${Math.floor(seconds/86400)} 天前`;
}
function age(value, prefix = '') {
  return `<span data-age="${Number.isFinite(value)?value:''}" data-prefix="${esc(prefix)}">${esc(prefix+relativeTime(value))}</span>`;
}
function waitSeconds() { return Math.max(0,Math.ceil((state?.next_query_at || 0)-Date.now()/1000)); }
function updateClock() {
  updateOverviewAttention();
  document.querySelectorAll('[data-age]').forEach(el => {
    const value=el.dataset.age===''?null:Number(el.dataset.age);
    el.textContent=el.dataset.prefix+relativeTime(value);
  });
  const button = document.querySelector('[data-action="refresh"]');
  const remaining=waitSeconds();
  if(button) {
    button.disabled=busy || remaining>0;
    button.innerHTML=`${icon('refresh')}${busy?'读取中…':remaining?`等待 ${remaining} 秒`:'刷新状态'}`;
  }
  if($('#refresh-hint')) $('#refresh-hint').textContent=remaining?`${remaining} 秒后可再次请求云端`:'读取云端缓存，车辆可能尚未更新';
}
function updateConnection() {
  const disconnected=connectionFailures>=2;
  $('#connectivity-notice').hidden=!disconnected;
  $('#local-connection').textContent=disconnected?'本机服务已断开':connectionFailures?'正在重连…':'本机服务已连接';
  $('#connection').textContent=disconnected?'本机服务已断开':state?.error?'车辆读取需检查':state?.authenticated?'本机会话已保存':'尚未登录';
  $('#local-connection').classList.toggle('unknown',disconnected);
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500);
}

function pill(value, kind = '', symbol = '') { return `<span class="pill ${kind}">${symbol ? icon(symbol) : ''}${esc(value)}</span>`; }
function row(name, value) { return `<div class="inline-row"><span>${esc(name)}</span><strong>${esc(value)}</strong></div>`; }
function action(label, name, kind = '', symbol = '') { return `<button class="button ${kind}" data-action="${name}" ${busy ? 'disabled' : ''}>${symbol ? icon(symbol) : ''}${esc(label)}</button>`; }
function link(label, target) { return `<button class="text-link" data-page="${target}">${esc(label)}${icon('arrow')}</button>`; }
function empty(title, text, symbol = 'info') { return `<div class="empty">${icon(symbol)}<h2>${esc(title)}</h2><p>${esc(text)}</p></div>`; }
function head() {
  if(page==='books'){
    const id={ledger:'ledger-month',costs:'books-month',life:'life-month'}[sectionTask]||'books-month';
    const month=window.BookSession.month(state?.insights_context,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7));
    const life=window.BookSession.read(state?.insights_context,'life');
    const range=sectionTask==='life'&&life?.rangeMode==='custom'?`自定义区间 ${life.startDate} 至 ${life.endDate}`:'';
    return `<div class="page-head books-page-head"><div><h1 id="page-heading" tabindex="-1">用车账本</h1><div class="subtle">充电、日常支出与到期待办</div></div><div class="page-actions" id="books-period"><label class="books-month-control">账本月份<input id="${id}" data-books-period type="month" value="${esc(month)}" ${window.booksWritePending?.()?'disabled':''}></label><span class="books-custom-range">${esc(range)}${range?'<button class="button secondary" data-life="range-month" data-books-month-range>回到所选月份</button>':''}</span>${window.booksCanReturn?.()?'<button class="button secondary" data-books-return>返回来源页面</button>':''}</div></div>`;
  }
  return `<div class="page-head"><div><div class="eyebrow">MY ZEEKR / ${new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit'}).format(new Date())}</div><h1 id="page-heading" tabindex="-1">${pages[page]}</h1><div class="subtle">${descriptions[page]}</div></div><div class="page-actions">${page!=='tracks' && state?.vehicles?.length > 1 ? `<select id="vehicle-select" class="select" aria-label="选择车辆" >${state.vehicles.map(v => `<option value="${v.number}" ${v.number === state.vehicle ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>` : ''}<div class="refresh-control">${action(busy ? '读取中…' : '刷新状态','refresh','','refresh')}<span id="refresh-hint" class="subtle"></span></div></div></div>`;
}
let booksWriteOwner='',booksWriteBusy=false;
window.booksWritePending=()=>page==='books'&&booksWriteBusy&&booksWriteOwner===state?.insights_context;
window.syncBooksWriteControls=()=>{
  if(page!=='books')return;
  const pending=window.booksWritePending();
  document.querySelectorAll('#navigation [data-page],.task-navigation [data-section-task],[data-books-return],#books-summary [data-costs]').forEach(button=>{button.disabled=pending;});
};
window.updateBooksPeriod=({id,month,busy=false,customRange=''})=>{
  const container=$('#books-period');
  if(page!=='books'||!container||id!==({ledger:'ledger-month',costs:'books-month',life:'life-month'}[sectionTask]))return;
  let input=container.querySelector('input');
  if(input?.id!==id){container.innerHTML=`<label class="books-month-control">账本月份<input id="${id}" data-books-period type="month"></label><span class="books-custom-range"></span>${window.booksCanReturn?.()?'<button class="button secondary" data-books-return>返回来源页面</button>':''}`;input=container.querySelector('input');}
  if(input.value!==month)input.value=month;
  input.disabled=busy;
  booksWriteOwner=state?.insights_context;booksWriteBusy=busy;window.syncBooksWriteControls();
  container.querySelector('.books-custom-range').innerHTML=`${esc(customRange)}${customRange?`<button class="button secondary" data-life="range-month" data-books-month-range ${busy?'disabled':''}>回到所选月份</button>`:''}`;
};

function modelRequired() {
  if (state?.model) return '';
  const logged = state?.authenticated;
  return `<div class="card">${empty(logged ? '尚未读取车辆状态' : '连接你的极氪', logged ? '本机会话已就绪。点击“刷新状态”，读取车辆云端缓存。' : '先在本机终端完成登录，再返回页面刷新。手机号、验证码与凭据不进入页面。', 'car')}${!logged ? '<div class="empty" style="padding-top:0"><code>python3 -m zeekr_control login</code></div>' : ''}</div>`;
}

function metric(label, value, symbol, foot, battery = false) {
  if (value && typeof value==='object') {
    value=Number.isFinite(value.value)?`${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3}).format(value.value)}${value.unit==='%'?'%':` ${value.unit}`}`:'未知';
  }
  const parts = value.match(/^(.*?)(%| km)$/);
  const num = parts ? parts[1] : value;
  const unit = parts ? parts[2].trim() : '';
  const percent = battery && value.endsWith('%') ? Math.max(0, Math.min(100, parseFloat(value))) : 0;
  return `<div class="metric"><div class="metric-label">${icon(symbol)}${label}</div><div class="metric-value">${esc(num)}${unit ? `<span class="metric-unit">${unit}</span>` : ''}</div>${battery && value.endsWith('%') ? `<div class="battery-track"><div class="battery-fill" style="width:${percent}%"></div></div>` : ''}<div class="metric-foot">${esc(foot)}</div></div>`;
}

function tyres(compact = false) {
  return `<div class="tyre-grid">${state.model.tyres.map(t => `<div class="tyre-item"><span class="tyre-name">${esc(t.name)}</span><div><span class="tyre-value">${esc(compact && Number.isFinite(t.pressure_value)?`${t.pressure_value.toFixed(1)} kPa`:t.pressure)}</span><span class="tyre-temp">${esc(t.temperature)}</span></div></div>`).join('')}</div>`;
}

function eventSummary(event, kind) {
  if (!event) return `<p class="subtle">暂无已完成记录。</p>`;
  const format = value => Number.isFinite(value) ? new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value) : '未知';
  const complete = event.partial ? '部分记录' : '完整记录';
  if (kind === 'trip_end') return `<div class="event-summary"><strong>${format(event.distance_km)} km</strong><span>${format(event.start_soc)}% 至 ${format(event.end_soc)}%</span><small>${complete} · ${esc(new Date(event.end_time).toLocaleString('zh-CN',{hour12:false}))}</small></div>`;
  const capacity = Number.isFinite(event.estimated_kwh)
    ? `${format(event.estimated_kwh)} kWh（估算）` : '充入电量无法估算';
  return `<div class="event-summary"><strong>${format(event.start_soc)}% 至 ${format(event.end_soc)}%</strong><span>${capacity}</span><small>${complete} · ${esc(new Date(event.end_time).toLocaleString('zh-CN',{hour12:false}))}</small></div>`;
}

function eventTime(value) {
  if (!Number.isFinite(value)) return '未知';
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value)).replaceAll('/','-');
}

function eventDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '未知';
  const minutes=Math.round(seconds/60), hours=Math.floor(minutes/60), rest=minutes%60;
  if (hours && rest) return `${hours} 小时 ${rest} 分钟`;
  if (hours) return `${hours} 小时`;
  return `${minutes} 分钟`;
}

function chargeNumber(value, unit='') {
  return Number.isFinite(value)?`${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3}).format(value)}${unit?' '+unit:''}`:'未提供 / 未记录';
}
const chargingFormat = value => Number.isFinite(value) ? new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value) : '未知';

function chargingParameterGroups(start, end=null) {
  const rows=start?.parameters || end?.parameters || [];
  const endRows=new Map((end?.parameters || []).map(item=>[item.key,item]));
  const display=item=>`${chargeNumber(item?.value,item?.unit)}${item?.note?' · '+item.note:''}`;
  return [...new Set(rows.map(item=>item.group))].map(group=>`<section class="charging-parameter-group"><h3>${esc(group)}</h3><div class="charging-parameter-grid">${rows.filter(item=>item.group===group).map(item=>`<div class="charging-parameter"><span>${esc(item.label)}</span>${end?`<small>起点：${esc(display(item))}</small><small>终点：${esc(display(endRows.get(item.key)))}</small>`:`<strong>${esc(chargeNumber(item.value,item.unit))}</strong>${item.note?`<small>${esc(item.note)}</small>`:''}`}</div>`).join('')}</div></section>`).join('');
}

function startEvidenceView(value, compact = false) {
  const stamp = time => Number.isFinite(time) && time > 0 && time <= 32503680000000;
  const clock = time => stamp(time) ? new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(time) : '未知';
  const known = value && ['bounded','first_observation'].includes(value.basis) && stamp(value.first_state_time) && stamp(value.detected_at);
  if (!known) return compact?'<p class="charge-start-caption">起点证据缺失 · 实际开始时间未知，原记录起点保留。</p>':'<div class="start-evidence"><strong>起点证据：历史证据缺失</strong><p>实际开始时间未知；原记录起点保留，无法据此补算真实开始。</p></div>';
  const bounded = value.basis === 'bounded' && stamp(value.earliest_time) && stamp(value.latest_time) && value.earliest_time < value.latest_time;
  if (compact) return `<p class="charge-start-caption">${bounded?'起点由相邻观测圈定，实际开始时间未精确记录。':'首次看到时已开始 · 实际开始时间未知，开头可能缺失。'}</p>`;
  const seconds = v => Number.isFinite(v) && v >= 0 ? new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(v) + ' 秒' : '未知';
  const delay = Number.isFinite(value.delay_min_seconds) && value.delay_min_seconds >= 0
    ? bounded && Number.isFinite(value.delay_max_seconds) ? `${seconds(value.delay_min_seconds)} ～ ${seconds(value.delay_max_seconds)}` : `至少 ${seconds(value.delay_min_seconds)}，上限未知` : '时钟差异，待核验';
  return `<div class="start-evidence"><strong>起点证据：${bounded?'相邻观测圈定范围':'首次看到时已开始'}</strong>${bounded?`<p>可能开始范围：${esc(clock(value.earliest_time))} ～ ${esc(clock(value.latest_time))}</p>`:'<p>实际开始时间未知，开头可能缺失。</p>'}${row('首次活动样本',clock(value.first_state_time))}${row('系统首次发现',clock(value.detected_at))}${row('首次样本年龄',seconds(value.sample_age_seconds))}${row('发现延迟范围',delay)}<p>尚无精确开始事件。样本年龄不等于真实开始延迟；里程、电量按原采样点统计。</p></div>`;
}

function chargingUnavailable() {
  return `<p class="energy-caption">充电限值、停止原因、电池包温度、桩端结算电量与费用、预约时段：接口未提供或未核验。充电枪连接码不单独推断插拔；高压温度等级不是电池温度。</p>`;
}

function chargingCurrent(details) {
  return `<section class="card" id="charging-parameters"><div class="card-head"><div><h2>充电状态参数</h2><p class="card-meta">当前缓存观测 · ${esc(eventTime(details?.state_time))}</p></div>${pill('只读')}</div><div class="card-body"><div class="charging-power">${row('当前观测功率',chargeNumber(details?.power_kw,'kW'))}<p class="energy-caption">${details?.power_source==='ac_ui'?'交流充电电压 × 电流':details?.power_source==='dc_pile_ui'?'高压系统电压 × 直流桩侧电流 ÷ 1000（估算 kW）':'缺少可确认的充电与电气证据，暂不计算功率'}；同一观测计算值，不是实时保证或桩端结算值。</p></div>${chargingParameterGroups(details)}${chargingUnavailable()}</div></section>`;
}

function chartGeometry(points, key, options={}) {
  const valid=points.filter(point=>Number.isFinite(point.time)&&Number.isFinite(point[key]));
  if(!valid.length) return null;
  const times=valid.map(point=>point.time), values=valid.map(point=>point[key]);
  const minX=Number.isFinite(options.minX)?options.minX:Math.min(...times), maxX=Number.isFinite(options.maxX)?options.maxX:Math.max(...times);
  let minY=Number.isFinite(options.minY)?options.minY:Math.min(...values);
  let maxY=Number.isFinite(options.maxY)?options.maxY:Math.max(...values);
  if(minY===maxY) {
    const pad=Math.max(1,Math.abs(minY)*.05);
    if(Number.isFinite(options.minY)) maxY+=pad;
    else if(Number.isFinite(options.maxY)) minY-=pad;
    else {minY-=pad;maxY+=pad;}
  }
  const x=time=>minX===maxX?400:64+(time-minX)/(maxX-minX)*672;
  const y=value=>180-(value-minY)/(maxY-minY)*156;
  let previous=null,lastDot=null;
  const dots=[],commands=[],gaps=[];
  points.forEach((point,index)=>{
    if(!Number.isFinite(point.time)||!Number.isFinite(point[key])) { previous=null;return; }
    const px=x(point.time),py=y(point[key]);
    const line=point.lines?.[key]??point.segment_id;
    const connected=previous&&previous.segment_id===line;
    if(connected&&options.step) commands.push(`H${px.toFixed(1)} V${py.toFixed(1)}`);
    else commands.push(`${connected?'L':'M'}${px.toFixed(1)},${py.toFixed(1)}`);
    if(!connected&&lastDot) gaps.push({x:(lastDot.x+px)/2});
    const dot={x:px,y:py,index,time:point.time,segment_id:line};
    dots.push(dot);lastDot=dot;previous=dot;
  });
  return {path:commands.join(' '),dots,gaps,minX,maxX,minY,maxY,x,y};
}

function chargingTimeBounds(points) {
  const times=points.map(point=>point.time).filter(Number.isFinite);
  return times.length?{minX:Math.min(...times),maxX:Math.max(...times)}:{};
}

function chargingPointText(point) {
  return `${point?eventTime(point.time):'未知'} · SOC ${chargeNumber(point?.soc,'%')} · ${chargingView==='power-soc'?`功率 ${chargeNumber(point?.power_kw,'kW')}`:`电压 ${chargeNumber(point?.voltage,'V')} / 电流 ${chargeNumber(point?.current,'A')}`}`;
}

function chargingCombinedChart(electrical = false) {
  const points=chargingSeries?.points||[],bounds=chargingTimeBounds(points);
  const definitions=electrical ? [
    {key:'voltage',name:'电压',unit:'V',kind:'power'},
    {key:'current',name:'电流',unit:'A',kind:'soc',zero:true}
  ] : [
    {key:'power_kw',name:'功率',unit:'kW',kind:'power',zero:true},
    {key:'soc',name:'动力电池 SOC',unit:'%',kind:'soc',fixed:true}
  ];
  const series=definitions.map(item=>{
    const values=points.map(point=>point[item.key]).filter(Number.isFinite);
    const limits=item.fixed?{minY:0,maxY:100,step:true}:item.zero?{minY:Math.min(0,...values),maxY:Math.max(1,...values)*1.1}:{};
    return {...item,chart:chartGeometry(points,item.key,{...bounds,...limits})};
  });
  const heading=electrical?'电压与电流':'功率与动力电池 SOC';
  const empty=electrical?'电压或电流':'功率或电量';
  const axisNote=electrical?'蓝线读左轴电压，绿线读右轴电流':'蓝线读左轴功率，绿线读右轴电量';
  const reference=series.find(item=>item.chart)?.chart;
  const legend=series.map(item=>`<label><input type="checkbox" data-charging-series="${item.key}" aria-label="显示${item.name}" ${chargingVisible[item.key]?'checked':''}><i class="charging-line-key ${item.kind}" aria-hidden="true"></i>${item.name}${item.chart?'':'（无有效采样）'}</label>`).join('');
  const title=`<div class="charging-chart-head"><h3>${heading}</h3><span>共用时间轴 · 左轴 ${definitions[0].unit} / 右轴 ${definitions[1].unit}</span></div><div class="charging-series-legend">${legend}</div>`;
  if(!reference)return `<section class="charging-chart charging-chart-combined">${title}<div class="chart-empty">该记录未保存有效${empty}采样</div></section>`;
  const labels=series.map(item=>{
    if(!item.chart||!chargingVisible[item.key])return '';
    const right=item.kind==='soc',chart=item.chart;
    return `<text class="chart-axis chart-axis-${item.kind}" x="${right?736:64}" y="15" text-anchor="${right?'end':'start'}">${item.key==='soc'?'SOC':item.name} ${item.unit}</text>`+[chart.maxY,(chart.minY+chart.maxY)/2,chart.minY].map(value=>`<text class="chart-axis chart-axis-${item.kind}" x="${right?748:56}" y="${chart.y(value)+5}" text-anchor="${right?'start':'end'}">${Number(value.toPrecision(4))}${item.unit==='%'?'%':''}</text>`).join('');
  }).join('');
  const gaps=[...new Set(series.filter(item=>chargingVisible[item.key]).flatMap(item=>item.chart?.gaps.map(gap=>gap.x.toFixed(1))||[]))].map(x=>`<line class="chart-gap" x1="${x}" y1="24" x2="${x}" y2="180"><title>观测缺口，缺失采样不连线</title></line>`).join('');
  const lines=series.filter(item=>chargingVisible[item.key]&&item.chart).map(item=>`<path class="chart-line chart-line-${item.kind}" d="${item.chart.path}"/>`+item.chart.dots.map(dot=>`<circle class="chart-point chart-point-${item.kind}${dot.index===chargingPoint?' selected':''}" data-point-index="${dot.index}" cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="${dot.index===chargingPoint?5:2.5}"/>`).join('')).join('');
  const selected=selectedChargingPoint(),cursor=Number.isFinite(selected?.time)?reference.x(selected.time):null;
  const cursorLine=Number.isFinite(cursor)?`<line class="chart-cursor" x1="${cursor.toFixed(1)}" y1="24" x2="${cursor.toFixed(1)}" y2="180"/>`:'';
  const time=value=>new Date(value).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const ticks=reference.minX===reference.maxX?[reference.minX]:[reference.minX,(reference.minX+reference.maxX)/2,reference.maxX];
  const timeLabels=ticks.map((value,index)=>`<text class="chart-axis" x="${reference.x(value)}" y="212" text-anchor="${ticks.length===1?'middle':index===0?'start':index===ticks.length-1?'end':'middle'}">${esc(time(value))}</text>`).join('');
  return `<section class="charging-chart charging-chart-combined">${title}<div class="charging-chart-scroll" tabindex="0" role="region" aria-label="${heading}图表，可横向滚动，下方时间选择器可用方向键选择"><svg viewBox="0 0 820 242" data-charging-chart data-min-time="${reference.minX}" data-max-time="${reference.maxX}" role="img" aria-label="${heading}双轴图，共用北京时间横轴；缺口断线${electrical?"":"，电量为阶梯线"}"><path class="chart-grid" d="M64 24H736M64 102H736M64 180H736"/>${labels}${timeLabels}<text class="chart-axis" x="736" y="237" text-anchor="end">北京时间</text>${gaps}${cursorLine}${lines}</svg></div><p class="charging-chart-note">${series.some(item=>chargingVisible[item.key])?axisNote+'；移动或点选游标查看同一观测。':'曲线已隐藏；勾选上方图例可恢复。'}缺口断线，缺值不补零。${electrical?"":"目标电量与预计剩余时间未提供或未核验。"}</p></section>`;
}

function setChargingPoint(index) {
  const points=chargingSeries?.points||[];
  if(!points.length)return;
  chargingPoint=Math.max(0,Math.min(points.length-1,index));
  const point=points[chargingPoint],picker=document.getElementById('charging-point');
  if(picker){picker.value=chargingPoint;picker.closest('label').querySelector('span').textContent=chargingPointText(point);}
  document.querySelectorAll('.charging-charts svg[data-min-time]').forEach(svg=>{
    const min=Number(svg.dataset.minTime),max=Number(svg.dataset.maxTime),x=min===max?400:64+(point.time-min)/(max-min)*672;
    const cursor=svg.querySelector('.chart-cursor');
    if(cursor){cursor.style.display=Number.isFinite(point.time)?'':'none';if(Number.isFinite(point.time)){cursor.setAttribute('x1',x.toFixed(1));cursor.setAttribute('x2',x.toFixed(1));}}
    svg.querySelectorAll('.chart-point').forEach(dot=>{const selected=Number(dot.dataset.pointIndex)===chargingPoint;dot.classList.toggle('selected',selected);dot.setAttribute('r',selected?'5':'2.5');});
  });
}

function selectChargingChartPoint(event) {
  const svg=event.target.closest?.('svg[data-charging-chart]');
  if(!svg)return;
  const rect=svg.getBoundingClientRect(),min=Number(svg.dataset.minTime),max=Number(svg.dataset.maxTime);
  const time=min+(((event.clientX-rect.left)/rect.width*svg.viewBox.baseVal.width-64)/672)*(max-min);
  const points=chargingSeries?.points||[];
  let nearest=-1;
  points.forEach((point,index)=>{if(Number.isFinite(point.time)&&(nearest<0||Math.abs(point.time-time)<Math.abs(points[nearest].time-time)))nearest=index;});
  if(nearest>=0&&nearest!==chargingPoint)setChargingPoint(nearest);
}

function selectedChargingPoint() {
  const points=chargingSeries?.points || [];
  return points[Math.min(chargingPoint,Math.max(0,points.length-1))] || null;
}

function chargeHistoryPanel() {
  return `<section class="charge-history-section" id="charge-history"><div class="charge-history-head"><div><h2>充电记录</h2><p>按结束时间归入北京时间日期，每页显示 20 条。</p></div><div class="charge-query-controls"><label>查询方式<select id="charge-query-mode" aria-label="充电记录查询方式"><option value="day" ${chargeQueryMode==='day'?'selected':''}>单日</option><option value="range" ${chargeQueryMode==='range'?'selected':''}>日期区间</option></select></label><label>${chargeQueryMode==='day'?'充电记录日期':'充电记录开始日期'}<input type="date" id="charge-date" value="${esc(chargeDate)}"></label>${chargeQueryMode==='range'?`<label>充电记录结束日期<input type="date" id="charge-end-date" value="${esc(chargeEndDate)}"></label>`:''}<button class="button" data-action="charge-query" ${chargeBusy?'disabled':''}>${chargeBusy?'查询中…':'查询充电记录'}</button></div></div><div class="charge-history-layout ${chargeSelected?'has-selection':''}"><section class="card charge-list-card"><div id="charge-list">${chargeHistoryBody()}</div></section><div id="charge-record-view" ${chargeSelected?'':'hidden'}>${chargeSelected?chargeDetail(chargeSelected):''}</div></div></section>`;
}

function chargingProcess(compact = false) {
  if(chargingAnalyticsBusy&&!chargingSession) return `<div class="charge-loading" role="status">正在读取充电过程…</div>`;
  if(chargingAnalyticsError) return `${empty('充电过程读取失败',chargingAnalyticsError,'energy')}<div class="charge-empty-action"><button class="button secondary" data-action="analytics-retry">重试</button></div>`;
  if(!chargingSession||chargingSession.status==='empty') return chargingTab==='records'
    ? empty('该记录暂无充电过程采样','事件摘要与已保存参数仍可查看；不使用当前车辆状态补填。','energy')
    : `<div class="energy-idle">${icon('energy')}<div><h2>暂无进行中的充电过程</h2><p class="energy-caption">确认充电后，在这里查看本次观测；历史过程从“充电记录”查看。</p></div></div>`;
  const historical=chargingSession.status==='ended', point=selectedChargingPoint(), points=chargingSeries?.points || [];
  const summary=`<div class="charging-process-summary"><div><span>${historical?'历史起点':'本次起点'}</span><strong>${Number.isFinite(chargingSession.start_soc)?chargingFormat(chargingSession.start_soc)+'%':'未知'}</strong></div><div><span>${historical?'历史终点':'当前 SOC'}</span><strong>${Number.isFinite(chargingSession.end_soc)?chargingFormat(chargingSession.end_soc)+'%':'未知'}</strong></div><div><span>观测功率</span><strong>${chargeNumber(chargingSession.power_kw,'kW')}</strong></div><div><span>采样覆盖</span><strong>${chargingSeries?.raw_count||0} 点${chargingSeries?.has_gaps?' · 有缺口':''}</strong></div></div>`;
  const selector=points.length?`<label class="charging-point-picker">时间选择器<input id="charging-point" type="range" min="0" max="${points.length-1}" value="${Math.min(chargingPoint,points.length-1)}"><span>${chargingPointText(point)}</span></label>`:'';
  return `<div class="charging-process-title">${historical?pill('历史详情','warn'):pill('本次观测','good')}${compact?'':`<span>${esc(eventTime(chargingSession.start_time))} 至 ${esc(eventTime(chargingSession.end_time))}</span>`}</div>${compact?`<div class="charge-sampling-meta"><span>采样覆盖 ${chargingSeries?.raw_count||0} 点${chargingSeries?.has_gaps?' · 有缺口':''}</span><span>观测功率 ${chargeNumber(chargingSession.power_kw,'kW')}</span></div>`:summary+startEvidenceView(chargingSession.start_evidence)}<div class="charging-view-switch"><button data-action="charging-view" data-view="power-soc" class="${chargingView==='power-soc'?'active':''}">功率与 SOC</button><button data-action="charging-view" data-view="electrical" class="${chargingView==='electrical'?'active':''}">电气细节</button></div><div class="charging-charts">${chargingView==='power-soc'?chargingCombinedChart():chargingCombinedChart(true)}</div>${selector}<p class="energy-caption">同一车辆状态时间轴；缺口断线，缺值不补零。停止只表示已观测停止，不解释为充满、达到目标或已拔枪。</p>`;
}

function chargingStatistics() {
  const controls=`<div class="charging-stat-controls"><div><button data-action="stats-days" data-days="7" class="${chargingDays===7?'active':''}">最近 7 天</button><button data-action="stats-days" data-days="30" class="${chargingDays===30?'active':''}">最近 30 天</button></div><label>模式筛选<select id="charging-mode"><option value="all" ${chargingMode==='all'?'selected':''}>全部</option><option value="ac" ${chargingMode==='ac'?'selected':''}>AC</option><option value="dc" ${chargingMode==='dc'?'selected':''}>DC</option></select></label><button class="button secondary" data-action="stats-query" ${chargingAnalyticsBusy?'disabled':''}>查询充电统计</button></div>`;
  if(chargingAnalyticsBusy&&!chargingStats) return controls+ `<div class="charge-loading" role="status">正在计算充电统计…</div>`;
  if(chargingAnalyticsError) return controls+empty('充电统计读取失败',chargingAnalyticsError,'energy');
  const stats=chargingStats;
  if(!stats) return controls+empty('尚未查询充电统计','选择统计周期与模式，点击“查询充电统计”。','energy');
  const s=stats.summary, max=Math.max(1,...stats.daily.map(day=>day.estimated_kwh||0));
  const bars=stats.daily.map(day=>{const total=day.estimated_kwh,hasRecords=day.count>0;const value=hasRecords?`<span class="charging-day-value" style="bottom:${Number.isFinite(total)?total/max*145+4:4}px">${Number.isFinite(total)?chargingFormat(total):'未知'}</span>`:'';return `<div class="charging-day" title="${esc(day.date)} · ${chargingFormat(total)} kWh"><div class="charging-bar-slot">${value}<div class="charging-bar"><i class="ac" style="height:${day.ac_kwh/max*100}%"></i><i class="dc" style="height:${day.dc_kwh/max*100}%"></i><i class="unknown" style="height:${day.unknown_kwh/max*100}%"></i></div></div><time class="charging-date" datetime="${esc(day.date)}"><span class="charging-date-month">${day.date.slice(5,7)}月</span><span class="charging-date-day">${day.date.slice(8)}</span></time></div>`}).join('');
  const records=stats.records.length?stats.records.map(record=>`<button class="charging-stat-record" data-action="stats-detail" data-event-id="${esc(record.id)}"><span>${esc(eventTime(record.end_time))}</span><b>${record.mode==='ac'?'AC':record.mode==='dc'?'DC':'未知'} · ${chargeNumber(record.start_soc,'%')} → ${chargeNumber(record.end_soc,'%')}</b><small>${record.partial?'部分记录 · ':''}${eventDuration(record.duration_seconds)} · ${Number.isFinite(record.estimated_kwh)?chargingFormat(record.estimated_kwh)+' kWh（估算）':'电量估算条件不足'}</small></button>`).join(''):`<div class="chart-empty">所选范围没有已记录事件；不代表车辆没有充电。</div>`;
  const current=stats.current?`<div class="notice info">${icon('energy')}进行中会话：${stats.current.mode==='ac'?'AC':stats.current.mode==='dc'?'DC':'模式未知'} · ${chargeNumber(stats.current.start_soc,'%')} → ${chargeNumber(stats.current.end_soc,'%')}。单列展示，不计入已结束次数。</div>`:'';
  return `${controls}${current}<div class="charging-stat-summary"><div><span>已结束次数</span><strong>${s.ended_count}</strong><small>完整 ${s.complete_count} · 部分 ${s.partial_count}</small></div><div><span>估算充入电量</span><strong>${chargingFormat(s.estimated_kwh)}<small> kWh</small></strong><small>纳入 ${s.included_energy_count}（含片段 ${s.partial_energy_count}）· 条件不足 ${s.excluded_energy_count}</small></div><div><span>观测时段</span><strong>${eventDuration(s.duration_seconds)}</strong><small>${s.included_duration_count} 条有效时段 · 非连续充电时长</small></div></div><section class="card charging-daily"><div class="card-head"><h2>每日估算充入电量 <small class="charging-daily-unit">kWh</small></h2><span class="charging-legend"><span><i aria-hidden="true"></i>AC</span><span><i class="dc" aria-hidden="true"></i>DC</span><span><i class="unknown" aria-hidden="true"></i>未知</span></span></div><div class="charging-bars">${bars}</div><p class="energy-caption">按充电结束日归档，完整与片段的有效观测均计入。空位表示无可用估算，不代表未充电；片段不补算未观测部分，SOC 电量不代表桩端计量。</p></section><section class="card"><div class="card-head"><h2>单次记录</h2>${pill(`${stats.records.length} 条`)}</div><div class="charging-stat-records">${records}</div></section>`;
}

function clearChargingStatistics(){
  chargingAnalyticsRequest++;chargingStats=null;chargingAnalyticsError='';chargingAnalyticsBusy=false;chargingAnalyticsLoadedKey=chargingAnalyticsLoadingKey='';renderChargingWorkspace();
}

function energyTools() {
  const item=(id,label)=>`<button class="button secondary" data-section-task="${id}">${label}</button>`;
  return `<nav class="energy-tools" aria-label="能源相关工具"><span>相关工具</span><div>${window.InsightsPage.toolsFor('energy').map(tool=>item(tool.id,tool.label)).join('')}<button class="button secondary" data-action="energy-ledger">充电账本</button></div></nav>`;
}

function recentChargeSummary() {
  const event=state?.recent_events?.charge_end;
  if(!event)return `<section class="energy-recent"><h2>最近一次充电</h2><p class="energy-caption">${state?.recent_events?.error?'本地事件暂不可用，请稍后重试。':'暂无已结束记录；不代表车辆没有充电。'}</p><button class="button secondary" data-action="energy-records">查看充电记录</button></section>`;
  return `<section class="energy-recent"><div class="energy-recent-head"><h2>最近一次充电</h2><span>${esc(eventTime(event.start_time))} 至 ${esc(eventTime(event.end_time))} · ${event.partial?'部分记录':'完整记录'}</span></div><div class="energy-recent-values"><strong>${chargeNumber(event.start_soc,'%')} 至 ${chargeNumber(event.end_soc,'%')}</strong><span>观测时段 ${eventDuration(event.duration_seconds)}</span><span>${Number.isFinite(event.estimated_kwh)?`估算 ${chargingFormat(event.estimated_kwh)} kWh`:'电量估算条件不足'}</span></div><div class="energy-recent-footer"><span class="energy-caption">SOC 估算，非桩端计量${event.partial?'；仅代表已观测片段':''}</span><button class="button secondary" data-action="energy-latest">查看记录</button></div></section>`;
}

function chargingRecords() {
  return chargeHistoryPanel()+`<details class="energy-management" data-detail="energy-management" ${chargeManagementOpen?'open':''}><summary>管理充电记录</summary>${chargeManagementOpen?'<div id="charge-management"></div>':''}</details>`;
}

function chargingWorkspace(details) {
  const tabs=[['summary','充电回顾'],['parameters','能源参数']];
  const activeTab=chargingTab==='records'?'summary':chargingTab;
  const body=chargingTab==='summary'?'<div id="charging-review"></div>':chargingTab==='records'?`<div class="cr-records-heading"><h3>充电记录管理</h3><button data-action="charging-tab" data-tab="summary">返回充电回顾</button></div>${chargingRecords()}`:energyParameters(details);
  return `<section class="charging-workspace"><div class="charging-tabs" role="tablist" aria-label="能源内容">${tabs.map(([key,label])=>`<button id="charging-tab-${key}" role="tab" aria-controls="charging-tab-panel" aria-selected="${activeTab===key}" data-action="charging-tab" data-tab="${key}" class="${activeTab===key?'active':''}">${label}</button>`).join('')}</div><div id="charging-tab-panel" class="charging-tab-panel" role="tabpanel" aria-labelledby="charging-tab-${activeTab}">${body}</div></section>`;
}

function selectChargingTab(tab) {
  chargingTab=tab;
  const selection=tab==='records'?chargeSelected?.id || '': 'current';
  chargingAnalyticsRequest++;chargingAnalyticsBusy=false;chargingAnalyticsError='';
  chargingAnalyticsLoadingKey='';
  if(selection!==chargingSelection){chargingSession=chargingSeries=null;chargingAnalyticsLoadedKey='';chargingPoint=0;}
  chargingSelection=selection;
  if(tab!=='records')chargeManager.suspend();
  renderChargingWorkspace();
  ensureChargingAnalytics(selection);
  queueMicrotask(persistNavigation);
}

function chargingAnalyticsKey(selected='current') {
  const vehicle=[state?.insights_context||'',state?.vehicle||''].join('|');
  if(chargingTab==='statistics') return `${vehicle}|statistics|${chargingDays}|${chargingMode}|${state?.charge_records_revision||0}`;
  const revision=selected==='current'?(state?.snapshot_revision||state?.model?.updated_time||''):'';
  return `${vehicle}|${chargingTab}|${selected}|${chargingView}|${revision}`;
}

function ensureChargingAnalytics(selected='current') {
  if(chargingTab!=='records'||!selected||selected==='current') return;
  const key=chargingAnalyticsKey(selected);
  if(key===chargingAnalyticsLoadingKey||key===chargingAnalyticsLoadedKey&&chargingSession) return;
  loadChargingAnalytics(selected,key);
}

async function loadChargingAnalytics(selected='current',key=chargingAnalyticsKey(selected)) {
  const request=++chargingAnalyticsRequest;
  chargingAnalyticsLoadingKey=key;
  chargingAnalyticsBusy=true; chargingAnalyticsError='';
  if(page==='energy') renderChargingWorkspace();
  try {
    if(chargingTab==='statistics') {
      const result=await api(`/api/charging/statistics?days=${chargingDays}&mode=${chargingMode}`);
      if(request!==chargingAnalyticsRequest||key!==chargingAnalyticsKey(selected)||page!=='energy'||chargingTab!=='statistics')return;
      chargingStats=result;
    }
    else if(['process','records'].includes(chargingTab)) {
      const result=await api(`/api/charging/process?id=${encodeURIComponent(selected)}&view=${chargingView}`);
      if(request!==chargingAnalyticsRequest||key!==chargingAnalyticsKey(selected)||page!=='energy'||!['process','records'].includes(chargingTab)||selected!==chargingSelection||sectionTask) return;
      chargingSession=result.session;chargingSeries=result.series;
      chargingPoint=Math.min(chargingPoint,Math.max(0,(result.series.points||[]).length-1));
    }
    if(request===chargingAnalyticsRequest) chargingAnalyticsLoadedKey=key;
  } catch(error) { if(request===chargingAnalyticsRequest) chargingAnalyticsError=error.message; }
  finally { if(request===chargingAnalyticsRequest){chargingAnalyticsLoadingKey='';chargingAnalyticsBusy=false;renderChargingWorkspace();} }
}

function renderChargingWorkspace(){
  return window.RefreshView?window.RefreshView.preserve($('#main'),renderChargingWorkspaceContent):renderChargingWorkspaceContent();
}
function renderChargingWorkspaceContent(){
  const target=$('.charging-workspace');
  if(target&&page==='energy') {
    const manager=target.querySelector('#charge-management');
    const open=[...target.querySelectorAll('details[open][data-detail]')].map(item=>item.dataset.detail);
    const focused=document.activeElement?.closest('[data-detail]')?.dataset.detail;
    target.outerHTML=chargingWorkspace(state?.model?.charging_details);
    if(manager&&$('#charge-management'))$('#charge-management').replaceWith(manager);
    open.forEach(key=>{const item=document.querySelector(`[data-detail="${CSS.escape(key)}"]`);if(item)item.open=true;});
    if(focused) document.querySelector(`[data-detail="${CSS.escape(focused)}"] summary`)?.focus({preventScroll:true});
    mountChargeManagement();
    if(chargingTab==='summary')chargingReview.mount($('#charging-review'));else chargingReview.suspend();
  }
}

function mountChargeManagement() {
  const container=$('#charge-management');
  if(container&&page==='energy'&&!sectionTask&&chargingTab==='records'&&chargeManagementOpen&&state?.model)chargeManager.mount(container);
}

document.addEventListener('toggle',event=>{
  if(event.target.dataset?.detail!=='energy-management'||!event.target.isConnected)return;
  const open=event.target.open;
  if(open===chargeManagementOpen)return;
  chargeManagementOpen=open;
  if(open){
    const container=document.createElement('div');container.id='charge-management';
    event.target.append(container);mountChargeManagement();
  }else{chargeManager.suspend();$('#charge-management')?.remove();}
},true);

function chargeHistoricalParameters(details) {
  if (!details) return `<p class="charge-note">这条旧记录未保存充电参数；不使用当前车辆状态补填。</p>`;
  const metrics=details.metrics || {};
  const stats=[['采样峰值功率',metrics.sampled_peak_kw,'kW'],['时间加权平均功率',metrics.average_power_kw,'kW'],['有效功率样本',metrics.power_sample_count,'个'],['功率覆盖率',Number.isFinite(metrics.power_coverage)?metrics.power_coverage*100:null,'%'],['功率覆盖时长',metrics.power_covered_seconds,'秒'],['确认充电覆盖时长',metrics.charging_time_covered_seconds,'秒'],['充电时间覆盖率',Number.isFinite(metrics.charging_time_coverage)?metrics.charging_time_coverage*100:null,'%'],['续航增加',metrics.range_delta_km,'km'],['最大车辆数据间隔',metrics.max_state_gap_seconds,'秒'],['最大采集间隔',metrics.max_observed_gap_seconds,'秒'],['停止检测数据间隔',metrics.stop_detection_state_gap_seconds,'秒'],['停止检测采集间隔',metrics.stop_detection_observed_gap_seconds,'秒'],['尾段功率下降',metrics.tail_power_drop_percent,'%']];
  const mode=snapshot=>snapshot?.mode==='ac'?'交流':snapshot?.mode==='dc'?'直流':'未知';
  const status=snapshot=>snapshot?.charging===true?'充电中':snapshot?.charging===false?'未充电 / 已停止':'未知';
  return `<div class="charge-saved-details"><h3>已保存充电参数</h3>${row('起止充电模式',`${mode(details.start)} → ${mode(details.end)}`)}${row('起止充电状态',`${status(details.start)} → ${status(details.end)}`)}${row('起止观测功率',`${chargeNumber(details.start?.power_kw,'kW')} → ${chargeNumber(details.end?.power_kw,'kW')}`)}<div class="charging-parameter-grid">${stats.slice(0,4).map(([label,value,unit])=>`<div class="charging-parameter"><span>${label}</span><strong>${esc(chargeNumber(value,unit))}</strong></div>`).join('')}</div><details class="car-disclosure" data-detail="charge-saved-parameters"><summary><span>全部起止参数与采样质量</span></summary><div class="charge-saved-body">${row('起点车辆数据时间',eventTime(details.start?.state_time))}${row('终点车辆数据时间',eventTime(details.end?.state_time))}${row('起点采集时间',eventTime(details.start?.observed_at))}${row('终点采集时间',eventTime(details.end?.observed_at))}${stats.slice(4).map(([label,value,unit])=>row(label,chargeNumber(value,unit))).join('')}${chargingParameterGroups(details.start,details.end)}${chargingUnavailable()}</div></details><p class="energy-caption">仅比较该次充电已保存观测；部分记录的起点是首次观测，不是实际开始。峰值仅为采样峰值；平均功率需足够样本与覆盖率，缺失不等于零。</p></div>`;
}

function chargeDetail(event) {
  if (!event) return `<section class="card charge-detail" id="charge-detail">${empty('选择一条充电记录','从左侧列表选择记录后，在这里查看起止时间、电量变化和完整性。','energy')}</section>`;
  const format=value=>Number.isFinite(value)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value):'未知';
  const validDelta=Number.isFinite(event.start_soc)&&Number.isFinite(event.end_soc)&&event.end_soc>=event.start_soc;
  const delta=validDelta?event.end_soc-event.start_soc:null;
  const estimated=event.estimated_kwh;
  const note=Number.isFinite(estimated)
    ? `${event.partial?'部分记录的已观测电量已计入统计，未观测部分不补算。':''}估算使用该事件保存的电池容量与 SOC 变化，不代表充电桩结算电量。`
    : '该记录的起止时间、SOC 端点、容量或数据口径不满足估算条件，已有观测保留；未使用当前车型配置补算。';
  const value=Number.isFinite(estimated)?`${format(estimated)}<small> kWh（估算）</small>`:'充入电量无法估算';
  return `<section class="card charge-detail" id="charge-detail"><div class="card-head"><h2>充电详情</h2>${pill(event.partial?'部分记录':'完整记录',event.partial?'warn':'good')}</div><p class="charge-record-period">记录起点 ${esc(eventTime(event.start_time))}<span>结束时间 ${esc(eventTime(event.end_time))}</span></p><div class="charge-key-facts"><div class="charge-soc"><div><span>起始 SOC</span><strong>${format(event.start_soc)}${Number.isFinite(event.start_soc)?'<small>%</small>':''}</strong></div><span class="charge-soc-arrow" aria-hidden="true">→</span><div><span>结束 SOC</span><strong>${format(event.end_soc)}${Number.isFinite(event.end_soc)?'<small>%</small>':''}</strong></div><p>${Number.isFinite(delta)?`增加 ${format(delta)} 个百分点`:'电量增加未知'}</p></div><div class="charge-key-value"><span>估算充入电量</span><strong>${value}</strong></div><div class="charge-key-value"><span>记录时长</span><strong>${esc(eventDuration(event.duration_seconds))}</strong></div></div><p class="charge-estimate-caption ${event.partial?'warning':''}">${Number.isFinite(estimated)?`${event.partial?'部分记录 · 未观测部分不补算。':''}SOC 电量估算，非充电桩结算电量。`:esc(note)}</p>${startEvidenceView(event.start_evidence,true)}<section class="energy-record-process"><h2>所选记录的充电过程</h2>${chargingProcess(true)}</section><details class="charge-record-disclosure" data-detail="charge-record-evidence"><summary>起点证据与估算说明</summary><div>${startEvidenceView(event.start_evidence)}<p class="charge-note ${event.partial?'warning':''}">${esc(note)}</p></div></details><details class="charge-record-disclosure" data-detail="charge-record-parameters"><summary>已保存充电参数与采样质量</summary><div>${chargeHistoricalParameters(event.charging_details)}</div></details></section>`;
}

function chargeRecord(event,index) {
  const selected=chargeSelected?.id===event.id;
  const mode=event.charging_details?.start?.mode || event.charging_details?.end?.mode || event.mode;
  const modeLabel=mode==='ac'?'AC · 交流':mode==='dc'?'DC · 直流':'充电方式未知';
  const soc=value=>Number.isFinite(value)?`${value}%`:'未知';
  const energy=Number.isFinite(event.estimated_kwh)?`${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(event.estimated_kwh)} kWh（估算）`:'电量未知';
  return `<article class="charge-record-item"><button class="charge-record ${selected?'selected':''}" data-action="charge-select" data-event-id="${esc(event.id)}" aria-label="查看充电记录 ${index+1}" aria-expanded="${selected}" ${selected?'aria-controls="charge-detail" aria-current="true"':''}><div><strong>${esc(eventTime(event.start_time))} 至 ${esc(eventTime(event.end_time))}</strong><span>${modeLabel} · ${event.partial?'部分记录':'完整记录'}</span></div><div><b>${soc(event.start_soc)} 至 ${soc(event.end_soc)}</b><span>${esc(eventDuration(event.duration_seconds))}</span></div><div><b>${esc(energy)}</b><span>${selected?'详情已展开':'查看详情'}</span></div></button></article>`;
}

function chargeHistoryBody() {
  let body;
  if (chargeBusy && !chargeEvents.length) body='<div class="charge-loading" role="status">正在读取充电记录…</div>';
  else if (chargeError) body=`${empty('充电记录读取失败',chargeError,'energy')}<div class="charge-empty-action"><button class="button secondary" data-action="charge-retry">重试</button></div>`;
  else if (!chargeQuery) body=empty('尚未查询充电记录','选择单日或日期区间，点击“查询充电记录”。','energy');
  else if (!chargeEvents.length) body=`${empty('该日期暂无充电记录','已结束的本地充电记录会显示在这里；尚未确认结束的会话不会列入。','energy')}<div class="charge-empty-action"><button class="button secondary" data-action="charge-query">重新查询</button></div>`;
  else body=`<div class="charge-records" role="region" aria-label="充电记录列表" tabindex="0">${chargeEvents.map(chargeRecord).join('')}</div><div class="event-pagination"><button class="button secondary" data-action="charge-prev" ${chargeCursorStack.length?'':'disabled'}>上一页</button><button class="button secondary" data-action="charge-next" ${chargeNextCursor?'':'disabled'}>下一页</button></div>`;
  return body;
}

function renderChargeHistory(){
  return window.RefreshView?window.RefreshView.preserve($('#main'),renderChargeHistoryContent):renderChargeHistoryContent();
}
function renderChargeHistoryContent(){
  const list=$('#charge-list');
  if (!list) return;
  const layout=list.closest('.charge-history-layout');
  const opened=[...layout.querySelectorAll('details[open][data-detail]')].map(el=>el.dataset.detail);
  const focusId=document.activeElement?.dataset.eventId;
  list.innerHTML=chargeHistoryBody();
  const view=layout.querySelector('#charge-record-view');view.hidden=!chargeSelected;view.innerHTML=chargeSelected?chargeDetail(chargeSelected):'';layout.classList.toggle('has-selection',!!chargeSelected);
  opened.forEach(key=>{const detail=layout.querySelector(`details[data-detail="${CSS.escape(key)}"]`);if(detail)detail.open=true;});
  if(focusId)[...list.querySelectorAll('[data-event-id]')].find(el=>el.dataset.eventId===focusId)?.focus({preventScroll:true});
}

async function loadChargeEvents() {
  if(!chargeQuery)return;
  const owner=state?.insights_context;
  const request=++chargeRequest;
  chargeBusy=true;chargeError='';
  if(chargingTab==='records'&&!chargeSelected){
    chargingAnalyticsRequest++;chargingAnalyticsBusy=false;chargingAnalyticsError='';
    chargingSelection='';chargingSession=chargingSeries=null;chargingAnalyticsLoadedKey=chargingAnalyticsLoadingKey='';
    renderChargingWorkspace();
  }else renderChargeHistory();
  const button=$('[data-action="charge-query"]');if(button){button.disabled=true;button.textContent='查询中…';}
  try {
    const result=await api(`/api/events?date=${encodeURIComponent(chargeQuery.start)}&kind=charge_end${chargeQuery.end?'&end='+encodeURIComponent(chargeQuery.end):''}${chargeCursor?`&cursor=${encodeURIComponent(chargeCursor)}`:''}`);
    if(request!==chargeRequest||owner!==state?.insights_context) return;
    chargeEvents=result.events||[];chargeNextCursor=result.next_cursor||null;
    const selected=chargeSelected&&chargeEvents.find(item=>item.id===chargeSelected.id);
    if (selected) chargeSelected=selected;
    else if (!chargeSelected) chargeSelected=chargeEvents[0]||null;
  } catch(error) {
    if(request!==chargeRequest||owner!==state?.insights_context) return;
    chargeEvents=[];chargeNextCursor=null;chargeError=error.message;
  } finally {
    if(request===chargeRequest&&owner===state?.insights_context){
      chargeBusy=false;
      if(chargingTab==='records'){
        const selected=chargeSelected?.id || '';
        if(selected!==chargingSelection){chargingSession=chargingSeries=null;chargingAnalyticsLoadedKey='';chargingPoint=0;}
        chargingSelection=selected;renderChargingWorkspace();ensureChargingAnalytics(selected);
      }else renderChargeHistory();
    }
  }
}

const carArtwork = {
  hero: {files:['car-hero-530-b50b228bdd5b.webp','car-hero-1060-3d95179dfcc2.webp'],width:1060,height:450,sizes:'(max-width: 850px) 420px, 600px'},
  photo: {files:['car-photo-600-15846a50293e.webp','car-photo-1200-337464614403.webp'],width:1200,height:671,sizes:'(max-width: 620px) 360px, 600px'},
  top: {files:['car-top-512-a02b0e693dee.webp','car-top-1024-32aab937fc29.webp'],width:1024,height:1536,sizes:'(max-width: 620px) 180px, 300px'},
};
function carImage(kind, alt, priority = false) {
  const {files,width,height,sizes}=carArtwork[kind];
  return `<img src="/${files[1]}" srcset="/${files[0]} ${width/2}w, /${files[1]} ${width}w" sizes="${sizes}" width="${width}" height="${height}" loading="${priority?'eager':'lazy'}" decoding="async" ${priority?'fetchpriority="high"':''} alt="${esc(alt)}">`;
}
function mapOwner() {
  return JSON.stringify([state?.request_key,state?.insights_context,state?.vehicle]);
}

let overviewPartOwner='',overviewPart='rf',overviewStatus='',overviewDetailOpen=false;
function overviewParts(){
  const m=state.model,lock=m.lock.value;
  return [['rf','右前'],['rr','右后'],['lf','左前'],['lr','左后']].map(([key,name])=>({key,query:name,...(m.doors.find(door=>door.name===name)||{door:'未知',lock:'未知',window:'未知'}),name:name+'门',glyph:'Door'}))
    .concat([{key:'hood',glyph:'Hood',name:'前舱盖',query:'engineHood',door:m.hood},{key:'trunk',glyph:'Trunk',name:'尾门',query:'trunk',door:m.trunk},{key:'central',glyph:'Central',name:'锁车状态',query:'centralLocking',door:m.lock.confirmed?(lock==='已锁车'?'已锁':lock==='未锁车'?'未锁':lock):'未知'}]);
}
function overviewStatuses(parts){
  return parts.flatMap(part=>part.window!==undefined?['door','window','lock'].map((key,i)=>({part:part.key,name:part.name.replace(/门$/,'')+['车门','车窗','门锁'][i],value:part[key]})):[{part:part.key,name:part.name,value:part.door}]);
}
function overviewLockIcon(value){
  const glyph=value==='已锁'?'Lock':value==='未锁'?'Unlock':'Unknown';
  return `<span class="overview-lock-icon" role="img" aria-label="${esc(value==='已锁'?'已锁':value==='未锁'?'未锁':'锁止未知')}">${statusIcon(glyph)}</span>`;
}
function overviewReading(value,unit,round=false){
  const text=String(value??'未知'),number=unit&&text.endsWith(unit)?text.slice(0,-unit.length).trim():text;
  const valid=number.trim()!==''&&Number.isFinite(Number(number));
  return `<span class="overview-number"><strong>${esc(valid&&round?Number(number).toFixed(1):number)}</strong>${valid&&unit?`<span class="overview-value-unit ${unit==='kPa'?'car-tyre-unit':''}">${esc(unit)}</span>`:''}</span>`;
}
function overviewEnvironment(){
  const m=state.model,raw=m.fields.find(field=>field.group==='空气质量'&&field.key==='interiorPM25')?.value;
  const hasPm=(typeof raw==='number'||typeof raw==='string'&&raw.trim()!=='')&&Number.isFinite(Number(raw))&&Number(raw)>=0;
  return [{key:'outside',name:'车外',value:m.metrics.outside,unit:'°C'}, {key:'inside',name:'车内',value:m.metrics.inside,unit:'°C'}, {key:'pm25',name:'PM2.5',value:hasPm?raw:'暂无数据',unit:hasPm?'μg/m³':'',valid:hasPm}];
}
function overviewPartDetail(part){
  const reading=overviewEnvironment().find(item=>item.key===part?.key);
  if(reading){
    const pm=reading.key==='pm25';
    return `<h3 id="overview-detail-title">${esc(pm?'车内 PM2.5':reading.name+'温度')}</h3><div>${overviewReading(reading.value,reading.unit)}</div><p>${pm?'PM2.5 独立更新时间未提供':age(state.model.temperature_updated_time,'温度更新于 ')+' · 与整车状态可能不同步'}</p>${pm?'<p>单位按 μg/m³ 展示，接口单位定义尚未直接证实。</p>':''}<button class="text-link" data-overview-parameters="${pm?'interiorPM25':reading.key==='inside'?'interiorTemp':'exteriorTemp'}" data-parameter-group="${pm?'空气质量':'空调与座舱'}">查看参数${icon('arrow')}</button>`;
  }
  return `<h3 id="overview-detail-title">${esc(part.name)} · ${esc(part.door)}</h3>${part.window!==undefined?`<span class="overview-part-facts"><span>门锁 ${esc(part.lock)}</span><span>车窗 ${esc(part.window)}</span></span>`:''}<p>${age(state.model.updated_time,'车辆缓存 ')} · 不代表实时状态</p><button class="text-link" data-overview-parameters="${esc(part.query)}" data-parameter-group="门窗与安全">查看参数${icon('arrow')}</button>`;
}
function overviewDetailContent(){
  const part=overviewParts().find(part=>part.key===overviewPart)||overviewEnvironment().find(item=>item.key===overviewPart);
  return part?`<button class="overview-detail-close" data-overview-detail-close aria-label="关闭详情">×</button>${overviewPartDetail(part)}`:'';
}
function overviewDetailAnchor(){
  return document.querySelector(`.overview-part[data-overview-part="${overviewPart}"], [data-overview-reading="${overviewPart}"]`);
}
function positionOverviewDetail(){
  const pop=$('#overview-part-detail'),anchor=overviewDetailAnchor(),card=$('.overview-vehicle');
  if(!pop||pop.hidden||!anchor||!card)return;
  const box=card.getBoundingClientRect(),target=anchor.getBoundingClientRect(),gap=10;
  let left=target.right-box.left+gap;
  if(left+pop.offsetWidth>box.width-gap)left=target.left-box.left-pop.offsetWidth-gap;
  pop.style.left=Math.max(gap,Math.min(left,box.width-pop.offsetWidth-gap))+'px';
  const top=anchor.closest('.card-head,.overview-cabin')?target.bottom-box.top+gap:target.top-box.top;
  pop.style.top=Math.max(gap,Math.min(top,box.height-pop.offsetHeight-gap))+'px';
}
function closeOverviewDetail(restoreFocus=false){
  overviewDetailOpen=false;
  const pop=$('#overview-part-detail');if(pop)pop.hidden=true;
  document.querySelectorAll('.overview-part,[data-overview-reading]').forEach(el=>el.setAttribute('aria-expanded','false'));
  if(restoreFocus)overviewDetailAnchor()?.focus({preventScroll:true});
}
function showOverviewDetail(key){
  if(overviewDetailOpen&&overviewPart===key){closeOverviewDetail();return;}
  overviewPart=key;overviewDetailOpen=true;
  const pop=$('#overview-part-detail');pop.innerHTML=overviewDetailContent();pop.hidden=false;
  document.querySelectorAll('.overview-part,[data-overview-reading]').forEach(el=>{const selected=(el.dataset.overviewPart||el.dataset.overviewReading)===key;el.setAttribute('aria-expanded',String(selected));if(el.classList.contains('overview-part'))el.setAttribute('aria-pressed',String(selected));});
  positionOverviewDetail();
}
function overviewVehicle(){
  const m=state.model,parts=overviewParts(),statuses=overviewStatuses(parts),owner=mapOwner();
  if(owner!==overviewPartOwner){overviewPartOwner=owner;overviewStatus='';overviewPart='rf';overviewDetailOpen=false;}
  const attention=statuses.filter(item=>carStateKind(item.value)==='attention'),unknown=statuses.filter(item=>carStateKind(item.value)==='unknown');
  const list=items=>items.map(item=>`<button class="pill warn" data-overview-part="${item.part}">${esc(item.name)} · ${esc(item.value)}</button>`).join('');
  const art=state.profile?.image==='/car.svg'?`<div class="car-tyre-art">${carImage('top','极氪 001 俯视图，车头朝上')}</div>`:'<div class="car-tyre-no-art">车型图片待配置</div>';
  const readings=['左前','右前','左后','右后'].map(name=>{
    const tyre=m.tyres.find(tyre=>tyre.name===name),pressure=tyre?.pressure??'未知',hasUnit=/ kPa$/.test(pressure);
    return `<div class="car-tyre-reading" data-position="${name}"><span class="car-tyre-name">${name}</span><div>${overviewReading(hasUnit?pressure.slice(0,-4):pressure,hasUnit?'kPa':'',hasUnit)}</div><span class="car-tyre-temp">胎温 ${esc(tyre?.temperature??'未知')}</span></div>`;
  }).join('');
  const partButton=part=>{
    const kinds=[part.door,...(part.window!==undefined?[part.window,part.lock]:[])].map(carStateKind),kind=kinds.includes('attention')?'attention':kinds.includes('unknown')?'unknown':'safe';
    const central=part.key==='central',label=central?(part.door==='已锁'?'已锁车':part.door==='未锁'?'未锁车':'锁止未知'):part.name;
    return `<button id="overview-part-${part.key}" class="overview-part overview-part-${part.key} state-${kind}" data-overview-part="${part.key}" aria-label="${esc(part.name)} ${esc(part.door)}${part.window!==undefined?` 车窗${esc(part.window)} 门锁${esc(part.lock)}`:''}" aria-expanded="${overviewDetailOpen&&overviewPart===part.key}" aria-controls="overview-part-detail" aria-pressed="${overviewPart===part.key}">${central?`<span>锁车状态</span><span class="overview-lock-reading">${overviewLockIcon(part.door)}${label}</span>`:`<span class="overview-part-name">${esc(label)}${part.window!==undefined?overviewLockIcon(part.lock):''}</span>`}</button>`;
  };
  return `<section class="card overview-vehicle"><div class="card-head"><h2>车辆状态</h2>${partButton(parts.find(part=>part.key==='central'))}<button class="text-link" data-overview-tool="parameters">完整参数${icon('arrow')}</button></div>
  <div class="overview-vehicle-alerts"><div class="overview-status-counts"><button class="pill ${attention.length?'warn':''}" data-overview-status="attention" aria-expanded="${overviewStatus==='attention'}">需关注 ${attention.length} 项</button><button class="pill ${unknown.length?'warn':''}" data-overview-status="unknown" aria-expanded="${overviewStatus==='unknown'}">未知 ${unknown.length} 项</button></div>${!m.charging.confirmed?`<button class="pill warn" data-overview-tool="parameters">${statusIcon('Charge')}充电状态待确认</button>`:''}<div class="overview-status-list" data-status-list="attention" ${overviewStatus==='attention'?'':'hidden'}>${list(attention)}</div><div class="overview-status-list" data-status-list="unknown" ${overviewStatus==='unknown'?'':'hidden'}>${list(unknown)}</div></div>
  <div class="overview-cabin"><div class="overview-environment-values">${overviewEnvironment().map(item=>`<button class="overview-environment-reading ${item.key==='pm25'?'overview-pm25':''}" data-overview-reading="${item.key}" aria-expanded="${overviewDetailOpen&&overviewPart===item.key}" aria-controls="overview-part-detail"><span class="overview-reading-label">${item.name}</span>${overviewReading(item.value,item.unit)}</button>`).join('')}</div></div>
  <div class="car-tyre-diagram overview-vehicle-diagram"><div class="overview-vehicle-stage">${art}${parts.filter(part=>part.key!=='central').map(partButton).join('')}<div class="overview-tyre-readings">${readings}</div></div></div>
  <div id="overview-part-detail" class="overview-part-detail" role="dialog" aria-label="车辆状态详情" aria-live="polite" ${overviewDetailOpen?'':'hidden'}>${overviewDetailContent()}</div></section>`;
}
function openVehicleParameters(options={}){
  vehiclePage.openParameters(options);page='car';sectionTask='';render();window.scrollTo(0,0);focusPageHeading();
}
function overviewPower(){
  const m=state.model;
  const parts=(detail,fallback)=>{
    const text=detail&&typeof detail==='object'?(Number.isFinite(detail.value)?`${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3}).format(detail.value)}${detail.unit==='%'?'%':` ${detail.unit}`}`:'未知'):(detail||fallback||'未知');
    const match=text.match(/^(.*?)(%| km)$/);return {number:match?match[1]:text,unit:match?match[2].trim():'',percent:text.endsWith('%')?Math.max(0,Math.min(100,parseFloat(text))):null};
  };
  const battery=parts(m.metric_details?.battery,m.metrics.battery),range=parts(m.metric_details?.range,m.metrics.range);
  return `<div class="metric overview-power"><div class="metric-label">${icon('battery')}电量与续航</div><div class="overview-power-values"><div class="metric-value">${esc(battery.number)}${battery.unit?`<span class="metric-unit">${esc(battery.unit)}</span>`:''}</div><div class="overview-range"><span>预估</span><strong>${esc(range.number)}</strong>${range.unit?`<span>${esc(range.unit)}</span>`:''}</div></div>${Number.isFinite(battery.percent)?`<div class="battery-track" role="meter" aria-label="动力电池电量" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${battery.percent}"><div class="battery-fill" style="width:${battery.percent}%"></div></div>`:''}<div class="metric-foot">续航以车辆实际表现为准</div></div>`;
}
function overviewCollection(){
  const recording=state.recording||{},monitor=state.monitoring||{};
  const retrying=recording.active&&monitor.online===true&&['retrying','cooldown'].includes(monitor.status);
  const label=retrying?(monitor.status==='retrying'?'退避重试':'接口冷却'):{never:'尚未开启',paused:'已暂停',active:monitor.online===true?'在线运行':monitor.online===false?'后台未在线':'状态待确认',failed:'采集失败',offline:'后台未在线'}[recording.status]||(recording.active?'状态待确认':'已暂停');
  const activity=monitor.charge==='charging'?'充电记录中':monitor.trip==='driving'?'行程记录中':monitor.trip==='waiting'?'等待行程结束确认':'没有进行中活动的证据';
  return `<div class="overview-collection overview-secondary"><div class="overview-collection-info"><div class="overview-collection-row"><div class="overview-collection-state"><span>后台采集 <strong>${esc(label)}</strong></span><span>${retrying?'重试间隔':'采样间隔'} <strong>${esc((retrying?recording.effective_interval:recording.interval)??'未知')} 秒</strong></span><span>最近检查 <strong data-overview-last-sample>${esc(recording.last_sample||'未知')}</strong></span></div><section id="overview-attention" class="overview-attention" aria-label="需要留意" hidden></section></div><div class="overview-collection-meta"><span>${esc(activity)} · 非实时状态</span><span>本次读取 ${esc(state.read_at)} · 车辆缓存 ${esc(state.model.updated_at)}</span></div><p class="unknown overview-collection-error" ${recording.error?'':'hidden'}>${esc(recording.error||'')}</p></div><button class="button secondary" data-overview-tool="settings">采集设置</button><details class="data-explanation" data-detail="overview-explanation"><summary>数据说明与完整时间</summary><div class="explanation-content"><p>动力电池使用专用字段，与低压电池分开；续航为车辆返回的估计。</p><p>胎压显示一位小数，原始参数保留接口精度；不设置未经核对的报警阈值。未知不代表正常或异常；车型图片仅供参考。</p>${row('车辆状态时间',state.model.updated_at)}${row('温度状态时间',state.model.temperature_updated_at)}${row('最近云端读取',state.read_at)}<p>温度与整车可能不同步；云端读取不等于车辆产生新数据。定位时间和可信度见地图说明。</p></div></details></div>`;
}
function overview() {
  if(!state?.model)return '<section id="overview-attention" class="overview-attention" aria-label="需要留意" hidden></section>'+modelRequired();
  const m=state.model,profile=state.profile||{name:'我的车辆',image:''};
  const chargingRates=`<section class="metric-grid overview-compact-metrics overview-charging-rates" aria-label="本月实际补能与充电支出">
    <div class="metric"><div class="metric-label">本月实际补能</div><div class="metric-value"><span id="overview-metered-per-distance">未知</span><span class="metric-unit">kWh/100 km</span></div></div>
    <div class="metric"><div class="metric-label">本月实际充电支出</div><div class="metric-value"><span id="overview-charge-cost-per-distance">未知</span><span class="metric-unit">元/100 km</span></div></div>
    <div id="overview-charging-rate-note" class="metric-foot overview-charging-rate-note">按同期账单与里程表差计算</div>
  </section>`;
  return `<section class="hero"><div class="hero-copy"><div class="hero-title">${esc(profile.name)}</div><div class="hero-state">${pill(m.lock.confirmed?m.lock.value:'锁车状态未知',m.lock.confirmed?'good':'warn',m.lock.confirmed?'lock':'info')}${pill(m.charging.confirmed?m.charging.value:'充电状态未知',m.charging.confirmed?'':'warn','energy')}</div><div class="freshness">${icon('clock')}<div>${age(m.updated_time,'车辆数据更新于 ')}<span class="subtle">云端缓存 · 不代表实时状态</span></div></div><div class="hero-odometer">累计里程 <strong>${esc(m.metrics.odometer)}</strong></div></div><div class="overview-hero-summary">${overviewPower()}${chargingRates}<section class="metric-grid overview-metrics overview-compact-metrics"><div class="metric"><div class="metric-label">今日已记录里程</div><div class="overview-summary-reading"><div class="metric-value"><span id="overview-today-value">未知</span><span class="metric-unit">km</span></div><button class="text-link overview-calendar-link" data-overview-tool="calendar">用车日历${icon('arrow')}</button></div><div class="metric-foot" id="overview-today-note">正在读取已保存记录…</div></div><div class="metric"><div class="metric-label"><button class="text-link" data-overview-tool="costs">本月已录实际费用</button></div><div class="metric-value"><span id="overview-cost-value">未知</span><span class="metric-unit">元</span></div><div class="metric-foot" id="overview-cost-note">含充电、充电停车费与日常支出</div></div></section></div><div class="hero-car">${profile.image==='/car.svg'?carImage('hero',profile.image_alt,true):profile.image?`<img src="${esc(profile.image)}" alt="${esc(profile.image_alt)}">`:icon('car')}</div></section>
  ${overviewCollection()}
  <div class="grid-two grid-equal overview-health">${overviewLocation()}${overviewVehicle()}</div>
  <div class="overview-work-grid"><section class="card recent-events"><div class="card-head"><h2>最近行程与充电</h2><select class="select" id="overview-record-filter" aria-label="总览记录类型"><option value="all">全部记录</option><option value="trip_end">行程</option><option value="charge_end">充电</option></select></div><div class="card-body"><div id="overview-records"></div><button class="button secondary" data-overview-reload>重新读取记录汇总</button></div></section><aside class="card"><div class="card-head"><h2>待处理事项</h2></div><div class="card-body" id="overview-tasks"></div></aside></div>`;
}

function table(fields, paths = false) {
  if (!fields.length) return empty('暂无对应参数','接口尚未返回这一组字段；不以零值填充。');
  return `<div class="table-wrap"><table class="fields"><thead><tr><th>参数</th><th>当前值 / 原值</th><th>解释依据</th></tr></thead><tbody>${fields.map(f => `<tr><td>${esc(f.name)}${paths ? `<span class="field-path">${esc(f.path)}</span>` : ''}</td><td><span class="field-value">${esc(f.value)}</span>${f.evidence === '待核实' ? '<span class="field-path">原始值，含义待核对</span>' : ''}</td><td>${pill(f.evidence,f.evidence==='待核实'||f.evidence==='未知'?'warn':'')}</td></tr>`).join('')}</tbody></table></div>`;
}

// Classify interpreted labels only. Never translate unverified cloud enums here.
function carStateKind(value) {
  if (['关闭','已锁','已锁车'].includes(value)) return 'safe';
  if (['打开','开启','未锁','未锁车'].includes(value)) return 'attention';
  return 'unknown';
}
function carDisclosure(key, label, fields) {
  const uncertain = fields.filter(f => ['未知','待核实'].includes(f.evidence)).length;
  return `<details class="car-disclosure" data-detail="${key}"><summary><span>${label}</span><span class="car-detail-count">${fields.length ? `${fields.length} 项${uncertain ? ` · ${uncertain} 项待核实 / 未知` : ''}` : '暂无返回数据'}</span></summary>${table(fields,true)}</details>`;
}
function car() { return vehiclePage.render(modelRequired) + '<div id="insights-workspace"></div>'; }

function energyAttainment() {
  const profile=state.profile || {};
  const format=chargingFormat;
  const trip = state.range_attainment || {status:'no_trip'};
  const canCalculate = trip.status === 'available' && Number.isFinite(trip.ratio);
  const reasons = {no_trip:'等待后台确认一条已结束记录。', incomplete:'最近记录缺少可比较的端点，无法计算。', invalid:'最近记录的里程、电量或时间无效，或存在充电混入与口径变化。', no_consumption:'最近行程耗电为零或电量回升，无法计算。', no_rating:'当前车型缺少有效标称续航。', unavailable:'行程记录暂不可用，请稍后重试。'};
  return `<details class="energy-achievement" data-detail="energy-attainment"><summary><span>最近行程参考</span><strong>${canCalculate ? `${trip.ratio.toFixed(1)}%` : trip.status === 'no_trip' ? '暂无可计算行程' : '无法计算'}</strong>${pill(trip.partial?'最近已结束记录 · 片段':'最近已结束记录')}<span class="energy-caption">计算依据与详情</span></summary><div class="card-body"><div class="energy-ratio">${canCalculate ? `${trip.ratio.toFixed(1)}<small>%</small>` : `<span>${trip.status === 'no_trip' ? '暂无可计算行程' : '无法计算'}</span>`}</div>
      <p class="energy-caption">${canCalculate ? `按已观测里程与 SOC 下降，对比 ${esc(trip.standard)} 标称续航${trip.partial?'；仅代表这个片段':''}` : esc(reasons[trip.status] || reasons.invalid)}</p>
      ${canCalculate ? `<div class="energy-reference">${row('已观测里程',`${format(trip.distance_km)} km`)}${row('起止电量',`${format(trip.start_soc)}% 至 ${format(trip.end_soc)}%`)}${row('消耗电量',`${format(trip.used_soc)} 个百分点`)}${row('对应标称里程',`${format(trip.reference_km)} km`)}</div>` : ''}
      ${trip.start_at && trip.end_at ? `<p class="energy-caption energy-trip-time">行程开始：${esc(trip.start_at)}<br>行程结束：${esc(trip.end_at)}</p>` : ''}
      <p class="energy-caption">基于后台记录的里程与电量变化；下电确认 10 分钟后生成。电量取整及云端缓存延迟会影响精度。</p>
    </div></details>`;
}

function energyParameters(details) {
  const m=state.model, profile=state.profile || {};
  const electric = m.fields.filter(f => f.group === '能源与充电' || f.path === 'additionalVehicleStatus.chargeHvSts');
  const electricKeys = ['chargeUAct','chargeIAct','dcChargeSts','dcChargeIAct','dcChargePileUAct','dcChargePileIAct','chargeHvSts','hvTempLevel','ptReady'];
  const strategyKeys = ['bookChargeSts','chargeLidAcStatus','chargeLidDcAcStatus','disChargeSts','disChargeConnectStatus','disChargeUAct','disChargeIAct','timeToTargetDisCharged'];
  const primaryKeys = ['chargeLevel','distanceToEmptyOnBatteryOnly','chargeSts','chargerState','statusOfChargerConnection','timeToFullyCharged'];
  const other = electric.filter(f => ![...electricKeys,...strategyKeys,...primaryKeys].includes(f.key));
  return chargingCurrent(details) + `<section class="card car-data energy-details"><div class="card-head"><h2>能源详情</h2>${link('全部参数','fields')}</div><p class="card-meta">展开查看参数原值、单位验证情况与计算依据。</p>
    <details class="car-disclosure" data-detail="energy-formula"><summary><span>续航计算依据</span></summary><div class="car-disclosure-note"><p>达成率 = 实际行驶里程 ÷（标称续航 × 消耗电量百分点 ÷ 100）× 100%。消耗电量为同一行程起点电量减终点电量；里程为行程起止总里程之差。不使用当前剩余续航计算。</p><p>使用当前车辆最近一条已结束记录的有效端点，片段也可计算，仅代表已观测区间。充电混入、解码口径变化、电量未下降或数据无效时不计算；不回退展示更早记录。结果可超过 100%。</p><p>标称值来源：${esc(profile.range_source || '暂无来源资料')}。标准工况续航是车型参考值。</p><p>例如行驶 80 km，电量从 80% 降至 60%，标称 546 km，对应标称里程 109.2 km，达成率约 73.3%。短行程受电量取整影响较大，结果不用于判断电池健康。</p></div></details>
    ${carDisclosure('energy-status','充电状态原值',electric.filter(f => primaryKeys.includes(f.key)))}
    ${carDisclosure('energy-electric','电压、电流与高压参数',electric.filter(f => electricKeys.includes(f.key)))}
    ${carDisclosure('energy-strategy','预约、充电口与对外放电',electric.filter(f => strategyKeys.includes(f.key)))}
    ${carDisclosure('energy-other','电耗与其他能源参数',other)}
    <details class="car-disclosure" data-detail="energy-low-voltage"><summary><span>低压电池</span><span class="car-detail-count">独立于动力电池</span></summary><p class="car-disclosure-note">低压电池电量与健康字段不代表动力电池状态；未验证电气单位保留原值。</p>${table(m.fields.filter(f => f.group === '低压电池'),true)}</details>
  </section>`;
}

function energy() {
  if (!state?.model) return modelRequired() + '<div id="insights-workspace"></div>';
  if(chargeOwner!==state.insights_context){chargeOwner=state.insights_context;chargeRequest++;chargeQuery=null;chargeBusy=false;chargeError='';chargeEvents=[];chargeSelected=null;chargeCursor=null;chargeCursorStack=[];chargeNextCursor=null;chargeDateInitialized=false;chargingAnalyticsRequest++;chargingSession=chargingSeries=chargingStats=null;chargingSelection=chargingTab==='records'?'':'current';chargeManagementOpen=false;chargingAnalyticsBusy=false;chargingAnalyticsError='';chargingAnalyticsLoadedKey=chargingAnalyticsLoadingKey='';}
  if (!chargeDateInitialized) {
    const latestEnd=state.recent_events?.charge_end?.end_time;
    chargeDate=beijingDate(Number.isFinite(latestEnd)?latestEnd:Date.now());
    chargeEndDate=chargeDate;chargeDateInitialized=true;
  }
  return `${chargingWorkspace(state.model.charging_details)}${energyTools()}<div id="insights-workspace"></div>`;
}

function privacyGate(track = false) {
  return `<div class="map-empty">${icon(track?'tracks':'map')}<h2>${track?'按日期回看采样轨迹':'让位置，只在需要时出现'}</h2><p>显示位置后将加载高德地图底图，底图服务会收到对应区域的瓦片请求。经纬度文本默认隐藏。</p>${action('显示位置并加载地图','show-position')}<p class="subtle">随时可隐藏位置 · 不主动唤醒车辆</p></div>`;
}

function overviewLocation() {
  if (!state?.model) return modelRequired();
  if (!showPosition) return `<section class="card">${privacyGate()}</section>`;
  return `<section class="card overview-location-section" aria-label="车辆位置"><div class="location-heading"><div><h2 id="overview-location-title">定位地图 · 正在推算附近位置</h2><p class="subtle">最近返回的缓存位置，可能有延迟，不代表实时当前位置。</p></div><div class="location-actions">${action('隐藏位置','hide-position','secondary')}${action('缩小','location-zoom-out','secondary')}${action('放大','location-zoom-in','secondary')}${action('回到最近位置','recenter','secondary')}</div></div><div class="map-layout"><section class="map-card"><div id="map" class="map-canvas" aria-label="车辆位置地图"></div><div id="map-status" class="map-status" role="status">正在读取最近位置…</div></section><section class="card location-details" hidden><div class="card-head"><h2>定位信息</h2></div><div class="map-meta" id="location-info"><div class="subtle">正在读取…</div></div></section></div></section>`;
}

function tracksPage() {
  const toolbar = trackSource==='tags'?'':`<div class="track-toolbar"><label><span class="subtle">北京时间 </span><input type="date" id="track-date" aria-label="轨迹日期" value="${esc(trackDate)}"></label></div>`;
  return toolbar + (trackSource==='tags'?'<div id="trip-tags-workspace" class="insight-content"></div>':localTripsPage()) + '<div id="insights-workspace"></div>';
}

function accountNeedsAttention(){
  return state?.authenticated===false || state?.monitoring?.error?.startsWith('认证状态异常') ||
    /认证|尚未登录|请重新登录/.test(state?.error||'');
}

function overviewAttentionItems(){
  if(!state)return [];
  const recording=state.recording||{},monitor=state.monitoring||{},items=[],accountIssue=accountNeedsAttention();
  const add=(text,target='quality',urgent=true)=>items.push({text,target,urgent});
  if(accountIssue)add(state.authenticated===false?'车辆账号未连接':monitor.error?.startsWith('认证状态异常')?'账号认证异常':'账号连接需要检查','account');
  else if(state.error)add('车辆读取需要检查');
  if(monitor.status==='unavailable')add('采集状态暂不可用');
  else if(monitor.online===false || monitor.status==='not_started')add('后台未在线');
  else if(!accountIssue&&(monitor.status==='blocked'||recording.status==='failed'))add('采集需要处理');
  else if(monitor.status==='cooldown')add('接口冷却中','quality',false);
  else if(monitor.status==='retrying')add('采集连接重试中','quality',false);
  if(recording.active===false)add('采集已暂停');
  // Public health contains only the latest ten events. Count each event once,
  // even if both channels failed; charge-start uses Bark when its row exists.
  let failed=0,uncertain=0;
  for(const event of monitor.events||[]){
    const deliveries=event.kind==='charge_start'&&event.alert_delivery!=null?[event.alert_delivery]:[event.alert_delivery,event.delivery,event.image_delivery];
    if(deliveries.includes('failed'))failed++;
    else if(deliveries.includes('uncertain'))uncertain++;
  }
  if(failed)add(`最近 ${failed} 条通知失败`,'notifications');
  if(uncertain)add(`${uncertain} 条发送结果待确认`,'notifications');
  if(state.model){
    const timestamp=state.model.updated_time,elapsed=Date.now()-timestamp;
    if(!Number.isFinite(timestamp))add('车辆更新时间未知','quality',false);
    else if(elapsed < -30000)add('车辆时间超前，请核对时钟','quality',false);
    // Same 180-second age window as monitor.MAX_AGE/start_evidence.MAX_GAP.
    else if(elapsed>180000){
      const age=relativeTime(timestamp).replace(/前$/,'');
      add(monitor.status==='parked_waiting'&&monitor.online&&recording.active!==false?
        `最后状态为停车 · ${age}未更新，等待车辆更新`:`车况已 ${age}未更新`,'quality',false);
    }
  }
  return items;
}

function updateOverviewAttention(){
  if(page!=='overview')return;
  const node=$('#overview-attention');if(!node)return;
  const items=overviewAttentionItems();
  node.hidden=!items.length;
  if(!items.length){node.innerHTML='';return;}
  const label=items.some(item=>item.urgent)?'需要留意':['cooldown','retrying'].includes(state.monitoring?.status)?'状态提示':'缓存提示';
  const content=`${icon('info')}<div class="attention-items"><span class="attention-label">${label}</span>${items.map(item=>`<button class="text-link" data-attention-target="${item.target}">${esc(item.text)}</button>`).join('<span aria-hidden="true">·</span>')}</div><button class="button secondary" data-attention-target="${items[0].target}">查看处理</button>`;
  // Clock ticks must not replace a focused recovery control.
  if(node.innerHTML!==content&&!node.contains(document.activeElement))node.innerHTML=content;
}

function openAttention(target){
  page='settings';
  if(target==='quality'){openSectionTask('quality');return;}
  sectionTask='';render();
  const anchor=target==='notifications'?$('[data-detail="settings-notifications"]'):$('#settings-account');
  if(target==='notifications'&&anchor)anchor.open=true;
  anchor?.scrollIntoView({block:'start'});
  (target==='notifications'?anchor?.querySelector('summary'):$('#settings-account-title'))?.focus({preventScroll:true});
}

function collectionSummary(){
  const recording=state?.recording||{},monitor=state?.monitoring||{};
  const online=monitor.online===true;
  return `<section id="collection-status" class="collection-status" aria-label="采集运行状态"><div><h2>采集运行状态</h2><dl><div><dt>采集配置</dt><dd>${recording.active===true?'已启用':recording.active===false?'已暂停':'未知'}</dd></div><div><dt>后台进程</dt><dd>${online?'在线':'未在线'}</dd></div><div><dt>最近成功观测</dt><dd>${esc(recording.last_new||'未知')}</dd></div></dl>${!online?'<p>页面连接正常不代表采集后台在线。请查看采集诊断；恢复后台需在运行服务的设备上处理。</p>':''}</div><button class="button secondary" data-collection-diagnosis>查看采集诊断</button></section>`;
}

let notificationHealth={context:null,data:null,error:'',loading:false,serial:0,loadedAt:0};
const notificationStates={pending:'等待发送',preparing:'正在准备',ready:'准备完成',retry:'等待重试',sending:'发送中',sent:'已发送（接口确认）',failed:'发送失败',uncertain:'结果待确认',unknown:'结果待确认',skipped:'按规则跳过',cancelled:'已取消',local:'仅保存本地',historical:'历史补录，未推送'};
const notificationErrors={result_unknown:'发送结果待确认',service_unavailable:'服务状态需要检查',image_prepare_failed:'图片准备失败，未调用发送器',preparation_failed:'通知准备失败，未调用发送器',delivery_failed:'发送失败',delivery_uncertain:'发送结果待确认',send_failed:'发送失败',send_uncertain:'发送结果待确认',unavailable:'状态暂不可用'};
function notificationPart(part){
  if(part===null)return '不适用';if(!part)return '未记录';
  const label=notificationStates[part.state]||'状态未知';
  const detail=part.error_code?(notificationErrors[part.error_code]||'处理异常，请查看服务状态'):'';
  const facts=[Number.isFinite(part.attempts)?`发送尝试 ${part.attempts} 次`:'',part.next_attempt_at?`下次尝试 ${tripTagTime(part.next_attempt_at)}`:'',part.last_sent_at?`发送时间 ${tripTagTime(part.last_sent_at)}`:''].filter(Boolean);
  return esc(label+(detail?' · '+detail:''))+(facts.length?`<br><small>${esc(facts.join(' · '))}</small>`:'');
}
function notificationHealthMarkup(){
  const current=state?.insights_context??null;
  if(notificationHealth.context!==current)notificationHealth={context:current,data:null,error:'',loading:false,serial:notificationHealth.serial+1,loadedAt:0};
  const {data,error,loading}=notificationHealth;
  const serviceRows=Object.entries(data?.services||{}).map(([key,value])=>row({collector:'车辆采集',delivery:'通知发送',reports:'定期报表'}[key]||'后台任务',value.enabled===false?'未启用':value.error_code?'服务状态需要检查':value.online?'后台在线':'后台运行尚未确认')).join('');
  const systemRows=Object.entries(data?.system_alerts||{}).map(([key,value])=>`<tr><th scope="row">${key==='storage'?'存储提醒':'认证提醒'}</th><td>${notificationPart(value.parts?.bark)}</td><td>${notificationPart(value.parts?.text??null)}</td></tr>`).join('');
  const reports=data?.services?.reports,summary=data?.summary;
  const eventRows=(data?.events||[]).map(event=>`<tr><th scope="row">${esc({trip_start:'开始行程',trip_end:'行程总结',charge_start:'开始充电',charge_end:'充电总结',custom_reminder:'自定义提醒',tyre_alert:'胎压提醒'}[event.kind]||'通知')}<br><small>${esc(tripTagTime(event.created_at))}</small></th>${['bark','text','image'].map(part=>`<td>${notificationPart(event.parts?.[part])}</td>`).join('')}</tr>`).join('');
  const periodic=(data?.periodic_reports||[]).map(report=>`<tr><th scope="row">${esc({day:'日报',week:'周报',month:'月报'}[report.period]||'报表')}<br><small>${esc(report.start_date)} — ${esc(report.end_date)}</small></th><td>${notificationPart(report.parts?.text)}</td><td>${notificationPart(report.parts?.image)}</td></tr>`).join('');
  const next=reports?.next_due;
  const nextLabel=typeof next==='object'&&next?Object.entries(next).map(([key,value])=>`${{day:'日报',week:'周报',month:'月报'}[key]||key} ${typeof value==='number'?tripTagTime(value):value}`).join(' · '):typeof next==='number'?tripTagTime(next):next;
  return `<section id="notification-health" aria-label="通知投递健康"><div class="card-head"><h3>通知投递健康</h3><button class="button secondary" data-notification-health ${loading?'disabled':''}>${loading?'正在读取…':'重新读取通知状态'}</button></div>${error?`<p class="notice error" role="alert">${esc(error)}${data?' · 保留上次结果与原时间。':''}</p>`:''}${loading?'<p role="status">正在读取已保存的投递状态…</p>':''}${data?`${serviceRows}${(summary?.complete===false||data.unavailable_sources?.length)?'<p class="notice error" role="alert">部分通知来源暂不可用，以下统计可能不完整。</p>':''}<p class="subtle">截至 ${esc(tripTagTime(data.as_of))} · 当前车辆已保存通知中 ${summary?.failed_events??0} 条失败、${summary?.uncertain_events??0} 条结果待确认、${summary?.pending_events??0} 条处理中。失败按通知去重；按规则跳过不算失败。</p>${eventRows?`<p class="subtle">下表显示最近 ${data.events.length} 条通知。</p><div class="table-wrap"><table class="fields"><thead><tr><th>通知</th><th>Bark</th><th>文字</th><th>图片</th></tr></thead><tbody>${eventRows}</tbody></table></div>`:'<p class="subtle">当前车辆暂无已保存通知状态。</p>'}<h3>日、周、月报</h3><p>${reports?.enabled===false?'未启用':reports?.enabled===true?reports.online?'已启用 · 后台在线':'已启用 · 后台运行尚未确认':'启用状态未知'}</p>${reports?.enabled&&next?`<p class="subtle">下次计划：${esc(nextLabel)} · 北京时间</p>`:''}${periodic?`<div class="table-wrap"><table class="fields"><thead><tr><th>报表期间</th><th>文字</th><th>图片</th></tr></thead><tbody>${periodic}</tbody></table></div>`:'<p class="subtle">当前车辆暂无可核实的定期报表记录。</p>'}${systemRows?`<h3>系统提醒</h3><div class="table-wrap"><table class="fields"><thead><tr><th>提醒</th><th>Bark</th><th>文字</th></tr></thead><tbody>${systemRows}</tbody></table></div>`:''}<p class="subtle">“已发送”表示发送接口确认，不代表收件人已阅读。结果待确认时不自动重发。此处只读取状态，不启用报表或发送通知。</p>`:!loading?'<p class="subtle">展开后读取通知状态。</p>':''}</section>`;
}
function paintNotificationHealth(){const node=$('#notification-health');if(node)window.RefreshView.preserve(node.parentElement,()=>{node.outerHTML=notificationHealthMarkup();});}
async function loadNotificationHealth(force=false){
  if(page!=='settings'||sectionTask||!$('[data-detail="settings-notifications"]')?.open)return;
  notificationHealthMarkup();
  if(notificationHealth.loading||!force&&notificationHealth.data&&performance.now()-notificationHealth.loadedAt<30000)return;
  const current=notificationHealth.context,serial=++notificationHealth.serial;
  notificationHealth.loading=true;notificationHealth.error='';paintNotificationHealth();
  try{
    const data=await api('/api/notifications/health');
    if(serial!==notificationHealth.serial||current!==(state?.insights_context??null))return;
    if(data.context!==current)throw Error('账号或车辆已切换，请重新读取。');
    notificationHealth.data=data;notificationHealth.loadedAt=performance.now();
  }catch(error){if(serial===notificationHealth.serial&&current===(state?.insights_context??null))notificationHealth.error=error.message;}
  finally{if(serial===notificationHealth.serial){notificationHealth.loading=false;paintNotificationHealth();}}
}
document.addEventListener('toggle',event=>{if(event.target.matches?.('[data-detail="settings-notifications"]')&&event.target.open)loadNotificationHealth();},true);

function monitoringPanel() {
  const monitor = state?.monitoring || {status:'not_started',events:[]};
  const labels = {not_started:'尚未启用',fresh:'获得新数据',unchanged:'等待车辆更新',parked_waiting:'采集正常，等待车辆更新',stale:'车辆缓存过旧',blocked:'需要处理',cooldown:'接口冷却中',retrying:'连接重试中',stopped:'已停止',paused:'已暂停',unavailable:'状态暂不可用',degraded:'运行异常',error:'运行异常'};
  const activity = {waiting:'下电等待 10 分钟',driving:'行程记录中',idle:'暂无进行中的记录',charging:'充电记录中',unknown:'待确认'};
  const label = monitor.status === 'not_started' ? labels.not_started : monitor.online===true ? labels[monitor.status] || '状态待确认' : '监控未在线';
  const changes={new:'新车辆状态',repeat:'重复缓存，车辆时间与内容均未变化',revision:'同一车辆时间的内容修订',superseded:'较旧读取晚到，保留较新状态',regression:'车辆时间倒退，保留最后有效状态',time_unknown:'车辆更新时间未知'};
  const observation=monitor.data_change?row('最近读取',changes[monitor.data_change]||'待确认'):'';
  const parking=monitor.status==='parked_waiting'?'<p class="subtle">最后已知状态为停车。云端仍返回重复缓存，当前车况待更新；旧值不作为新样本或新提醒依据。</p>':'';
  return `<section class="card section-gap"><div class="card-head"><h2>自动行程与充电通知</h2>${pill(label,state?.recording?.active===true && monitor.online===true && ['fresh','unchanged','parked_waiting'].includes(monitor.status)?'good':'warn')}</div><div class="card-body"><p class="subtle">正常采样间隔 ${esc(samplingSeconds(state?.recording?.interval))}；停车、行驶和充电沿用此配置，故障或限流时退避。确认下电后等待 10 分钟发送行程总结；充电开始、停止时发送通知。云端数据延迟或缺失时，确认和通知也会延后。</p>${observation}${parking}${row('行程',activity[monitor.trip] || '待确认')}${row('充电',activity[monitor.charge] || '待确认')}${row('通知渠道','Bark 状态提醒＋企业微信详细报告')}${monitor.error?`<p class="unknown">${esc(monitor.error)}</p>`:''}<p class="subtle">采集与投递分别在后台运行；关闭浏览器不停止。暂停会停止新采集和常规通知领取，存储巡检与已启用报表继续；发送中的请求仍会完成。服务重启后默认恢复采集。</p>${notificationHealthMarkup()}</div></section>`;
}

function releaseSummary(){
  const info=state?.release;
  return `<section class="card section-gap" id="release-summary"><div class="card-head"><h2>实际发布版本</h2></div><div class="card-body">${info?.status==='recorded'?`<p>基础版本 <code>${esc(info.base_version.slice(0,12))}</code></p><ul>${info.features.map(f=>`<li>${esc(f.label)} · ${f.status==='matched'?'已上线（文件一致）':'文件与发布清单不一致，请核对'}</li>`).join('')}</ul><p class="subtle">来自当前运行目录的发布清单与文件哈希，不代表本地所有修改均已发布。</p>`:`<p>${info?.status==='invalid'?'发布清单无效，请在下次发布时重建。':'尚未记录发布清单，基础版本与上线功能范围未知。'}</p>`}</div></section>`;
}

function settings() {
  const recording = state?.recording || {active:true,interval:30,last_sample:'未知',last_new:'未知'};
  return `${collectionSummary()}<section class="card"><div class="card-head"><h2>连接与隐私</h2>${pill('Web 服务已连接')}</div><div class="card-body"><div class="settings-row" id="settings-account"><div><h3 id="settings-account-title" tabindex="-1">账号会话</h3><p>${accountNeedsAttention()?'车辆账号未连接或认证异常，点击重新连接完成短信验证。':state?.authenticated?'已发现车辆会话；可用性以最近一次车辆读取结果为准。':'尚未连接车辆账号，点击重新连接完成短信验证。'}</p></div><div class="vehicle-account-actions">${pill(accountNeedsAttention()?'需要重新连接':state?.authenticated?'会话已保存':'未登录',accountNeedsAttention()?'warn':'')}<button class="button secondary" data-vehicle-login aria-label="重新连接车辆账号">重新连接</button></div></div><div class="settings-row"><div><h3>总览位置显示</h3><p>总览地图默认显示，行程与轨迹地图默认隐藏，两处独立控制。此开关控制总览位置。隐藏后清除当前页面的地图与坐标；不会删除已有本地记录或停止采集。</p></div>${action(showPosition?'隐藏位置':'显示位置并加载地图',showPosition?'hide-position':'show-position','secondary')}</div></div></section><details class="settings-detail" data-detail="settings-notifications"><summary>通知状态与规则说明</summary>${monitoringPanel()}</details>
  <section class="card section-gap"><div class="card-head"><h2>本地轨迹采集</h2>${pill(({active:'采集中',paused:'已暂停',failed:'需要处理',offline:'后台未在线'})[recording.status] || '等待后台',recording.status==='active'?'good':'warn')}</div><div class="card-body"><div class="notice info">${icon('info')}服务启动默认开启；由同一后台保存轨迹并检测行程和充电。暂停会停止自动检查和常规通知领取，已有记录保留；存储巡检与已启用报表继续。网络故障退避重试；账号失效需更新会话。</div><div class="settings-row"><div><h3>采样间隔</h3><p id="sampling-help">${esc(samplingDescription(recording))}</p></div><div class="settings-control">${action(recording.active?'暂停采集':'开始采集','recording',recording.active?'secondary':'')}</div></div><div class="settings-row"><label for="interval">正常采样间隔（秒）</label><div class="settings-control"><input id="interval" type="number" min="${esc(recording.policy?.min_interval??10)}" max="${esc(recording.policy?.max_interval??60)}" step="1" aria-describedby="sampling-help" value="${esc(samplingDraft ?? recording.interval ?? '')}" ${busy?'disabled':''}>${action('保存间隔','save-interval','secondary')}</div></div>${recording.error?`<p class="unknown">${esc(recording.error)}</p>`:''}${row('已保存间隔', samplingSeconds(recording.interval))}${row('后台最近等待间隔', samplingSeconds(recording.effective_interval))}${row('最近采样检查',recording.last_sample)}${row('最近新增观测',recording.last_new)}${row('轨迹数据库大小',Number.isFinite(state?.storage_bytes)&&state.storage_bytes>=0?`${(state.storage_bytes/1024).toFixed(1)} KB`:'未知')}<div class="subtle">数据保存在运行服务的设备上；默认不自动删除历史记录。</div></div></section><details class="settings-detail" data-detail="settings-storage"><summary>存储与归档管理</summary><div id="settings-storage-root"><section hidden></section></div></details>${releaseSummary()}<section class="card section-gap"><div class="card-head"><h2>关于数据</h2></div><div class="card-body"><p class="subtle">界面依据已核对的字段规则解释车辆数据。社区接口可能变化；字段存在不代表硬件可用，更不代表远程控制已接入。</p>${row('Web 连接','当前页面已连接服务')}${row('数据来源','GW2 云端缓存')}</div></section><div id="insights-workspace"></div>`;
}

function updateHeartbeat() {
  if(page==='overview'&&state?.model){
    const latest=overviewCollection(),template=document.createElement('template');template.innerHTML=latest;
    const source=template.content.querySelector('.overview-collection-info'),target=$('.overview-collection-info');
    if(target){const error=target.querySelector('.overview-collection-error');if(error){error.hidden=!state.recording?.error;error.textContent=state.recording?.error||'';}for(const selector of ['.overview-collection-state','.overview-collection-meta']){const before=target.querySelector(selector),after=source.querySelector(selector);if(before&&after&&before.innerHTML!==after.innerHTML)before.innerHTML=after.innerHTML;}}
  }
  document.querySelectorAll('.inline-row').forEach(row => {
    const label=row.querySelector('span')?.textContent, value=row.querySelector('strong');
    if(label==='最近采样检查'&&value)value.textContent=state?.recording?.last_sample || '未知';
    if(label==='最近新增观测'&&value)value.textContent=state?.recording?.last_new || '未知';
  });
  updateConnection();updateClock();
}

function more() {
  return navigationGroups.map(group=>{
    const keys=group.pages.filter(key=>!['overview','car','tracks'].includes(key));
    return keys.length?`<section class="more-section" aria-label="${group.label}"><h2>${group.label}</h2><div class="more-grid">${keys.map(key=>`<button data-page="${key}">${icon(key)}<span>${pages[key]}<small>${descriptions[key]}</small></span>${icon('arrow')}</button>`).join('')}</div></section>`:'';
  }).join('');
}
function relatedTools() {
  if(!['energy','books','tracks','settings'].includes(page))return '';
  if(page==='tracks')return `<nav class="related-tools task-navigation" aria-label="行程与轨迹子功能">${[['local','本地记录'],['tags','行程标签']].map(([source,label])=>`<button class="button secondary" data-source="${source}" ${source==='tags'?'data-track-tags="true"':''} aria-pressed="${!sectionTask&&trackSource===source}">${label}</button>`).join('')}</nav>`;
  if(page==='energy'&&!sectionTask)return '';
  const base={car:'车辆状态',energy:'充电状态',settings:'采集与设置'}[page];
  const item=(id,label)=>`<button class="button secondary" data-section-task="${id}" aria-pressed="${sectionTask===id}">${label}</button>`;
  return `<nav class="related-tools task-navigation" aria-label="${pages[page]}子功能">${page==='books'?'':item('',base)}${window.InsightsPage.toolsFor(page).map(tool=>item(tool.id,tool.label)).join('')}</nav>`;
}

function render() {
  if (deferDateRender(render)) return;
  return window.RefreshView.preserve($('#main'),renderContent);
}
function renderContent() {
  const samplingFocused = page==='settings' && document.activeElement?.id==='interval';
  const managerNode=page==='tracks'&&!sectionTask&&trackSource==='local'&&tripManagementOpen?$('#trip-management'):null;
  const managerFocus=managerNode?.contains(document.activeElement)?document.activeElement:null;
  if(!(page==='tracks'&&!sectionTask&&trackSource==='local'&&tripManagementOpen))tripManager.suspend();
  const chargeManagerNode=page==='energy'?$('#charge-management'):null;
  const chargeManagerFocus=chargeManagerNode?.contains(document.activeElement)?document.activeElement:null;
  if(page!=='energy'||sectionTask||chargingTab!=='records'||!chargeManagementOpen)chargeManager.suspend();
  if(page!=='energy'||sectionTask||chargingTab!=='summary')chargingReview.suspend();
  if(page!=='insights')insightsPage.suspend();
  const insightsNode = insightSections.includes(page) ? document.getElementById('insights-workspace') : null;
  const insightsFocus = insightsNode?.contains(document.activeElement) ? document.activeElement : null;
  const tripTagsNode = page === 'tracks' && !sectionTask && trackSource === 'tags' ? $('#trip-tags-workspace') : null;
  const tripTagsFocus = tripTagsNode?.contains(document.activeElement) ? document.activeElement : null;
  const recallFocus=$('#recall-correction')?.contains(document.activeElement)?{id:document.activeElement.id,start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;
  const vehicleFocus = page === 'car' ? vehiclePage.focusSnapshot() : null;
  prepareLocalTripRender();
  const fieldFocus = $('#field-results') ? reviewFocusSnapshot() : null;
  queueMicrotask(persistNavigation);
  generation++;
  const openDetails = $('#main').dataset.page === page
    ? [...document.querySelectorAll('#main details[data-detail][open]')].map(el => el.dataset.detail) : [];
  const focusedDetail = $('#main').dataset.page === page ? document.activeElement?.closest('details[data-detail]')?.dataset.detail : null;
  if (map) { map.remove(); map = null; mapMarker = null; }
  navigation();
  $('#main').dataset.page=page;
  updateConnection();
  $('.breadcrumb').textContent = `我的车库 / ${state?.profile?.name || '我的车辆'}`;
  const error = transientError || state?.error;
  if(page==='books'&&!sectionTask){const last=window.BookSession.read(state?.insights_context,'navigation')?.task;sectionTask=['ledger','life','costs'].includes(last)?last:'costs';}
  if(page==='energy'&&sectionTask==='records'){sectionTask='';chargingTab='records';chargingSelection=chargeSelected?.id || '';}
  const taskPage=['car','energy','books','settings','tracks'].includes(page)&&sectionTask;
  const body = taskPage?'<div id="insights-workspace"></div>':{overview,car,energy,tracks:tracksPage,fields:fieldsPage,insights:()=>'<div id="insights-workspace"></div>',calendar:()=>'<div id="insights-workspace"></div>',report:()=>'<div id="insights-workspace"></div>',settings,more}[page]();
  const retainedImages = [...$('#main').querySelectorAll('img')].filter(image=>!image.closest('#map'));
  const retainedMap = $('#map')?.dataset.owner===mapOwner() ? $('#map').querySelector('img') : null;
  const retainedMarker = retainedMap ? $('#map').querySelector('.location-position-marker') : null;
  const content = document.createElement('template');
  content.innerHTML = head() + (page!=='overview'?overviewDashboard.backButton():'') + relatedTools() + (error ? `<div class="notice error" role="alert">${icon('info')}<p>${esc(error)}${state?.model?' · 下方保留上次读取的数据与原时间。':''}</p></div>` : '') + (['overview','car'].includes(page) && refreshMessage?`<div class="refresh-result" role="status">${esc(refreshMessage)}</div>`:'') + body + (state?.model && !['overview','energy'].includes(page) ? `<div class="status-footer">本次读取 ${esc(state.read_at)} · 车辆状态更新 ${esc(state.model.updated_at)}</div>` : '');
  // Adopt the inert fragment before moving loaded images into it. Moving them
  // to the template's separate document would restart no-store image requests.
  const fragment=document.adoptNode(content.content);
  for (const image of fragment.querySelectorAll('img')) {
    const index=retainedImages.findIndex(old=>old.getAttribute('src')===image.getAttribute('src')&&old.getAttribute('srcset')===image.getAttribute('srcset'));
    if(index>=0){const old=retainedImages.splice(index,1)[0];for(const attr of image.attributes)old.setAttribute(attr.name,attr.value);image.replaceWith(old);}
  }
  const nextMap=fragment.querySelector('#map');
  if(nextMap){nextMap.dataset.owner=mapOwner();if(retainedMap){nextMap.replaceChildren(retainedMap,...(retainedMarker?[retainedMarker]:[]));fragment.querySelector('#map-status').textContent='正在核对缓存位置 · 当前为上次底图，位置可能已变化。';}}
  $('#main').replaceChildren(fragment);
  if(page==='overview')queueMicrotask(positionOverviewDetail);else overviewDetailOpen=false;
  if(managerNode&&$('#trip-management')){$('#trip-management').replaceWith(managerNode);if(managerFocus?.isConnected)managerFocus.focus({preventScroll:true});}
  if(chargeManagerNode&&$('#charge-management')){$('#charge-management').replaceWith(chargeManagerNode);if(chargeManagerFocus?.isConnected)chargeManagerFocus.focus({preventScroll:true});}
  if (insightSections.includes(page)) {
    const workspace=document.getElementById('insights-workspace');
    const hidden=!['insights','calendar','report'].includes(page)&&!sectionTask || sectionTask==='records';
    if(insightsNode&&workspace)workspace.replaceWith(insightsNode);
    $('#insights-workspace').hidden=hidden;
    insightsPage.mount(document.getElementById('insights-workspace'),page);
    if (insightsFocus?.isConnected) insightsFocus.focus({preventScroll:true});
  }
  if (page === 'tracks' && !sectionTask && trackSource === 'tags') {
    if(tripTagsNode)$('#trip-tags-workspace').replaceWith(tripTagsNode);
    tripTagsPage.mount($('#trip-tags-workspace'));
    if(tripTagsFocus?.isConnected)tripTagsFocus.focus({preventScroll:true});
  }
  openDetails.forEach(key => { const detail = $(`details[data-detail="${key}"]`); if(detail) detail.open = true; });
  if (focusedDetail) $(`details[data-detail="${focusedDetail}"] > summary`)?.focus({preventScroll:true});
  updateClock();
  if(samplingFocused) $('#interval')?.focus({preventScroll:true});
  if (page === 'car'&&!sectionTask) {vehiclePage.restoreFocus(vehicleFocus);vehiclePage.ensure();}
  if (page === 'settings' && !sectionTask && window.StorageManagement) window.StorageManagement.mount($('#settings-storage-root'),api);
  if ($('#field-results')) {renderFields();reviewRestoreFocus(fieldFocus);}
  if (page === 'overview' && showPosition && state?.model) loadLocation(generation);
  if (page === 'energy' && (!sectionTask||sectionTask==='records') && state?.model) { mountChargeManagement(); if(chargingTab==='summary')chargingReview.mount($('#charging-review'));else ensureChargingAnalytics(chargingSelection); }
  if (page === 'tracks' && !sectionTask && trackSource === 'local'){mountLocalTrips();openDetails.filter(key=>key.startsWith('recall-')).forEach(key=>{const detail=$(`details[data-detail="${key}"]`);if(detail)detail.open=true;});if(focusedDetail?.startsWith('recall-'))$(`details[data-detail="${focusedDetail}"] > summary`)?.focus({preventScroll:true});}
  if(recallFocus){const field=document.getElementById(recallFocus.id);field?.focus({preventScroll:true});if(typeof recallFocus.start==='number')field?.setSelectionRange?.(recallFocus.start,recallFocus.end);}
  if(page==='overview')overviewDashboard.mount();else overviewDashboard.suspend();
}

function createMap(center, zoom = 14, options = {}) {
  if (!window.L) throw Error('地图组件无法加载，请重启本机服务。');
  if (!$('#map').parentElement.querySelector('.map-theme-note')) {
    const note=document.createElement('p');note.className='map-theme-note';
    note.textContent='地图底图保持原配色，以保证道路与地名可读。';
    $('#map').after(note);
  }
  map = AmapMaps.createMap('map', { attributionControl:true, scrollWheelZoom:false, ...options }).setView(center,zoom);
  AmapMaps.addTiles(map);
  return map;
}

function locationPositionMarker(location) {
  const marker=document.createElement('div');
  marker.className='location-position-marker';
  marker.setAttribute('role','img');
  marker.setAttribute('aria-label',location.trusted?'车辆缓存位置，非实时位置':'车辆缓存位置，候选位置，实时性未确认');
  marker.innerHTML=`<span class="location-marker-label">车辆缓存位置</span><span class="location-marker-car" aria-hidden="true">${icon('car')}</span><span class="location-marker-stem" aria-hidden="true"></span><span class="location-marker-dot" aria-hidden="true"></span>`;
  return marker;
}

async function loadLocation(version) {
  try {
    const location = await api('/api/location');
    if (generation !== version || !showPosition) return;
    $('#overview-location-title').textContent = location.approximate_name ? `定位地图 · ${location.approximate_name}（推算）` : '定位地图 · 暂未取得附近地名';
    $('#location-info').innerHTML = `${row('位置可信度',location.trusted?'接口标记可信':'位置未确认')}${row('整车缓存更新时间',location.updated_at)}${row('本次读取时间',location.read_at)}${row('GPS 采集时间','定位采集时间未提供')}${row('坐标系',location.coordinate_system)}<p class="subtle">${esc(location.transform)}。不以速度 0 判断停车。</p>${action(showCoordinates?'隐藏经纬度':'显示经纬度','coordinates','quiet')}${showCoordinates ? row('经纬度',location.valid?`${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`:'未知') : ''}`;
    if (!location.valid) {
      $('#map').classList.add('map-empty-state');
      $('#map').innerHTML = empty('暂时无法绘制位置','没有有效坐标，待车辆返回位置后再显示高德地图。','map');
      $('#map-status').textContent = '未绘制位置';
      return;
    }
    const container=$('#map');
    const source=`/api/location/map?zoom=${locationZoom}&revision=${encodeURIComponent(location.map_revision||'')}`;
    const status=location.trusted?'高德地图 · 缓存位置，不代表实时位置。':'高德地图 · 候选位置，未确认实时位置。';
    const previous=container.querySelector('img');
    const image=previous?.getAttribute('src')===source?previous:document.createElement('img');
    image.className='amap-position-image';image.alt='高德地图 · 最近缓存位置';
    image.onload=()=>{if(generation!==version||!showPosition)return;container.classList.remove('map-empty-state');container.replaceChildren(image,locationPositionMarker(location));$('#map-status').textContent=status;};
    image.onerror=()=>{if(generation!==version||!showPosition)return;if(!previous){container.classList.add('map-empty-state');container.innerHTML=empty('高德底图暂未加载','请稍后重试；缓存位置与地名信息仍保留。','map');}$('#map-status').textContent=previous?'新底图加载失败 · 保留上次底图，位置可能已变化。':'高德地图加载失败';};
    if(image===previous){$('#map-status').textContent=image.complete&&image.naturalWidth?status:'正在读取高德底图…';return;}
    image.src=source;
    $('#map-status').textContent=previous?'正在更新底图 · 当前为上次底图，位置可能已变化。':'正在读取高德底图…';
  } catch (error) {
    if (generation !== version || !showPosition || !$('#map')) return;
    $('#map').classList.add('map-empty-state');
    $('#overview-location-title').textContent = '定位地图 · 附近地名读取失败';
    $('#map').innerHTML = empty('位置读取失败',error.message,'map');
    $('#map-status').textContent = '位置不可用';
  }
}

function setPlayback(index, {pan=true} = {}) {
  const point = playback[index];
  if (!point || !map) return;
  if (mapMarker) mapMarker.remove();
  mapMarker = L.circleMarker([point.latitude,point.longitude],{radius:9,color:point.trusted?'#20776e':'#8a9391',fillOpacity:.35,weight:3}).addTo(map);
  if (pan) map.panTo([point.latitude,point.longitude],{animate:true});
  $('#playback-label').textContent = `${index+1} / ${playback.length} · ${point.time_label} · ${point.time_source} · ${point.trusted?'接口标记可信':'位置未确认'}`;
}

async function refresh() {
  if (busy || waitSeconds()>0) return;
  const selected = Number($('#vehicle-select')?.value || state?.vehicle || 1);
  busy = true; transientError = ''; render();
  try {
    state = await api('/api/refresh',{vehicle:selected});
    connectionFailures=0;
    refreshMessage=refreshMessages[state.refresh_result] || '已读取云端缓存。';
    toast(refreshMessage);
  } catch (error) {
    transientError = error.message;
    try { state = await api('/api/state',undefined,8000); connectionFailures=0; } catch { connectionFailures=2; }
    refreshMessage='';
  } finally { busy = false; render(); }
}

async function updateRecording(saveInterval = false) {
  if (busy) return;
  const recording=state?.recording||{};
  const repair=typeof recording.active!=='boolean'||!Number.isInteger(recording.interval)||recording.interval<10||recording.interval>60;
  const interval = saveInterval||repair ? Number($('#interval')?.value) : recording.interval;
  if (!Number.isInteger(interval) || interval<10 || interval>60) { toast('采样间隔须为 10–60 秒的整数。'); return; }
  if(saveInterval&&typeof recording.active!=='boolean'){
    toast('采集开关状态未知，请填写有效间隔后点击“开始采集”恢复。');return;
  }
  busy=true;
  try {
    const payload = saveInterval?{operation:'interval'}:{active:!recording.active};
    if(saveInterval||repair)payload.interval=interval;
    state = await api('/api/recording',payload);
    if(saveInterval||repair) samplingDraft=null;
    transientError='';
    toast(saveInterval?`正常采样间隔已保存为 ${state.recording.interval} 秒。`:state.recording.active?'已启用统一采集，请查看后台运行状态。':'自动采集与通知检测已暂停，已有记录保留。');
  } catch(error) { transientError=error.message; }
  finally { busy=false;render(); }
}

  document.addEventListener('click', event => {
  if(overviewDetailOpen&&!event.target.closest('#overview-part-detail,[data-overview-part],[data-overview-reading]'))closeOverviewDetail();
  if(event.target.closest('[data-overview-detail-close]')){closeOverviewDetail(true);return;}
  const readingButton=event.target.closest('[data-overview-reading]');
  if(readingButton&&page==='overview'){showOverviewDetail(readingButton.dataset.overviewReading);return;}
  if(window.booksWritePending()&&event.target.closest('[data-page],[data-section-task],[data-costs],[data-books-return],[data-overview-back]')){event.preventDefault();return;}
  if(event.target.closest('[data-overview-back]')){page='overview';sectionTask='';render();overviewDashboard.restore();return;}
  if(overviewDashboard.handle(event))return;
  const parameterLink=event.target.closest('[data-overview-parameters]');
  if(parameterLink&&page==='overview'){openVehicleParameters({query:parameterLink.dataset.overviewParameters,group:parameterLink.dataset.parameterGroup});return;}
  const statusButton=event.target.closest('[data-overview-status]');
  if(statusButton&&page==='overview'){
    const expanded=overviewStatus===statusButton.dataset.overviewStatus;
    overviewStatus=expanded?'':statusButton.dataset.overviewStatus;
    document.querySelectorAll('[data-overview-status]').forEach(button=>button.setAttribute('aria-expanded',String(button===statusButton&&!expanded)));
    document.querySelectorAll('[data-status-list]').forEach(list=>list.hidden=expanded||list.dataset.statusList!==statusButton.dataset.overviewStatus);return;
  }
  const partButton=event.target.closest('[data-overview-part]');
  if(partButton&&page==='overview'&&state?.model){
    showOverviewDetail(partButton.dataset.overviewPart);
    return;
  }
  const attentionLink=event.target.closest('[data-attention-target]');
  if(attentionLink){openAttention(attentionLink.dataset.attentionTarget);return;}
  if(event.target.closest('[data-collection-diagnosis]')){page='settings';openSectionTask('quality');return;}
  const sectionLink=event.target.closest('[data-section-task]');
  if(sectionLink){event.preventDefault();openSectionTask(sectionLink.dataset.sectionTask);return;}
  const tagsLink=event.target.closest('[data-track-tags]');
  if(tagsLink){event.preventDefault();sectionTask='';trackSource='tags';render();window.scrollTo(0,0);return;}
  const toolLink=event.target.closest('[data-insight-tool]');
  if(toolLink){event.preventDefault();if(page!=='insights'){openSectionTask(toolLink.dataset.insightTool);return;}if(insightsPage.openTool(toolLink.dataset.insightTool))$('#insights-workspace')?.scrollIntoView({block:'start'});return;}
  if(event.type==='click'&&event.target.closest('[data-notification-health]')){loadNotificationHealth(true);return;}
  if (tripManager.handle(event)) return;
  if (chargingReview.handle(event)) return;
  if (chargeManager.handle(event)) return;
  if (tripTagsPage.handle(event)) return;
  if (insightsPage.handle(event)) return;
  if (vehiclePage.handle(event)) return;
  const target = event.target.closest('button');
  if (!target || target.disabled) return;
  if (target.dataset.openResearch) {sectionTask='';page='insights';render();insightsPage.openField(target.dataset.openResearch);window.scrollTo(0,0);return;}
  if (target.dataset.reviewExperiment) {openExperimentReview(target.dataset.reviewExperiment,target.dataset.path,target.dataset.side);return;}
  if (target.dataset.openExperiment) {sectionTask='';page='insights';render();insightsPage.openExperiment({id:target.dataset.openExperiment});window.scrollTo(0,0);return;}
  if (handleReviewAction(target)) return;
  if (handleLocalTripAction(target)) return;
  if (target.dataset.page==='books') {enterBooks(window.BookSession.read(state?.insights_context,'navigation')?.task||'costs');return;}
  if (target.dataset.page) { sectionTask='';page=target.dataset.page==='map'?'overview':target.dataset.page==='fields'?'insights':target.dataset.page; render(); if(target.dataset.page==='fields')insightsPage.openTool('fields');window.scrollTo(0,0);focusPageHeading(); return; }
  if (target.dataset.source) { sectionTask='';trackSource=target.dataset.source; render();window.scrollTo(0,0);focusPageHeading(); return; }
  switch(target.dataset.action) {
    case 'refresh': refresh(); break;
    case 'reconnect': pollState(true); break;
    case 'show-position': if(page==='tracks')showTrackPosition=true;else showPosition=true;render();break;
    case 'hide-position': if(page==='tracks')showTrackPosition=false;else showPosition=false;showCoordinates=false;trackData=null;playback=[];render();break;
    case 'coordinates': showCoordinates=!showCoordinates;render();break;
    case 'recenter': if(page==='overview'){locationZoom=15;render();}else if(map&&mapMarker)map.setView(mapMarker.getLatLng(),15);break;
    case 'location-zoom-in': locationZoom=Math.min(17,locationZoom+1);render();break;
    case 'location-zoom-out': locationZoom=Math.max(3,locationZoom-1);render();break;
    case 'reload-tracks': render();break;
    case 'charge-select': chargeSelected=chargeEvents.find(item=>item.id===target.dataset.eventId)||chargeSelected;if(chargeSelected){chargingSelection=chargeSelected.id;chargingSession=chargingSeries=null;chargingPoint=0;renderChargingWorkspace();ensureChargingAnalytics(chargingSelection);}break;
    case 'charge-next': if(chargeNextCursor){chargeCursorStack.push(chargeCursor);chargeCursor=chargeNextCursor;chargeSelected=null;loadChargeEvents();}break;
    case 'charge-prev': if(chargeCursorStack.length){chargeCursor=chargeCursorStack.pop();chargeSelected=null;loadChargeEvents();}break;
    case 'charge-query':
      if(!chargeDate||(chargeQueryMode==='range'&&(!chargeEndDate||chargeEndDate<chargeDate))){chargeError='请选择有效日期，结束日期不能早于开始日期。';renderChargeHistory();break;}
      chargeQuery={start:chargeDate,end:chargeQueryMode==='range'?chargeEndDate:null};
      chargeCursor=null;chargeCursorStack=[];chargeNextCursor=null;chargeSelected=null;chargeEvents=[];
      loadChargeEvents();break;
    case 'charge-retry': loadChargeEvents();break;

    case 'charging-tab': selectChargingTab(target.dataset.tab);break;
    case 'energy-records': selectChargingTab('records');break;
    case 'energy-latest': if(state?.recent_events?.charge_end)openOverviewRecord({...state.recent_events.charge_end,kind:'charge_end'});break;
    case 'energy-ledger': enterBooks('ledger');break;
    case 'charging-view': chargingView=target.dataset.view;chargingPoint=0;loadChargingAnalytics(chargingSelection);break;
    case 'stats-days': chargingDays=Number(target.dataset.days);clearChargingStatistics();break;
    case 'stats-query': loadChargingAnalytics();break;
    case 'stats-detail': chargeSelected=chargingStats?.records.find(record=>record.id===target.dataset.eventId)||null;selectChargingTab('records');break;
    case 'analytics-retry': loadChargingAnalytics(chargingSelection);break;
    case 'recording': updateRecording();break;
    case 'save-interval': updateRecording(true);break;
  }
});
document.addEventListener('input', event => {
  if (tripManager.handle(event)) return;
  if (chargingReview.handle(event)) return;
  if (chargeManager.handle(event)) return;
  if (tripTagsPage.handle(event)) return;
  if (insightsPage.handle(event)) return;
  if (vehiclePage.handle(event)) return;
  if(event.target.id==='interval') samplingDraft=event.target.value;
  if(event.target.id==='search') {search=event.target.value;renderFields();}
  if(event.target.id==='playback') {
    if (trackSource==='local') {stopLocalPlayback();displayLocalPoint(Number(event.target.value));}
  }
  if(event.target.id==='charging-point') setChargingPoint(Number(event.target.value));
});
document.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')selectChargingChartPoint(event);});
document.addEventListener('pointerdown',selectChargingChartPoint);
document.addEventListener('change', event => {
  if(event.target.dataset.chargingSeries){chargingVisible[event.target.dataset.chargingSeries]=event.target.checked;const activeKey=event.target.dataset.chargingSeries;renderChargingWorkspace();document.querySelector(`[data-charging-series="${activeKey}"]`)?.focus({preventScroll:true});return;}
  if(overviewDashboard.handle(event))return;
  if (tripManager.handle(event)) return;
  if (chargingReview.handle(event)) return;
  if (chargeManager.handle(event)) return;
  if (tripTagsPage.handle(event)) return;
  if (insightsPage.handle(event)) return;
  if (vehiclePage.handle(event)) return;
  if(event.target.id==='group') {groupFilter=event.target.value;renderFields();}
  if(event.target.id==='unknown') {unknownOnly=event.target.checked;renderFields();}
  if(event.target.id==='track-date') {trackDate=event.target.value;render();}
  if(event.target.id==='local-playback-speed') {
    const playing=!!localTrips.timer;localTrips.speed=Number(event.target.value);
    if(playing)startLocalPlayback();
  }
  if(['charge-date','charge-end-date','charge-query-mode'].includes(event.target.id)) {
    if(event.target.id==='charge-date')chargeDate=event.target.value;
    else if(event.target.id==='charge-end-date')chargeEndDate=event.target.value;
    else chargeQueryMode=event.target.value;
    chargeRequest++;chargeBusy=false;chargeError='';chargeQuery=null;chargeCursor=null;chargeCursorStack=[];chargeNextCursor=null;chargeSelected=null;chargeEvents=[];render();
  }
  if(event.target.id==='charging-mode') {chargingMode=event.target.value;clearChargingStatistics();}
  if(event.target.id==='vehicle-select') {chargeRequest++;chargeQuery=null;chargeBusy=false;chargeError='';chargeNextCursor=null;chargeDateInitialized=false;chargeCursor=null;chargeCursorStack=[];chargeSelected=null;chargeEvents=[];chargingSelection='current';chargingSession=null;chargingSeries=null;chargingStats=null;chargingAnalyticsLoadedKey='';chargingAnalyticsLoadingKey='';refresh();}
});

function enterBooks(view='costs',date,eventId){
  if(!eventId&&typeof recallLedgerReturn!=='undefined')recallLedgerReturn=null;
  if(page!=='books')window.BookSession.write(state?.insights_context,'return',{snapshot:navigationSnapshot(),position:scrollY});
  page='books';sectionTask=view;window.BookSession.write(state?.insights_context,'navigation',{task:view});render();
  if(eventId)insightsPage.openLedgerEvent(eventId,date);
  else if(date)insightsPage.openDate(view,date);
  else insightsPage.openTool(view);
  window.scrollTo(0,0);focusPageHeading();
}
window.enterBooks=enterBooks;
window.booksCanReturn=()=>!!window.BookSession.read(state?.insights_context,'return')?.snapshot;
document.addEventListener('click',event=>{if(event.target.closest('[data-books-return]')){const saved=window.BookSession.read(state?.insights_context,'return');if(saved?.snapshot)restoreNavigation(saved.snapshot,saved.position||0);}});
let navigationReady=false,navigationRestoring=false,restoringQuery=null,navigationRestoreSerial=0;
const navigationQueries={
  costs:['#books-totals','[data-costs=load]'],
  calendar:['#calendar-result-month','[data-calendar=load]'],
  ledger:['#ledger-range','#ledger-load'],
  review:['#usage-review','[data-travel="load"]'],report:['#report-observations','[data-report="load"]'],
  life:['#life-rows','[data-life="load"]'],quality:['#quality-totals','[data-quality="load"]']
};
const navigationFields={
  range:'#charge-query-mode',
  month:'#charging-review-month,#ledger-month,#books-month,#life-month,#tag-month,#calendar-month',
  date:'#calendar-selected,#track-date,#report-date,#insight-date,#review-date,#charge-date',
  start:'#quality-start,#research-start,#life-start,#trip-manage-start,#charge-manage-start',
  end:'#quality-end,#research-end,#life-end,#trip-manage-end,#charge-manage-end,#charge-end-date',
  view:'#calendar-view',
  period:'#report-period'
};
function visibleNavigationField(selector){return [...document.querySelectorAll(selector)].find(el=>el.checkVisibility());}
function navigationSnapshot(){
  const snapshot={p:page};
  if(page==='energy'&&!sectionTask)snapshot.energyTab=chargingTab;
  if(sectionTask)snapshot.t=sectionTask;
  else if(['insights','calendar','report'].includes(page))snapshot.t=insightsPage.currentTool();
  if(page==='tracks'&&!sectionTask)snapshot.s=trackSource;
  if(snapshot.t==='life')snapshot.lifeMode=document.querySelector('[data-life-mode][aria-pressed=true]')?.dataset.lifeMode;
  if(snapshot.t==='parameters')snapshot.step=insightsPage.parameterStage();
  for(const [key,selector] of Object.entries(navigationFields)){
    const el=visibleNavigationField(selector);if(el)snapshot[key]=el.value;
  }
  if(page==='tracks'&&!sectionTask&&trackSource==='local'){const selected=localTrips?.restoreSelection||localTrips?.selection;if(selected&&selected!=='day')snapshot.record=selected;}
  if($('.recall-year-panel')?.open){snapshot.year=$('#recall-year').value;if(recallYear?.context===state?.insights_context){snapshot.review='1';snapshot.heat=recallYear.mode;}}
  if(page==='tracks'&&!sectionTask&&trackSource==='local'&&localTrips?.queried)snapshot.q='1';
  const task=snapshot.t,query=navigationQueries[task];
  if(query&&visibleNavigationField(query[0]))snapshot.q='1';
  else if(restoringQuery?.signature===window.NavigationState.encode(snapshot))snapshot.q='1';
  return snapshot;
}
function persistNavigation(){
  if(!navigationReady||navigationRestoring)return;
  const query=window.NavigationState.encode(navigationSnapshot());
  if(restoringQuery){
    const snapshot=navigationSnapshot();delete snapshot.q;
    if(window.NavigationState.encode(snapshot)!==restoringQuery.signature)restoringQuery=null;
    else if(visibleNavigationField(navigationQueries[snapshot.t]?.[0]||'[data-no-navigation-result]')){
      const restore=restoringQuery.restore;restoringQuery=null;
      requestAnimationFrame(restore);
    }
  }
  if(query===location.search.slice(1))return;
  history.pushState({scroll:0},'',location.pathname+(query?'?'+query:''));
}
async function restoreNavigation(snapshot,position=0){
  const restoreSerial=++navigationRestoreSerial,restoreContext=state?.insights_context;
  navigationRestoring=true;restoringQuery=null;
  if(snapshot.p==='fields')snapshot={...snapshot,p:'insights',t:'parameters'};
  if(snapshot.p==='energy'&&snapshot.t==='ledger'||snapshot.p==='car'&&snapshot.t==='life')snapshot={...snapshot,p:'books'};
  page=snapshot.p==='map'?'overview':snapshot.p||'overview';sectionTask='';
  if(page==='energy'){
    chargingTab=snapshot.t==='records'?'records':snapshot.energyTab||'summary';
    chargingSelection=chargingTab==='records'?chargeSelected?.id || '':'current';
    chargingAnalyticsRequest++;chargingAnalyticsBusy=false;chargingAnalyticsLoadingKey='';
    chargingSession=chargingSeries=null;chargingAnalyticsLoadedKey='';
  }
  trackSource=snapshot.s||'local';
  if(page==='tracks'&&snapshot.date)trackDate=snapshot.date;
  if(['car','energy','books','settings','tracks'].includes(page)&&snapshot.t&&
     (snapshot.t==='records'&&page==='energy'||window.InsightsPage.toolsFor(page).some(t=>t.id===snapshot.t)))sectionTask=snapshot.t;
  render();
  if(page==='tracks'&&!sectionTask&&trackSource==='local'&&(snapshot.record||snapshot.q==='1')){const h=syncLocalTrips();h.restoreSelection=snapshot.record||'day';loadLocalTrips(true).then(()=>{if(h===localTrips&&showTrackPosition)loadLocalRoute();});}
  if(snapshot.year&&$('#recall-year')){$('#recall-year').value=snapshot.year;$('.recall-year-panel').open=true;if(snapshot.review==='1'){$('#recall-year-mode').value=snapshot.heat||'distance';recallLoadYear();}}
  if(page==='energy'){
    chargeQueryMode=snapshot.range||'day';
    if(snapshot.end)chargeEndDate=snapshot.end;
    if(snapshot.date){chargeDate=snapshot.date;chargeDateInitialized=true;}
    render();
  }
  if(snapshot.t&&insightSections.includes(page))insightsPage.openTool(snapshot.t);
  if(insightSections.includes(page)){await insightsPage.ready();if(restoreSerial!==navigationRestoreSerial||restoreContext!==state?.insights_context)return;}
  if(snapshot.step&&insightsPage.currentTool()==='parameters')insightsPage.openParameterStage(snapshot.step,false);
  if(page==='books'&&snapshot.t==='life'&&(snapshot.start||snapshot.end)){
    const range=$('[data-detail="life-range"]');if(range)range.open=true;
  }
  for(const [key,selector] of Object.entries(navigationFields)){
    const el=visibleNavigationField(selector);
    if(el&&snapshot[key]&&el.value!==snapshot[key]){el.value=snapshot[key];el.dispatchEvent(new Event(el.tagName==='SELECT'||['charge-date','charge-end-date','track-date','charging-review-month'].includes(el.id)?'change':'input',{bubbles:true}));}
  }
  if(snapshot.lifeMode)document.querySelector(`[data-life-mode="${snapshot.lifeMode}"]`)?.click();
  if(snapshot.q==='1'&&navigationQueries[snapshot.t]){
    const current=navigationSnapshot();delete current.q;
    restoringQuery={signature:window.NavigationState.encode(current),restore:window.RefreshView.guard(()=>window.scrollTo({top:position,behavior:'instant'}))};
    visibleNavigationField(navigationQueries[snapshot.t][1])?.click();
  }
  navigationRestoring=false;navigationReady=true;
  history.replaceState({...history.state,scroll:position},'',location.pathname+(window.NavigationState.encode(navigationSnapshot())?'?'+window.NavigationState.encode(navigationSnapshot()):''));
  requestAnimationFrame(window.RefreshView.guard(()=>window.scrollTo({top:position,behavior:'instant'})));
}
window.addEventListener('popstate',()=>restoreNavigation(window.NavigationState.read(location.search),history.state?.scroll||0));
for(const type of ['click','input','change'])document.addEventListener(type,()=>queueMicrotask(persistNavigation));
new MutationObserver(()=>queueMicrotask(persistNavigation)).observe($('#main'),{childList:true,subtree:true});
window.addEventListener('scroll',()=>{if(navigationReady&&!navigationRestoring)history.replaceState({...history.state,scroll:scrollY},'',location.href);},{passive:true});

async function pollState(force = false) {
  if(busy || stateChangesPending || (!force && document.hidden)) return;
  if(polling){
    if(!force)return;
    if(!pollFollowup)pollFollowup=pollFinished.then(()=>{pollFollowup=null;return pollState(true);});
    return pollFollowup;
  }
  const version=stateChangeVersion;
  const current=()=>version===stateChangeVersion&&!stateChangesPending&&!busy;
  polling=true;
  let finish;
  pollFinished=new Promise(resolve=>{finish=resolve;});
  try {
    const latest=await api('/api/state',undefined,8000);
    if(!current())return;
    const changed=!state || latest.read_time!==state.read_time || latest.error!==state.error ||
      latest.authenticated!==state.authenticated ||
      latest.monitoring?.status!==state.monitoring?.status || latest.monitoring?.online!==state.monitoring?.online ||
      latest.monitoring?.error!==state.monitoring?.error ||
      JSON.stringify(latest.monitoring?.events)!==JSON.stringify(state.monitoring?.events) ||
      latest.recording.interval!==state.recording.interval || latest.recording.active!==state.recording.active ||
      latest.recording.effective_interval!==state.recording.effective_interval || latest.recording.status!==state.recording.status ||
      latest.next_query_at!==state.next_query_at ||
      latest.request_key!==state.request_key || latest.vehicle!==state.vehicle ||
      latest.insights_context!==state.insights_context ||
      latest.trip_records_revision!==state.trip_records_revision ||
      latest.charge_records_revision!==state.charge_records_revision ||
      JSON.stringify(latest.personal_records_revision)!==JSON.stringify(state.personal_records_revision) ||
      JSON.stringify(latest.charging_places_revision)!==JSON.stringify(state.charging_places_revision) ||
      latest.snapshot_revision!==state.snapshot_revision ||
      JSON.stringify(latest.recent_events)!==JSON.stringify(state.recent_events) ||
      JSON.stringify(latest.field_reviews)!==JSON.stringify(state.field_reviews);
    const restarted=state && latest.request_key!==state.request_key;
    state=latest; connectionFailures=0;
    if(!navigationReady){restoreNavigation(window.NavigationState.read(location.search),history.state?.scroll||0);return;}
    if(restarted) { transientError='';refreshMessage='';samplingDraft=null; }
    if(changed) {
      if(page==='tracks' && !sectionTask && trackSource==='local' && refreshLocalTrips()) {updateConnection();updateClock();}
      else if(!chargingReview.deferRefresh(render))render();
    }
    else {
      if(page==='overview')overviewDashboard.refreshDate();
      if(insightSections.includes(page))insightsPage.mount($('#insights-workspace'),page);
      if(page==='tracks'&&!sectionTask&&trackSource==='tags')tripTagsPage.mount($('#trip-tags-workspace'));
      updateHeartbeat();
    }
  } catch(error) {
    if(!current())return;
    connectionFailures=state?connectionFailures+1:2;
    updateConnection();
    if(!state) $('#main').innerHTML=`<section class="card">${empty('本机服务未连接','检查本机服务后点击上方“重新连接”。')}</section>`;
  } finally {polling=false;finish();}
}
pollState(true);
setInterval(pollState,5000);
setInterval(updateClock,1000);

document.querySelector("#logout").addEventListener("click", async event => {
  const button=event.currentTarget;
  if(button.disabled)return;
  const label=button.textContent;
  button.disabled=true;button.textContent='正在退出…';
  try{
    await api('/auth/logout',{},8000);
    location.replace('/');
  }catch(error){
    const detail=error instanceof TypeError?'连接失败，请重试。':error?.message||'请稍后重试。';
    toast('退出结果尚未确认：'+detail);
  }finally{button.disabled=false;button.textContent=label;}
});

document.addEventListener('keydown',event=>{if(event.key==='Escape'&&overviewDetailOpen){closeOverviewDetail(true);event.preventDefault();}});
window.addEventListener('resize',positionOverviewDetail);

const vehicleLogin=window.createVehicleLogin({request:api,connected:async()=>{await pollState(true);toast('车辆账号会话已更新，可在采集状态中查看后续读取结果。');}});
document.addEventListener('click',event=>{const trigger=event.target.closest('[data-vehicle-login]');if(trigger)vehicleLogin.open(trigger);});
