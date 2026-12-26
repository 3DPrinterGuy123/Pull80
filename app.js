const KEY = "push80";
const $ = (id) => document.getElementById(id);
const TARGET = 0.8;

function clean(d) {
  return {
    goals: [0, 1, 2].map((i) => String(d?.goals?.[i] ?? "")),
    entries: (Array.isArray(d?.entries) ? d.entries : []).filter(
      (e) => e && /^\d{4}-\d\d-\d\d$/.test(e.date) && e.mins > 0 && ["push", "pull"].includes(e.type)
    ),
    running: d?.running ?? null,
  };
}
let data;
try { data = clean(JSON.parse(localStorage.getItem(KEY))); } catch { data = clean(); }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { alert("This browser would not save. Export a backup before closing the page."); }
}

const day = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return day(d); };
const weekStart = () => daysAgo((new Date().getDay() + 6) % 7); // Monday
const hm = (m) => { const t = Math.round(m); return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h ${t % 60} min`; };

function totals(list) {
  let push = 0, pull = 0;
  for (const e of list) e.type === "push" ? (push += e.mins) : (pull += e.mins);
  const all = push + pull;
  return { push, pull, share: all ? push / all : null };
}
const pct = (s) => (s === null ? "–" : `${Math.floor(s * 100)}%`);

function verdict(t) {
  if (t.share === null) return "Start a push session to begin your week.";
  // 80% push means push >= 4 x pull
  const need = 4 * t.pull - t.push;
  if (need > 0) return `${hm(need)} more push work gets you to 80%.`;
  return `On target. You have room for ${hm(t.push / 4 - t.pull)} of pull work.`;
}

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
}

function render() {
  const week = totals(data.entries.filter((e) => e.date >= weekStart() && e.date <= day()));
  $("ring").style.setProperty("--p", (week.share ?? 0) * 100);
  $("pct").textContent = pct(week.share);
  $("verdict").textContent = verdict(week);
  const t = totals(data.entries.filter((e) => e.date === day()));
  $("today").textContent = `Today: ${hm(t.push)} push, ${hm(t.pull)} pull (${pct(t.share)})`;
  const a = totals(data.entries);
  $("all").textContent = `All time: ${pct(a.share)} push. Target: ${TARGET * 100}%.`;

  const days = [6, 5, 4, 3, 2, 1, 0].map((n) => {
    const date = daysAgo(n);
    return { date, ...totals(data.entries.filter((e) => e.date === date)) };
  });
  const max = Math.max(60, ...days.map((d) => d.push + d.pull));
  $("chart").replaceChildren(...days.map((d) => {
    const bar = (mins, cls) => { const i = el("i", { className: cls }); i.style.height = `${(mins / max) * 120}px`; return i; };
    const name = new Date(d.date + "T12:00").toLocaleDateString(undefined, { weekday: "short" });
    return el("div", { className: "day", title: `${hm(d.push)} push, ${hm(d.pull)} pull` },
      el("b", { textContent: pct(d.share) }), bar(d.pull, ""), bar(d.push, "p"), el("small", { textContent: name }));
  }));

  $("log").replaceChildren(...[...data.entries].reverse().sort((x, y) => y.date.localeCompare(x.date)).map((e) => {
    const x = el("button", { textContent: "✕", title: "Delete entry" });
    x.onclick = () => { if (confirm("Delete this entry?")) { data.entries.splice(data.entries.indexOf(e), 1); save(); render(); } };
    return el("li", {}, el("em", { className: e.type, textContent: e.type }),
      el("span", { textContent: [e.what, e.goal].filter(Boolean).join(" · ") || "Untitled" }),
      el("small", { textContent: `${e.date} · ${hm(e.mins)}` }), x);
  }));
}

function goalOptions() {
  const keep = $("goal").value;
  $("goal").replaceChildren(el("option", { value: "", textContent: "No goal" }),
    ...data.goals.filter(Boolean).map((g) => el("option", { value: g, textContent: g })));
  $("goal").value = data.goals.includes(keep) ? keep : "";
}

const form = () => ({ type: $("type").value, goal: $("goal").value, what: $("what").value.trim() });
function log(entry) { data.entries.push(entry); save(); render(); }

function tick() {
  const r = data.running;
  const s = r ? Math.max(0, Math.floor((Date.now() - r.start) / 1000)) : 0;
  $("clock").textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  $("start").textContent = r ? "Stop and log" : "Start";
  $("cancel").hidden = !r;
}

$("start").onclick = () => {
  const r = data.running;
  if (!r) data.running = { start: Date.now() };
  else {
    const mins = (Date.now() - r.start) / 60000;
    data.running = null;
    if (mins >= 1) log({ ...form(), date: day(new Date(r.start)), mins });
    else alert("Sessions under 1 minute are not logged.");
    $("what").value = "";
  }
  save(); tick();
};
$("cancel").onclick = () => { if (confirm("Discard this session?")) { data.running = null; save(); tick(); } };
$("add").onclick = () => {
  const mins = Number($("mins").value), date = $("date").value;
  if (!date || !(mins >= 1 && mins <= 1440)) return alert("Pick a date and 1 to 1440 minutes.");
  log({ ...form(), date, mins });
  $("what").value = "";
};

data.goals.forEach((g, i) => {
  const input = el("input", { value: g, placeholder: `Goal ${i + 1}`, ariaLabel: `Goal ${i + 1}` });
  input.onchange = () => { data.goals[i] = input.value.trim(); save(); goalOptions(); };
  $("goals").append(input);
});

function download(name, text, type) {
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}
$("export").onclick = () => download("push80-backup.json", JSON.stringify(data, null, 2), "application/json");
$("csv").onclick = () => {
  const q = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  const rows = data.entries.map((e) => [e.date, e.type, Math.round(e.mins), e.goal, e.what].map(q).join(","));
  download("push80-log.csv", ["date,type,minutes,goal,description", ...rows].join("\n"), "text/csv");
};
$("import").onchange = async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  try {
    const next = JSON.parse(await file.text());
    if (!Array.isArray(next.entries)) throw new Error();
    if (confirm("Replace what is here with this backup?")) { data = clean(next); save(); location.reload(); }
  } catch { alert("That file is not a Push 80 backup."); }
  ev.target.value = "";
};

$("date").value = day();
goalOptions(); render(); tick();
setInterval(tick, 1000);
