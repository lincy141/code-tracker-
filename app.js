// Add your Supabase project URL and anon/public key below.
const SUPABASE_URL = "https://maafecsmqtwyxbicspzg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Gjqwy8it4R5o-X8sUVdxsg_SIKmH-z_";

const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");
const db = configured && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
let entries = [];
const $ = id => document.getElementById(id);
const today = new Date();
const localDate = d => { const x = new Date(d); return new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,10); };
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
$("todayLabel").textContent = today.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
$("entryDate").value = localDate(today);

function setConnection(ok, msg){ $("connectionDot").parentElement.classList.toggle("connected",ok); $("connectionText").textContent=msg; }
async function loadEntries(){
  if(!db){ setConnection(false,"Add Supabase keys"); entries=[]; render(); return; }
  setConnection(true,"Connecting…");
  const {data,error}=await db.from("coding_entries").select("*").order("entry_date",{ascending:false}).order("created_at",{ascending:false});
  if(error){setConnection(false,"Database error"); showMessage(error.message,true); entries=[];}
  else {setConnection(true,"Supabase connected");entries=data||[];}
  render();
}
function showMessage(msg,error=false){$("formMessage").textContent=msg;$("formMessage").style.color=error?"#ff929d":"#76d9b0";}
function resetForm(){ $("entryForm").reset();$("entryId").value="";$("entryDate").value=localDate(today);$("formTitle").textContent="Add coding entry";$("saveBtn").textContent="Save entry";showMessage("");}
$("resetBtn").addEventListener("click",resetForm);
$("addTopBtn").addEventListener("click",()=>{$("newEntry").scrollIntoView({behavior:"smooth"});$("topic").focus();});
$("entryForm").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!db){showMessage("Connect Supabase first: add your project URL and anon key in app.js.",true);return;}
 const payload={entry_date:$("entryDate").value,language:$("language").value,topic:$("topic").value.trim(),platform:$("platform").value.trim()||null,problems_solved:Number($("problems").value),minutes_spent:Number($("minutes").value),difficulty:$("difficulty").value,problem_link:$("problemLink").value.trim()||null,notes:$("notes").value.trim()||null};
 if(!payload.topic||!payload.language){showMessage("Please complete the required fields.",true);return;}
 const id=$("entryId").value; const button=$("saveBtn");button.disabled=true;button.textContent="Saving…";
 const result=id?await db.from("coding_entries").update(payload).eq("id",id):await db.from("coding_entries").insert(payload);
 button.disabled=false;button.textContent=id?"Update entry":"Save entry";
 if(result.error){showMessage(result.error.message,true);return;}
 showMessage(id?"Entry updated successfully.":"Coding entry saved successfully.");
 resetForm();await loadEntries();
});
function editEntry(id){
 const x=entries.find(e=>String(e.id)===String(id));if(!x)return;
 $("entryId").value=x.id;$("entryDate").value=x.entry_date;$("language").value=x.language;$("topic").value=x.topic;$("platform").value=x.platform||"";$("problems").value=x.problems_solved;$("minutes").value=x.minutes_spent;$("difficulty").value=x.difficulty;$("problemLink").value=x.problem_link||"";$("notes").value=x.notes||"";
 $("formTitle").textContent="Edit coding entry";$("saveBtn").textContent="Update entry";$("newEntry").scrollIntoView({behavior:"smooth"});
}
async function deleteEntry(id){
 if(!confirm("Delete this coding entry? This cannot be undone."))return;
 const {error}=await db.from("coding_entries").delete().eq("id",id);
 if(error){alert(error.message);return;}await loadEntries();
}
function streakCount(days){
 const set=new Set(days);let cursor=localDate(today),count=0;
 if(!set.has(cursor)){const y=new Date(today);y.setDate(y.getDate()-1);cursor=localDate(y);if(!set.has(cursor))return 0;}
 while(set.has(cursor)){count++;const d=new Date(cursor+"T12:00:00");d.setDate(d.getDate()-1);cursor=localDate(d);}
 return count;
}
function render(){
 const total=entries.reduce((s,e)=>s+Number(e.problems_solved||0),0),mins=entries.reduce((s,e)=>s+Number(e.minutes_spent||0),0),days=[...new Set(entries.map(e=>e.entry_date))];
 $("totalProblems").textContent=total;$("totalHours").textContent=(mins/60).toFixed(mins%60?1:0)+"h";$("streak").textContent=streakCount(days)+" days";$("activeDays").textContent=days.length;
 renderHeatmap();renderGoals();renderList();
}
function renderHeatmap(){
 const map={};entries.forEach(e=>map[e.entry_date]=(map[e.entry_date]||0)+Number(e.problems_solved||0)+1);
 const end=new Date(today);const start=new Date(today);start.setDate(start.getDate()-83);start.setDate(start.getDate()-((start.getDay()+6)%7));
 const grid=$("heatmap");grid.innerHTML="";const months=[];
 for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){
  const key=localDate(d),v=map[key]||0,cell=document.createElement("div");cell.className="cell "+(v>=8?"l4":v>=5?"l3":v>=2?"l2":v?"l1":"");cell.title=key+": "+v+" activity points";grid.appendChild(cell);
  if(d.getDate()<=7)months.push(d.toLocaleDateString(undefined,{month:"short"}));
 }
 $("heatmapMonths").innerHTML=months.filter((m,i)=>i===0||m!==months[i-1]).map(m=>`<span>${m}</span>`).join("");
}
function renderGoals(){
 const todayEntries=entries.filter(e=>e.entry_date===localDate(today));const p=todayEntries.reduce((s,e)=>s+Number(e.problems_solved||0),0),m=todayEntries.reduce((s,e)=>s+Number(e.minutes_spent||0),0);
 const goals=[$("goalProblems"),$("goalTime"),$("goalLearn")];goals[0].checked=p>=2;goals[1].checked=m>=60;goals[2].checked=todayEntries.some(e=>(e.notes||"").trim().length>0);
 const done=goals.filter(x=>x.checked).length;$("goalRing").textContent=Math.round(done/3*100)+"%";$("goalNote").textContent=done===3?"All daily goals completed. Great work!":`${done} of 3 goals completed. Keep going!`;
}
function renderList(){
 const query=$("searchInput").value.toLowerCase(),lang=$("filterLanguage").value;
 const filtered=entries.filter(e=>(!lang||e.language===lang)&&(`${e.topic} ${e.notes||""} ${e.platform||""}`).toLowerCase().includes(query));
 $("entriesList").innerHTML=filtered.length?filtered.map(e=>`<article class="entry"><div class="entry-main"><div class="entry-title">${escapeHTML(e.topic)}</div><div class="entry-meta"><span>${escapeHTML(e.entry_date)}</span><span>${escapeHTML(e.language)}</span><span>${escapeHTML(e.platform||"Personal practice")}</span><span>${escapeHTML(e.difficulty)}</span></div>${e.notes?`<div class="entry-notes">${escapeHTML(e.notes)}</div>`:""}${e.problem_link?`<div class="entry-notes"><a href="${escapeHTML(e.problem_link)}" target="_blank" rel="noopener">Open problem link ↗</a></div>`:""}</div><div class="entry-right"><div class="entry-number">${Number(e.problems_solved)} <small>problems · ${Number(e.minutes_spent)} min</small></div><button class="mini-btn" data-edit="${e.id}">Edit</button><button class="mini-btn delete" data-delete="${e.id}">Delete</button></div></article>`).join(""):`<div class="empty-state"><span>⌁</span><b>${entries.length?"No matching entries":"No entries yet"}</b><p>${entries.length?"Try another search or language filter.":"Your coding records will appear here after you save your first entry."}</p></div>`;
}
$("searchInput").addEventListener("input",renderList);$("filterLanguage").addEventListener("change",renderList);
$("entriesList").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");if(edit)editEntry(edit.dataset.edit);if(del)deleteEntry(del.dataset.delete);});
loadEntries();