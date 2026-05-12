import { useState, useEffect, useRef, useCallback } from "react";

const STORAGE_KEY = "ft_v2";
const START_WEIGHT = 85.7;
const PROTEIN_TARGET = 195;
const CALS_TARGET = 2200;
const STEPS_TARGET = 12000;

const DAY_PLAN = {
  1:{label:"Push",color:"#4f46e5",bg:"#4f46e512",muscles:"Chest · Shoulders · Triceps",icon:"⬆"},
  2:{label:"Pull",color:"#7c3aed",bg:"#7c3aed12",muscles:"Back · Biceps · Rear Delts",icon:"⬇"},
  3:{label:"LISS",color:"#059669",bg:"#05966912",muscles:"45–55 min · 65–70% HRmax",icon:"🚶"},
  4:{label:"Legs",color:"#dc2626",bg:"#dc262612",muscles:"Quads · Hamstrings · Glutes",icon:"🦵"},
  5:{label:"KB & EMOM",color:"#d97706",bg:"#d9770612",muscles:"Kettlebells · Circuits · Burpees",icon:"🔥"},
  6:{label:"Upper",color:"#0891b2",bg:"#0891b212",muscles:"Hypertrophy · Full upper",icon:"💪"},
  0:{label:"Rest",color:"#6b7280",bg:"#6b728012",muscles:"Recovery · 10k steps walk",icon:"😴"},
};

const WORKOUTS = {
  1:[["Barbell bench press","4","4–6","2 min"],["Incline DB press","3","8–10","90s"],["Seated OHP","3","6–8","90s"],["Cable lateral raise","3","12–15","60s"],["Tricep rope pushdown","3","10–12","60s"],["Overhead tricep ext.","2","12–15","60s"]],
  2:[["Deadlift","4","4–5","3 min"],["Weighted pull-ups","4","5–8","2 min"],["Seated cable row","3","8–10","90s"],["Face pulls","3","12–15","60s"],["Barbell curl","3","8–10","60s"],["Hammer curl","2","10–12","60s"]],
  3:[["Incline treadmill","–","45–55 min","65–70% HR"],["OR stationary bike","–","45–55 min","65–70% HR"]],
  4:[["Barbell squat","4","4–6","3 min"],["Romanian deadlift","3","8–10","90s"],["Leg press","3","10–12","90s"],["Walking lunges","3","12/leg","60s"],["Leg curl","3","10–12","60s"],["Standing calf raise","4","15–20","45s"]],
  5:[["KB Swings (EMOM A)","–","15–20 reps","24kg"],["Goblet Squat / Burpees","–","10 / 8 reps","20kg / BW"],["KB Circuit","3–4","5 movements","16–24kg"],["Burpee finisher","–","ladder","BW"]],
  6:[["Incline barbell press","4","8–10","90s"],["T-bar row","4","8–10","90s"],["DB shoulder press","3","10–12","60s"],["Lat pulldown wide","3","10–12","60s"],["Pec deck fly","3","12–15","60s"],["EZ bar curl","3","10–12","60s"]],
  0:[],
};

const CHECKS = ["Hit protein target","Completed workout","Hit 12,000 steps","7–8 hrs sleep","Tracked calories","No unplanned binge"];
const WEEK_MAP = [1,2,3,4,5,6,0];

const dateKey = d => d.toISOString().split("T")[0];
const today = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const getWIdx = d => {
  const base = new Date("2026-05-11"); base.setHours(0,0,0,0);
  const diff = Math.floor((d - base) / 86400000);
  return WEEK_MAP[((diff % 7) + 7) % 7];
};
const fmt = d => d.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
const loadData = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}"); } catch { return {}; } };
const saveData = data => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {} };
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));

function Ring({ pct=0, color="#4f46e5", size=64 }) {
  const r = (size-10)/2, circ = 2*Math.PI*r;
  return (
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)",position:"absolute",inset:0}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={7}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={7}
          strokeDasharray={circ} strokeDashoffset={circ*(1-clamp(pct/100,0,1))}
          strokeLinecap="round" style={{transition:"stroke-dashoffset 0.6s ease"}}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <span style={{fontSize:11,fontWeight:700,color,fontFamily:"monospace"}}>{Math.round(clamp(pct,0,100))}%</span>
      </div>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState("today");
  const [allData, setAllData] = useState(loadData);
  const [logDate, setLogDate] = useState(today());
  const [form, setForm] = useState({});
  const [saved, setSaved] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const fileRef = useRef();
  const todayKey = dateKey(today());

  useEffect(() => { saveData(allData); }, [allData]);

  useEffect(() => {
    const d = allData[dateKey(logDate)] || {};
    setForm({
      weight:d.weight||"", bf:d.bf||"", avgW:d.avgW||"",
      steps:d.steps||"", workout:d.workout||"", cardio:d.cardio||"",
      cals:d.cals||"", protein:d.protein||"", water:d.water||"",
      sleep:d.sleep||"", energy:d.energy||"", soreness:d.soreness||"",
      notes:d.notes||"", checks:d.checks||{}
    });
  }, [logDate, allData]);

  const sf = (k,v) => setForm(p=>({...p,[k]:v}));
  const tc = i => setForm(p=>({...p,checks:{...p.checks,[i]:!p.checks[i]}}));

  const saveLog = () => {
    setAllData(p=>({...p,[dateKey(logDate)]:{...form}}));
    setSaved(true); setTimeout(()=>setSaved(false),2000);
  };

  const handleImport = useCallback(e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const lines = ev.target.result.split("\n").filter(Boolean);
      if(!lines.length){ setImportMsg("Empty file"); return; }
      const header = lines[0].split(",").map(h=>h.trim().replace(/"/g,"").toLowerCase());
      const updates = {}; let imported = 0;
      lines.slice(1).forEach(line => {
        const cols = line.split(",").map(c=>c.trim().replace(/"/g,""));
        const row = {}; header.forEach((h,i)=>row[h]=cols[i]||"");
        const dateRaw = row["date"]||row["startdate"]||row["creationdate"]||"";
        const m = dateRaw.match(/(\d{4}-\d{2}-\d{2})/); if(!m) return;
        const dk = m[1];
        if(!updates[dk]) updates[dk]={...(allData[dk]||{})};
        const type = (row["type"]||row["identifier"]||"").toLowerCase();
        const val = row["value"]||row["quantity"]||"";
        if(type.includes("stepcount")) { updates[dk].steps=Math.round(+val)||updates[dk].steps; imported++; }
        if(type.includes("bodymass")) { updates[dk].weight=(+val).toFixed(1); imported++; }
        if(type.includes("sleepanalysis")) { updates[dk].sleep=(+val).toFixed(1); imported++; }
      });
      if(!imported){ setImportMsg("No matching data found"); return; }
      setAllData(p=>({...p,...updates}));
      setImportMsg(`✓ Imported ${Object.keys(updates).length} days of data`);
      setTimeout(()=>setImportMsg(""),4000);
    };
    reader.readAsText(file);
    e.target.value="";
  }, [allData]);

  const td = allData[todayKey]||{};
  const wIdx = getWIdx(today());
  const plan = DAY_PLAN[wIdx];
  const exercises = WORKOUTS[wIdx];
  const stepsPct = Math.round((+(td.steps||0))/STEPS_TARGET*100);
  const protPct = Math.round((+(td.protein||0))/PROTEIN_TARGET*100);
  const calsPct = Math.round((+(td.cals||0))/CALS_TARGET*100);
  const checkCount = Object.values(td.checks||{}).filter(Boolean).length;
  const keys = Object.keys(allData).sort();
  const weights = keys.map(k=>allData[k].weight?+allData[k].weight:null);
  const stepsAll = keys.map(k=>allData[k].steps?+allData[k].steps:null);
  const startW = weights.find(Boolean)||START_WEIGHT;
  const latestW = [...weights].reverse().find(Boolean)||startW;
  const lost = Math.max(0,+(startW-latestW).toFixed(1));
  const avgSteps = stepsAll.filter(Boolean).length ? Math.round(stepsAll.filter(Boolean).reduce((a,b)=>a+b)/stepsAll.filter(Boolean).length) : 0;

  const c = {
    bg:"#0a0a0f", card:"#111120", border:"#1a1a2e", text:"#f0f0f5",
    muted:"#6b7280", faint:"#4b5563", accent:"#4f46e5"
  };

  const input = {background:c.card,border:`1px solid ${c.border}`,color:c.text,borderRadius:10,padding:"11px 12px",fontFamily:"inherit",fontSize:14,width:"100%",outline:"none",WebkitAppearance:"none"};
  const card = {background:c.card,border:`1px solid ${c.border}`,borderRadius:16,padding:"14px",marginBottom:12};
  const btn = {background:c.accent,color:"white",border:"none",borderRadius:12,padding:"13px",fontFamily:"inherit",fontSize:14,fontWeight:600,cursor:"pointer",width:"100%"};
  const ghost = {background:"transparent",color:c.muted,border:`1px solid ${c.border}`,borderRadius:10,padding:"10px 14px",fontFamily:"inherit",fontSize:13,cursor:"pointer"};

  const NAV = [
    {id:"today",icon:"◉",label:"Today"},
    {id:"log",icon:"✏",label:"Log"},
    {id:"history",icon:"☰",label:"History"},
    {id:"progress",icon:"↗",label:"Progress"},
    {id:"plan",icon:"⊞",label:"Plan"},
  ];

  const renderToday = () => (
    <div>
      <div style={{...card,background:plan.bg,border:`1px solid ${plan.color}20`,display:"flex",alignItems:"center",gap:14}}>
        <div style={{width:52,height:52,borderRadius:14,background:`${plan.color}20`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,flexShrink:0}}>{plan.icon}</div>
        <div style={{flex:1}}>
          <div style={{fontSize:11,color:c.muted,marginBottom:2}}>{fmt(today())}</div>
          <div style={{fontSize:19,fontWeight:700,color:plan.color}}>{plan.label}</div>
          <div style={{fontSize:12,color:"#9ca3af"}}>{plan.muscles}</div>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <div style={{fontSize:22,fontWeight:700,color:checkCount>=5?"#10b981":checkCount>=3?"#f59e0b":c.muted}}>{checkCount}/6</div>
          <div style={{fontSize:10,color:c.faint}}>checks</div>
        </div>
      </div>

      <div style={{...card,display:"flex",justifyContent:"space-around",padding:"16px 8px"}}>
        {[
          {pct:stepsPct,color:"#f59e0b",label:"Steps",val:td.steps?Number(td.steps).toLocaleString():"—",sub:"/ 12k"},
          {pct:protPct,color:"#3b82f6",label:"Protein",val:td.protein?(td.protein+"g"):"—",sub:"/ 195g"},
          {pct:calsPct,color:"#10b981",label:"Cals",val:td.cals?Number(td.cals).toLocaleString():"—",sub:"/ 2200"},
        ].map(({pct,color,label,val,sub})=>(
          <div key={label} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
            <Ring pct={pct} color={color} size={66}/>
            <div style={{textAlign:"center"}}>
              <div style={{fontSize:14,fontWeight:600}}>{val}</div>
              <div style={{fontSize:10,color:c.faint}}>{label} {sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        <div style={card}>
          <div style={{fontSize:10,color:c.faint,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.5px"}}>Weight</div>
          <div style={{fontSize:22,fontWeight:600,color:"#8b5cf6"}}>{td.weight?td.weight+"kg":"—"}</div>
          <div style={{fontSize:11,color:lost>0?"#10b981":c.faint}}>{lost>0?`−${lost}kg lost`:"log today"}</div>
        </div>
        <div style={card}>
          <div style={{fontSize:10,color:c.faint,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.5px"}}>Energy</div>
          <div style={{fontSize:22,fontWeight:600,color:+(td.energy||0)>=7?"#10b981":+(td.energy||0)>=5?"#f59e0b":c.muted}}>{td.energy?td.energy+"/10":"—"}</div>
          <div style={{fontSize:11,color:c.faint}}>sleep: {td.sleep?td.sleep+"h":"—"}</div>
        </div>
      </div>

      {exercises.length > 0 && (
        <div style={card}>
          <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10,display:"flex",justifyContent:"space-between"}}>
            <span>Today's exercises</span><span style={{color:c.faint,fontSize:10}}>{exercises.length} movements</span>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 28px 52px 40px",gap:6,marginBottom:6}}>
            {["Exercise","Sets","Reps","Rest"].map(h=><div key={h} style={{fontSize:10,color:"#2a2a4a",fontWeight:600}}>{h}</div>)}
          </div>
          {exercises.map(([name,sets,reps,rest],i)=>(
            <div key={i} style={{display:"grid",gridTemplateColumns:"1fr 28px 52px 40px",gap:6,padding:"7px 0",borderBottom:`1px solid ${c.border}`,fontSize:12,alignItems:"center"}}>
              <span style={{color:c.text,fontWeight:500}}>{name}</span>
              <span style={{color:c.accent,fontFamily:"monospace",textAlign:"center",fontWeight:600}}>{sets}</span>
              <span style={{color:"#9ca3af",fontFamily:"monospace"}}>{reps}</span>
              <span style={{color:c.muted,fontFamily:"monospace",fontSize:11}}>{rest}</span>
            </div>
          ))}
        </div>
      )}

      <button style={btn} onClick={()=>setTab("log")}>Log today →</button>
    </div>
  );

  const renderLog = () => (
    <div>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
        <button style={{...ghost,padding:"10px 16px",fontSize:18}} onClick={()=>setLogDate(new Date(logDate.getTime()-86400000))}>‹</button>
        <div style={{flex:1,textAlign:"center"}}>
          <div style={{fontSize:15,fontWeight:600}}>{dateKey(logDate)===todayKey?"Today":fmt(logDate)}</div>
          <div style={{fontSize:11,color:c.faint}}>{dateKey(logDate)}</div>
        </div>
        <button style={{...ghost,padding:"10px 16px",fontSize:18}} onClick={()=>setLogDate(new Date(logDate.getTime()+86400000))}>›</button>
      </div>

      <div style={{...card,border:"1px dashed #1e3a2a",background:"#05966908"}}>
        <div style={{fontSize:12,color:"#059669",fontWeight:500,marginBottom:8}}>Apple Health / MyFitnessPal import</div>
        <div style={{fontSize:12,color:c.muted,marginBottom:10,lineHeight:1.6}}>Health app → profile photo → Export All Health Data → share the CSV here.</div>
        <input ref={fileRef} type="file" accept=".csv" style={{display:"none"}} onChange={handleImport}/>
        <button style={{...ghost,width:"100%",color:"#059669",borderColor:"#059669"}} onClick={()=>fileRef.current.click()}>Import CSV</button>
        {importMsg && <div style={{fontSize:12,color:"#10b981",marginTop:8,textAlign:"center"}}>{importMsg}</div>}
      </div>

      {[
        {title:"Body metrics",fields:[{k:"weight",l:"Weight (kg)",ph:"85.4"},{k:"bf",l:"Body fat %",ph:"24.2"},{k:"avgW",l:"7-day avg (kg)",ph:"85.1"}]},
      ].map(({title,fields})=>(
        <div key={title} style={card}>
          <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>{title}</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
            {fields.map(({k,l,ph})=>(
              <div key={k}><label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>{l}</label>
                <input style={input} type="number" step="0.1" value={form[k]||""} placeholder={ph} onChange={e=>sf(k,e.target.value)}/></div>
            ))}
          </div>
        </div>
      ))}

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Activity</div>
        <div style={{marginBottom:10}}>
          <label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>Steps</label>
          <input style={input} type="number" value={form.steps||""} placeholder="11800" onChange={e=>sf("steps",e.target.value)}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div><label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>Workout</label>
            <select style={{...input}} value={form.workout||""} onChange={e=>sf("workout",e.target.value)}>
              {["","push","pull","legs","upper","kb/emom","liss","rest"].map(o=><option key={o} value={o}>{o||"—"}</option>)}
            </select>
          </div>
          <div><label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>Cardio</label>
            <select style={{...input}} value={form.cardio||""} onChange={e=>sf("cardio",e.target.value)}>
              {["","LISS","HIIT","Walk","None"].map(o=><option key={o} value={o}>{o||"—"}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Nutrition</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
          {[{k:"cals",l:"Calories",ph:"2180"},{k:"protein",l:"Protein (g)",ph:"192"},{k:"water",l:"Water (L)",ph:"2.5"}].map(({k,l,ph})=>(
            <div key={k}><label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>{l}</label>
              <input style={input} type="number" step="0.1" value={form[k]||""} placeholder={ph} onChange={e=>sf(k,e.target.value)}/></div>
          ))}
        </div>
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Recovery</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
          {[{k:"sleep",l:"Sleep (hrs)",ph:"7.5"},{k:"energy",l:"Energy /10",ph:"7"},{k:"soreness",l:"Soreness /10",ph:"4"}].map(({k,l,ph})=>(
            <div key={k}><label style={{fontSize:10,color:c.faint,display:"block",marginBottom:5}}>{l}</label>
              <input style={input} type="number" step="0.5" value={form[k]||""} placeholder={ph} onChange={e=>sf(k,e.target.value)}/></div>
          ))}
        </div>
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Daily checklist</div>
        {CHECKS.map((ch,i)=>{
          const on=!!(form.checks&&form.checks[i]);
          return (
            <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderBottom:`1px solid ${c.bg}`,cursor:"pointer"}} onClick={()=>tc(i)}>
              <div style={{width:20,height:20,borderRadius:6,border:`1.5px solid ${on?c.accent:c.border}`,background:on?c.accent:"transparent",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"white",transition:"all 0.15s"}}>{on?"✓":""}</div>
              <span style={{fontSize:13,color:on?c.text:c.muted}}>{ch}</span>
            </div>
          );
        })}
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:8}}>Notes</div>
        <textarea style={{...input,minHeight:80,resize:"vertical"}} value={form.notes||""} placeholder="PBs, how you felt, anything worth noting..." onChange={e=>sf("notes",e.target.value)}/>
      </div>

      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:24}}>
        <button style={btn} onClick={saveLog}>Save day</button>
        {saved && <span style={{fontSize:13,color:"#10b981",fontFamily:"monospace",whiteSpace:"nowrap"}}>Saved ✓</span>}
      </div>
    </div>
  );

  const renderHistory = () => (
    <div>
      {keys.length===0
        ? <div style={{textAlign:"center",padding:"60px 20px",color:c.faint,fontSize:14}}>No entries yet — start logging in the Log tab</div>
        : <div style={card}>
            <div style={{display:"grid",gridTemplateColumns:"64px 58px 70px 64px 1fr",gap:6,paddingBottom:8,borderBottom:`1px solid ${c.border}`,marginBottom:4}}>
              {["Date","Session","Steps","Weight","✓"].map(h=><div key={h} style={{fontSize:10,color:"#2a2a4a",fontWeight:700}}>{h}</div>)}
            </div>
            {[...keys].reverse().map(k=>{
              const d=allData[k]; const date=new Date(k);
              const p=DAY_PLAN[getWIdx(date)];
              return (
                <div key={k} style={{display:"grid",gridTemplateColumns:"64px 58px 70px 64px 1fr",gap:6,padding:"9px 0",borderBottom:`1px solid #0f0f1a`,alignItems:"center",fontSize:12}}>
                  <span style={{color:"#9ca3af"}}>{date.toLocaleDateString("en-GB",{day:"numeric",month:"short"})}</span>
                  <span style={{padding:"2px 5px",borderRadius:20,background:`${p.color}18`,color:p.color,fontSize:10,fontWeight:600,textAlign:"center"}}>{p.label}</span>
                  <span style={{color:(+d.steps||0)>=12000?"#10b981":c.muted,fontFamily:"monospace"}}>{d.steps?Number(d.steps).toLocaleString():"—"}</span>
                  <span style={{color:"#9ca3af",fontFamily:"monospace"}}>{d.weight?d.weight+"kg":"—"}</span>
                  <span style={{display:"flex",gap:2}}>
                    {Array.from({length:6},(_,i)=><div key={i} style={{width:7,height:7,borderRadius:"50%",background:d.checks&&d.checks[i]?"#4f46e5":c.border}}/>)}
                  </span>
                </div>
              );
            })}
          </div>
      }
    </div>
  );

  const renderProgress = () => {
    const recentKeys = keys.slice(-30);
    const wPts = recentKeys.map((k,i)=>({x:i,y:allData[k].weight?+allData[k].weight:null})).filter(p=>p.y);
    const minW=wPts.length?Math.min(...wPts.map(p=>p.y))-1:84;
    const maxW=wPts.length?Math.max(...wPts.map(p=>p.y))+1:87;
    const W=300,H=80;
    const tx=i=>(i/Math.max(recentKeys.length-1,1))*W;
    const ty=v=>H-((v-minW)/(maxW-minW||1))*H;
    const wPath=wPts.map((p,i)=>`${i===0?"M":"L"}${tx(p.x)},${ty(p.y)}`).join(" ");
    const checkTotals=Array(6).fill(0);
    keys.forEach(k=>{const ch=allData[k].checks||{};for(let i=0;i<6;i++)if(ch[i])checkTotals[i]++;});

    return (
      <div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
          {[{l:"Start",v:startW+"kg",col:"#6b7280"},{l:"Now",v:latestW.toFixed(1)+"kg",col:c.accent},{l:"Lost",v:lost+"kg",col:"#10b981"},
            {l:"Days",v:keys.length,col:"#f59e0b"},{l:"Avg steps",v:avgSteps.toLocaleString(),col:"#3b82f6"},{l:"Progress",v:keys.length+"/84",col:"#8b5cf6"}
          ].map(({l,v,col})=>(
            <div key={l} style={{background:c.card,border:`1px solid ${c.border}`,borderRadius:14,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontSize:9,color:c.faint,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.4px"}}>{l}</div>
              <div style={{fontSize:17,fontWeight:700,color:col}}>{v}</div>
            </div>
          ))}
        </div>

        <div style={card}>
          <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:12}}>Weight trend</div>
          {wPts.length>1
            ? <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:90,overflow:"visible"}}>
                <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4f46e5" stopOpacity="0.15"/><stop offset="100%" stopColor="#4f46e5" stopOpacity="0"/></linearGradient></defs>
                <path d={wPath+` L${tx(wPts[wPts.length-1].x)},${H} L${tx(wPts[0].x)},${H} Z`} fill="url(#g1)"/>
                <path d={wPath} fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                {wPts.map((p,i)=><circle key={i} cx={tx(p.x)} cy={ty(p.y)} r="3" fill="#4f46e5"/>)}
              </svg>
            : <div style={{textAlign:"center",padding:"20px 0",color:c.faint,fontSize:12}}>Log a few days of weight to see the trend</div>
          }
        </div>

        <div style={card}>
          <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Steps — last 14 days</div>
          <div style={{display:"flex",gap:3,alignItems:"flex-end",height:70}}>
            {recentKeys.slice(-14).map(k=>{
              const s=+(allData[k].steps||0),h=Math.max(2,Math.round(s/STEPS_TARGET*66));
              return <div key={k} style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"flex-end",height:70}}>
                <div style={{width:"100%",height:h,background:s>=STEPS_TARGET?"#10b981":"#2d2d4a",borderRadius:"2px 2px 0 0"}}/>
              </div>;
            })}
          </div>
          <div style={{fontSize:10,color:c.faint,marginTop:5,textAlign:"right"}}>Green = hit 12,000</div>
        </div>

        <div style={card}>
          <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Habit compliance</div>
          {CHECKS.map((ch,i)=>{
            const pct=keys.length?Math.round(checkTotals[i]/keys.length*100):0;
            const col=pct>=80?"#10b981":pct>=60?"#f59e0b":"#ef4444";
            return (
              <div key={i} style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:3}}>
                  <span style={{color:"#9ca3af"}}>{ch}</span>
                  <span style={{color:col,fontFamily:"monospace",fontWeight:600}}>{pct}%</span>
                </div>
                <div style={{background:c.border,borderRadius:4,height:5}}>
                  <div style={{height:5,borderRadius:4,background:col,width:pct+"%",transition:"width 0.5s ease"}}/>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPlan = () => (
    <div>
      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:12}}>Weekly split</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:5}}>
          {["M","T","W","T","F","S","S"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:9,color:c.faint,paddingBottom:4}}>{d}</div>)}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:5}}>
          {WEEK_MAP.map((idx,i)=>{
            const p=DAY_PLAN[idx];
            return <div key={i} style={{background:p.bg,border:`1px solid ${p.color}20`,borderRadius:10,padding:"8px 3px",textAlign:"center"}}>
              <div style={{fontSize:14,marginBottom:2}}>{p.icon}</div>
              <div style={{fontSize:8,fontWeight:700,color:p.color,lineHeight:1.3}}>{p.label}</div>
            </div>;
          })}
        </div>
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:12}}>12-week phases</div>
        {[
          {wks:"1–4",label:"Foundation",col:"#3b82f6",desc:"Habits, nutrition dial-in. ~500 kcal deficit."},
          {wks:"5–8",label:"Peak deficit",col:"#10b981",desc:"Max intensity. Diet break wk 6. ~600 kcal deficit."},
          {wks:"9–12",label:"Refine",col:"#f59e0b",desc:"Ease to ~400 deficit. Lower volume, high intensity."},
        ].map(({wks,label,col,desc})=>(
          <div key={wks} style={{borderLeft:`3px solid ${col}`,paddingLeft:12,marginBottom:14}}>
            <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:3}}>
              <span style={{fontSize:10,color:c.faint,fontFamily:"monospace"}}>WK {wks}</span>
              <span style={{fontSize:15,fontWeight:600,color:col}}>{label}</span>
            </div>
            <div style={{fontSize:12,color:"#9ca3af",lineHeight:1.5}}>{desc}</div>
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={{fontSize:12,color:c.muted,fontWeight:500,marginBottom:10}}>Daily targets</div>
        {[
          {l:"Calories",v:"2,200 kcal",col:"#10b981"},
          {l:"Protein",v:"190–200g",col:"#3b82f6"},
          {l:"Steps",v:"12,000 / day",col:"#f59e0b"},
          {l:"Carbs — training day",v:"~230g",col:"#8b5cf6"},
          {l:"Carbs — rest day",v:"~160g",col:c.muted},
          {l:"Sleep",v:"8 hrs min",col:c.accent},
          {l:"Water",v:"2.5–3L",col:"#0891b2"},
        ].map(({l,v,col})=>(
          <div key={l} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:`1px solid #0f0f1a`,fontSize:13}}>
            <span style={{color:"#9ca3af"}}>{l}</span>
            <span style={{fontWeight:600,color:col,fontFamily:"monospace"}}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const views = {today:renderToday,log:renderLog,history:renderHistory,progress:renderProgress,plan:renderPlan};

  return (
    <div style={{fontFamily:"'DM Sans',system-ui,sans-serif",background:c.bg,minHeight:"100dvh",color:c.text,paddingBottom:80}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
        input,select,textarea{font-family:inherit}
        input:focus,select:focus,textarea:focus{border-color:#4f46e5!important;outline:none}
        ::-webkit-scrollbar{width:0}
      `}</style>

      <div style={{background:"#0d0d1a",borderBottom:`1px solid ${c.border}`,padding:"max(14px,env(safe-area-inset-top)) 16px 0",position:"sticky",top:0,zIndex:50}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <span style={{fontSize:17,fontWeight:700,letterSpacing:"-0.4px"}}>Daily Tracker</span>
          <span style={{fontSize:10,color:c.accent,fontFamily:"monospace",background:"#4f46e512",padding:"3px 8px",borderRadius:20}}>12-week cut · {keys.length}/84</span>
        </div>
        <div style={{display:"flex"}}>
          {NAV.map(({id,label})=>(
            <button key={id} onClick={()=>setTab(id)} style={{flex:1,background:"transparent",border:"none",cursor:"pointer",color:tab===id?c.text:c.muted,fontFamily:"inherit",fontSize:11,fontWeight:500,padding:"8px 0 10px",borderBottom:`2px solid ${tab===id?c.accent:"transparent"}`,transition:"all 0.15s"}}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{padding:"16px 16px 0"}}>
        {(views[tab]||renderToday)()}
      </div>

      <nav style={{position:"fixed",bottom:0,left:0,right:0,background:"#0d0d1a",borderTop:`1px solid ${c.border}`,display:"flex",paddingBottom:"env(safe-area-inset-bottom)",zIndex:100}}>
        {NAV.map(({id,icon,label})=>(
          <button key={id} onClick={()=>setTab(id)} style={{flex:1,background:"transparent",border:"none",cursor:"pointer",color:tab===id?c.accent:c.faint,fontFamily:"inherit",fontSize:9,fontWeight:500,padding:"10px 0 8px",display:"flex",flexDirection:"column",alignItems:"center",gap:4,transition:"color 0.15s"}}>
            <span style={{fontSize:18}}>{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
