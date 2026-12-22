// Goals, history, revision, weekly report and login. Load AFTER app.js.
const el = id => document.getElementById(id);
const dayAfter = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
const goalDay = () => dayAfter(0);
let goals = [], history_ = [], finishing = null, editing = null;

function fail(error) { if (error) alert(error.message); return !!error; }
async function loadGoals() {
  let { data, error } = await db.from("goals").select("*").order("id");
  if (fail(error)) return;
  // Move goals saved earlier in this browser into Supabase, once
  let old = [];
  try { old = JSON.parse(localStorage.getItem("codetrack_goals")) || []; } catch {}
  if (!data.length && old.length) {
    const r = await db.from("goals").insert(old.map(g => ({ text: g.text, done_on: g.doneOn || null }))).select();
    if (fail(r.error)) return;
    data = r.data;
    localStorage.removeItem("codetrack_goals");
  }
  goals = data;
  renderGoals();
}

// Also replaces the old renderGoals in app.js; app.js calls it after entries load
function renderGoals() {
  const list = el("goalList");
  list.innerHTML = "";
  let done = 0;
  goals.forEach(goal => {
    const isDone = goal.done_on === goalDay();
    if (isDone) done++;
    const row = document.createElement("div");
    row.className = "goal-row" + (isDone ? " done" : "");
    row.innerHTML = `<b>${escapeHTML(goal.text)}</b><span>
      <button type="button" class="mini-btn" ${isDone ? "disabled" : ""}>${isDone ? "Completed" : "✓ Done"}</button>
      <button type="button" class="mini-btn">Edit</button>
      <button type="button" class="mini-btn delete">Delete</button></span>`;
    const [doneBtn, editBtn, delBtn] = row.querySelectorAll("button");
    doneBtn.onclick = () => openDialog(goal, null);
    editBtn.onclick = async () => {
      const text = (prompt("Edit goal", goal.text) || "").trim();
      if (!text) return;
      const { error } = await db.from("goals").update({ text }).eq("id", goal.id);
      if (!fail(error)) loadGoals();
    };
    delBtn.onclick = async () => {
      if (!confirm("Delete this goal? Its history stays.")) return;
      const { error } = await db.from("goals").delete().eq("id", goal.id);
      if (!fail(error)) loadGoals();
    };
    list.append(row);
  });
  const total = goals.length;
  el("goalRing").textContent = (total ? Math.round(done / total * 100) : 0) + "%";
  el("goalNote").textContent = !total ? "Add your first goal."
    : done === total ? "All daily goals completed. Great work!"
    : `${done} of ${total} goals completed. Keep going!`;
  renderWeekly();
}

async function addGoal() {
  const text = el("goalInput").value.trim();
  if (!text) return;
  el("goalInput").value = "";
  const { error } = await db.from("goals").insert({ text });
  if (!fail(error)) loadGoals();
}

function renderWeekly() {
  const week = entries.filter(e => e.entry_date >= dayAfter(-6) && e.entry_date <= goalDay());
  const sum = key => week.reduce((s, e) => s + Number(e[key] || 0), 0);
  const langs = {};
  week.forEach(e => langs[e.language] = (langs[e.language] || 0) + Number(e.minutes_spent || 0));
  const sorted = Object.entries(langs).sort((a, b) => b[1] - a[1]);
  el("weekly").innerHTML = `<p><b>${sum("problems_solved")}</b> problems · <b>${(sum("minutes_spent") / 60).toFixed(1)}</b> hours</p>`
    + (sorted.length ? sorted.map(([name, m]) => `<div class="bar-row"><span>${escapeHTML(name)}</span><progress max="${sorted[0][1] || 1}" value="${m}"></progress><small>${m} min</small></div>`).join("")
      : `<p class="muted">No entries in the last 7 days.</p>`);
}

function openDialog(goal, item) {
  finishing = goal; editing = item;
  el("doneForm").reset();
  el("doneTitle").textContent = item ? item.goal : goal.text;
  el("doneLang").value = item?.language || "";
  el("doneNote").value = item?.note || "";
  el("doneCode").value = item?.code || "";
  el("doneSave").textContent = item ? "Save changes" : "Save as done";
  el("doneMsg").textContent = "";
  el("doneDialog").showModal();
}

async function loadHistory() {
  const { data, error } = await db.from("goal_history").select("*").order("done_date", { ascending: false }).order("id", { ascending: false });
  if (fail(error)) return;
  history_ = data;
  renderHistory();
}

function historyCard(h, due) {
  return `<div class="history-item" data-id="${h.id}"><b>✓ ${escapeHTML(h.goal)}</b> <small class="muted">${escapeHTML(h.language || "")}${due ? " · " + h.done_date : ""}</small>
    ${h.note ? `<p>${escapeHTML(h.note)}</p>` : ""}
    ${h.code ? `<details><summary>View code</summary><button type="button" class="mini-btn" data-act="copy">Copy</button><pre>${escapeHTML(h.code)}</pre></details>` : ""}
    <div class="item-actions">${due ? `<button type="button" class="mini-btn" data-act="revised">✓ Revised</button>`
      : `<button type="button" class="mini-btn" data-act="later">${h.revise_on ? "Revise on " + h.revise_on : "Revise later"}</button>
         <button type="button" class="mini-btn" data-act="edit">Edit</button>
         <button type="button" class="mini-btn delete" data-act="delete">Delete</button>`}</div></div>`;
}

function renderHistory() {
  const q = el("historySearch").value.toLowerCase();
  const rows = history_.filter(h => `${h.done_date} ${h.goal} ${h.note || ""} ${h.language || ""}`.toLowerCase().includes(q));
  let last = "";
  el("historyList").innerHTML = rows.map(h => {
    const head = h.done_date === last ? "" : `<h4>${h.done_date}</h4>`;
    last = h.done_date;
    return head + historyCard(h);
  }).join("") || `<p class="muted">No completed goals to show.</p>`;
  const due = history_.filter(h => h.revise_on && h.revise_on <= goalDay());
  el("reviseList").innerHTML = due.map(h => historyCard(h, true)).join("") || `<p class="muted">Nothing to revise today.</p>`;
}

async function historyClick(e) {
  const act = e.target.dataset.act;
  if (!act) return;
  const h = history_.find(x => String(x.id) === e.target.closest("[data-id]").dataset.id);
  if (act === "copy") { await navigator.clipboard.writeText(h.code); e.target.textContent = "Copied"; return; }
  if (act === "edit") return openDialog(null, h);
  if (act === "delete" && !confirm("Delete this history item?")) return;
  const table = db.from("goal_history");
  // revision: after 3 days, then 7 days after that
  const change = act === "later" ? { revise_on: dayAfter(3), revise_stage: 1 }
    : h.revise_stage === 1 ? { revise_on: dayAfter(7), revise_stage: 2 }
    : { revise_on: null, revise_stage: 0 };
  const { error } = act === "delete" ? await table.delete().eq("id", h.id) : await table.update(change).eq("id", h.id);
  if (!fail(error)) loadHistory();
}

el("doneForm").onsubmit = async e => {
  e.preventDefault();
  el("doneSave").disabled = true;
  const fields = { language: el("doneLang").value.trim(), note: el("doneNote").value.trim(), code: el("doneCode").value };
  const { error } = editing
    ? await db.from("goal_history").update(fields).eq("id", editing.id)
    : await db.from("goal_history").insert({ ...fields, done_date: goalDay(), goal: finishing.text });
  el("doneSave").disabled = false;
  if (error) { el("doneMsg").textContent = error.message; return; }
  if (!editing) {
    const r = await db.from("goals").update({ done_on: goalDay() }).eq("id", finishing.id);
    if (!fail(r.error)) loadGoals();
  }
  el("doneDialog").close();
  loadHistory();
};

el("loginForm").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: el("email").value, password: el("password").value });
  if (error) { el("loginMsg").textContent = error.message; return; }
  location.reload();
};
el("loginDialog").oncancel = e => e.preventDefault();
el("logoutBtn").onclick = async () => { await db.auth.signOut(); location.reload(); };
el("doneCancel").onclick = () => el("doneDialog").close();
el("goalAddBtn").onclick = addGoal;
el("goalInput").onkeydown = e => { if (e.key === "Enter") addGoal(); };
el("historySearch").oninput = renderHistory;
el("historyList").onclick = el("reviseList").onclick = historyClick;

async function start() {
  if (!db) { el("goalNote").textContent = "Add your Supabase keys in app.js."; return; }
  const { data } = await db.auth.getSession();
  if (!data.session) return el("loginDialog").showModal();
  loadEntries(); loadGoals(); loadHistory();
}
start();

el("signupBtn").onclick = async () => {
  if (!el("loginForm").reportValidity()) return; // checks email and 8+ character password
  el("signupBtn").disabled = true;
  const { data, error } = await db.auth.signUp({
    email: el("email").value, password: el("password").value,
    options: { emailRedirectTo: location.origin + location.pathname }
  });
  el("signupBtn").disabled = false;
  if (error) { el("loginMsg").textContent = error.message; return; }
  if (data.session) return location.reload(); // email confirmation is off
  el("loginMsg").textContent = "Check your email and click the confirmation link, then login.";
};

// Profile chip: shows who is logged in; click to set your name
async function showProfile() {
  if (!db) return;
  const { data } = await db.auth.getSession();
  if (!data.session) return;
  let user = data.session.user;
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "profile-chip";
  chip.title = "Click to change your name";
  const draw = () => {
    const name = user.user_metadata.name || user.email.split("@")[0];
    chip.innerHTML = `<i>${escapeHTML(name[0].toUpperCase())}</i><span><b>${escapeHTML(name)}</b><small>${escapeHTML(user.email)}</small></span>`;
  };
  chip.onclick = async () => {
    const name = (prompt("Your name", user.user_metadata.name || "") || "").trim();
    if (!name) return;
    const r = await db.auth.updateUser({ data: { name } });
    if (!fail(r.error)) { user = r.data.user; draw(); }
  };
  draw();
  document.querySelector(".top-actions").prepend(chip);
}
showProfile();

document.head.insertAdjacentHTML("beforeend", `<style>
.top-actions{flex-wrap:wrap}.profile-chip{display:flex;align-items:center;gap:8px;background:#1a2940;border:1px solid #2b3b55;border-radius:8px;padding:5px 11px;color:var(--text);cursor:pointer;text-align:left}
.profile-chip i{width:28px;height:28px;border-radius:50%;background:#397edb;display:grid;place-items:center;font-style:normal;font-weight:700}
.profile-chip span{display:grid}.profile-chip b{font-size:12px}.profile-chip small{font-size:10px;color:var(--muted)}</style>`);