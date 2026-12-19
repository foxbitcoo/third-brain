import { orderedSources, sourceWeight } from './overview.mjs';
import { dateLabel } from './presentation.mjs';
import InstallationPanel from './InstallationPanel.jsx';
import React,{useEffect,useState} from 'react';
import ContextSources from './ContextSources.jsx';
import {attentionLabels as labels,attentionReason,sourceAttentionPresentation} from './source-attention-presentation.mjs';
function GroupLinks({source,dataset,important,showCitation}){
 const [expanded,setExpanded]=useState(false);
 if(source.kind!=='group'||!source.id) return null;
 const links=[];
 if(expanded) for(const item of dataset.cases){
   const references=new Set(item.runs.filter(run=>run.status==='VERIFIED')
     .flatMap(run=>(run.answer?.next_steps||[]).filter(step=>step.kind==='source_task')
       .flatMap(step=>step.evidence_ids)));
   for(const row of item.evidence){
     if(row.source_type!=='im'||row.source_id!==source.id) continue;
     links.push({item,row,action:references.has(row.id),time:Date.parse(row.occurred_at)||-Infinity});
   }
 }
 links.sort((a,b)=>(important && Number(b.action)-Number(a.action))||b.time-a.time);
 return <details onToggle={event=>setExpanded(event.currentTarget.open)}><summary>群聊证据链</summary>
   {expanded && (links.length ? <ol>{links.map(({item,row,action})=>
     <li key={JSON.stringify([item.id,row.id])}>
       <button onClick={event=>showCitation(item,row.id,event)}>{dateLabel(row.occurred_at,true)} · {action?'任务引用':'原文'} · {item.title}</button>
     </li>)}</ol> : <p>暂无能按来源标识直接关联的原文。</p>)}
 </details>;
}

export default function SourceAttention({masked,dataset,showCitation}){
 const [important,setImportant]=useState(false);
 const [inclusion,setInclusion]=useState(null),[inclusionTier,setInclusionTier]=useState('');
 const [worklines,setWorklines]=useState(null),[worklineError,setWorklineError]=useState('');
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[kind,setKind]=useState('all'),[tab,setTab]=useState('normal');
 useEffect(()=>{fetch('/api/attention').then(r=>{if(!r.ok)throw Error();return r.json();}).then(setData).catch(()=>setError('来源配置暂时无法读取'));},[]);
 useEffect(()=>{fetch('/api/worklines').then(r=>{if(!r.ok)throw Error();return r.json();}).then(setWorklines).catch(()=>setWorklineError('工作议题暂时无法读取'));},[]);
 async function refreshWorklines(){try{const r=await fetch('/api/worklines');if(!r.ok)throw Error();setWorklines(await r.json());setWorklineError('');}catch{setWorklines(null);setWorklineError('工作议题暂时无法读取');}}
 async function act(s,action,tier){setBusy(true);setError('');try{const r=await fetch('/api/attention',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id,action,tier})});if(!r.ok)throw Error();setData({...await r.json(),configured:true});setInclusion(null);setInclusionTier('');await refreshWorklines();}catch{setError('保存失败，未确认变更；请重试。');}finally{setBusy(false);}}
 const sources=data?.sources||[],category=s=>sourceAttentionPresentation(s).category;
 const filtered=sources.filter(s=>(tab==='all'||category(s)===tab)&&(kind==='all'||s.kind===kind));
 const visible=orderedSources(filtered,important,category);
 return <div className="attention-page"><div className="page-heading"><div><h1>信息源管理</h1><p>群聊、私聊、会邀与文档</p></div></div><InstallationPanel/><ContextSources masked={masked}/>
 <div className="attention-notice"><strong>来源发现与关注设置</strong><p>近7天发现群聊与私聊，先核查业务关联，再决定是否纳入关注及调整档位。关键词命中仅用于召回，待核实后决定；候选来源尚未关注。手动档位保持不变，禁止名单始终排除。</p><p>{data?.keywordDiscovery?`群检索窗口：${new Date(data.keywordDiscovery.startAt).toLocaleDateString('zh-CN')}—${new Date(data.keywordDiscovery.endAt).toLocaleString('zh-CN')} · ${data.keywordDiscovery.jobs?.length?`还有 ${data.keywordDiscovery.jobs.length} 项检索待完成`:data.keywordDiscovery.status==='VERIFIED'&&data.keywordDiscovery.metadataComplete===true?'本窗口检索完成':'部分完成，覆盖范围以回执为准'}`:'群关键词检索尚无运行记录。'}</p><p>{data?.refresh?`最近审核：${new Date(data.refresh.at).toLocaleString('zh-CN')} · 已判断 ${data.refresh.evaluated} 个来源`:'来源审核尚无运行记录。'}</p><details><summary>关注设置详情</summary><p>审核调度：每轮24个语义名额，待核实与复查各预留12个，空位互补；不限制群关键词召回数量。</p></details></div>
 {error&&<p role="alert">{error}</p>}{!data?<p>正在读取来源…</p>:!data.configured?<p>尚未配置监测来源，自动采集未启用。</p>:<>
 {worklineError&&<p role="alert">{worklineError}</p>}
 {worklines?.configured&&<section aria-label="工作议题"><div className="page-heading"><div><h2>工作议题</h2><p>新增议题待确认，已有工作的细分事项保留原主线。</p></div></div>{(worklines.status==='FAILED'||worklines.status==='PARTIAL')&&<p>部分资料尚未完成判断，以下议题仅基于已核实的记录。</p>}{worklines.coverageLimited&&<p>本次仅检查了部分资料，其他工作议题仍可能尚未覆盖。</p>}<div className="attention-list">{worklines.candidates.map((w,i)=><article className="attention-card" key={w.id}><header><h3>{masked?`候选议题 ${i+1}`:w.title}</h3><span>待确认</span></header><p>{masked?'关闭匿名展示可查看议题内容':w.objective}</p><p><strong>归纳依据：</strong>{masked?'已隐藏':w.reason}</p><p className="muted">{w.sourceCount} 个信息源 · {w.evidenceCount} 条记录</p></article>)}{!worklines.candidates.length&&<p>{worklines.status==='NOT_RUN'?'工作议题尚未完成检查。':worklines.status==='FAILED'?'本次议题判断未完成。':worklines.coverageLimited||worklines.status==='PARTIAL'?'已检查资料中暂无可新增的工作议题。':'本次未发现可新增的工作议题。'}</p>}</div>{worklines.associations.length>0&&<details><summary>已有工作关联（{worklines.associations.length}）</summary>{worklines.associations.map((w,i)=><p key={i}>{masked?'关联内容已隐藏':`${w.title}${w.subtask?' · '+w.subtask:''}：${w.reason}`}</p>)}</details>}</section>}
 <div className="attention-filters"><label>来源类型 <select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">全部</option><option value="group">群聊</option><option value="direct">私聊</option></select></label>
 <label>排序 <select value={important?'priority':'time'} onChange={event=>setImportant(event.target.value==='priority')}>
 <option value="time">最近优先</option><option value="priority">重要优先</option></select></label>
 </div>
 {important&&<p>有依据的重点档优先，其次为已关联原文的来源，同级按最近活跃时间。群内先列任务引用。</p>}
 <div className="attention-tabs" role="tablist" aria-label="关注档位">{Object.entries({all:"全部档位",...labels}).map(([key,label])=><button role="tab" aria-selected={tab===key} key={key} onClick={()=>setTab(key)}>{label}<span>{sources.filter(s=>(key==="all"||category(s)===key)&&(kind==='all'||s.kind===kind)).length}</span></button>)}</div>
 <div className="attention-list">{visible.map((s,i)=>{const view=sourceAttentionPresentation(s);return <article className="attention-card" key={s.id}><header><div><span className="attention-kind">{s.kind==='direct'?'私聊':'群聊'}</span><h2>{masked?`${s.kind==='direct'?'私聊':'群聊'} ${i+1}`:s.name}</h2></div><span>{view.badge}</span></header><p><strong>{view.reasonLabel}：</strong>{masked?'关闭匿名展示可查看来源理由':view.reason}</p>{view.candidate&&<p className="muted">{view.review}</p>}<p className="muted">关联主线：{masked?'已隐藏':s.matchedWorklines.map(w=>(s.candidateWorklines||[]).includes(w)?`${w}（候选议题）`:w).join('、')||'尚未建立可核验关联'}　·　最近活跃：{s.lastActiveAt?new Date(s.lastActiveAt).toLocaleString('zh-CN'):'未知'}</p>{s.keywordEvidence?.length>0&&<p className="muted">关键词召回：{masked?'已隐藏':[...new Set(s.keywordEvidence.map(e=>e.keyword))].join('、')} · 召回待核实，命中不代表已关注</p>}<p className="muted">依据：{masked?'已隐藏':s.evidenceRefs?.length?`关联 ${s.evidenceRefs.length} 条原始记录`:s.keywordEvidence?.length?`${s.keywordEvidence.length} 条关键词命中记录`:'暂无可核验的自动分档依据'}</p><div className="attention-actions">{s.status==='excluded'?<button disabled={busy} onClick={()=>act(s,'restore')}>恢复普通监控</button>:<>{view.candidate?<>{inclusion===s.id?<><label>选择关注档位 <select disabled={busy} value={inclusionTier} onChange={e=>setInclusionTier(e.target.value)}><option value="" disabled>请选择档位</option>{Object.entries(labels).slice(0,3).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><button disabled={busy||!inclusionTier} onClick={()=>{if(inclusionTier)act(s,'set_tier',inclusionTier);}}>确认纳入关注</button><button disabled={busy} onClick={()=>{setInclusion(null);setInclusionTier('');}}>取消</button></>:<button disabled={busy} onClick={()=>{setInclusion(s.id);setInclusionTier('');}}>手动纳入关注</button>}</>:<label>调整档位 <select disabled={busy} value={s.tier} onChange={e=>act(s,'set_tier',e.target.value)}>{Object.entries(labels).slice(0,3).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>}{s.manualOverride&&<button disabled={busy} onClick={()=>act(s,'auto')}>恢复自动分档</button>}<button className="attention-block" disabled={busy} onClick={()=>act(s,'exclude')}>禁止关注</button></>}</div>{important&&<p>排序依据 · {['仅按时间','有原文关联','手动或有依据的重点档'][sourceWeight(s,view.category)]}</p>}
 {!masked&&!view.candidate&&s.status==='active'&&<GroupLinks source={s} {...{dataset,important,showCitation}}/>}
 <details><summary>关注设置详情</summary><p>当前设置：{view.setting}</p>{view.diagnosticReason&&<p>原始关联说明：{masked?'已隐藏':view.diagnosticReason}</p>}{view.review&&<p>审核进度：{view.review}</p>}</details><details><summary>变更记录（{s.history?.length||0}）</summary>{s.history?.length?s.history.map((h,n)=><p key={n}>{new Date(h.at).toLocaleString('zh-CN')} · {h.origin==='manual'?'手动':h.origin==='codex_review'?'联合核查':'自动'} · {masked?'理由已隐藏':attentionReason(h.reason,'本次设置已记录')}</p>):<p>暂无档位变更记录。</p>}</details></article>;})}{!visible.length&&<div className="attention-empty">该档位暂无信息源。</div>}</div></>}
 </div>;
}
