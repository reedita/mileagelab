/* =================================
   MILEAGELAB - AUTHENTICATION
================================= */

// FORM ELEMENTS
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const forgotForm = document.getElementById("forgotForm");

const formMessage = document.getElementById("formMessage");

// NAVIGATION BUTTONS
const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");
const forgotLink = document.getElementById("forgotLink");
const backToLogin = document.getElementById("backToLogin");

// SWITCH BETWEEN FORMS
function showForm(formToShow) {
    [loginForm, signupForm, forgotForm].forEach(form => {
        form.classList.add("hidden");
    });

    formToShow.classList.remove("hidden");

    formMessage.classList.add("hidden");
    formMessage.classList.remove("error");
    formMessage.textContent = "";

    const firstInput = formToShow.querySelector("input");
    if (firstInput) firstInput.focus();
}

showSignup.addEventListener("click", () => {
    showForm(signupForm);
});

showLogin.addEventListener("click", () => {
    showForm(loginForm);
});

forgotLink.addEventListener("click", () => {
    showForm(forgotForm);
});

backToLogin.addEventListener("click", () => {
    showForm(loginForm);
});

// SHOW / HIDE PASSWORD
document.querySelectorAll(".password-toggle").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.target);

        const isHidden = input.type === "password";

        input.type = isHidden ? "text" : "password";
        button.textContent = isHidden ? "Hide" : "Show";
        button.setAttribute(
            "aria-label",
            isHidden ? "Hide password" : "Show password"
        );
    });
});

// DISPLAY MESSAGES
function displayMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.classList.remove("hidden", "error");

    if (isError) {
        formMessage.classList.add("error");
    }
}

// SIGN IN
loginForm.addEventListener("submit", event => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        displayMessage("Please enter your email and password.", true);
        return;
    }

    enterApp();
});

// SIGN UP
signupForm.addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!name || !email || !password || !confirmPassword) {
        displayMessage("Please complete all fields.", true);
        return;
    }

    if (password.length < 8) {
        displayMessage(
            "Your password must contain at least 8 characters.",
            true
        );
        return;
    }

    if (password !== confirmPassword) {
        displayMessage(
            "Your passwords do not match. Please try again.",
            true
        );
        return;
    }

    enterApp();
});

// FORGOT PASSWORD
forgotForm.addEventListener("submit", event => {
    event.preventDefault();

    const email = document.getElementById("resetEmail").value.trim();

    if (!email) {
        displayMessage("Please enter your email address.", true);
        return;
    }

    displayMessage(
        "Your email address is ready. Password recovery will be connected later."
    );
});

/* ================= APP ================= */
const KEY = "mileagelab-v1";
const blank = () => ({ vehicles: [], fuel: [], expenses: [], mods: [], active: "",
    set: { currency: "BDT", dist: "km", vol: "L", eco: "km/L", price: 0 } });
let db = blank();
try { db = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
let tab = "Dashboard", editing = null, charts = [];

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toLocaleDateString("en-CA");
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sum = a => a.reduce((x, y) => x + (+y || 0), 0);
const num = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString("en", { maximumFractionDigits: d }) : "–";
const money = v => `${esc(db.set.currency)} ${num(v)}`;

/* Stored in km and litres; converted only for input and display */
const DF = () => db.set.dist === "mi" ? 1.609344 : 1;
const VF = () => db.set.vol === "gal" ? 3.785412 : 1;
const conv = (kmpl, unit = db.set.eco) => unit === "km/L" ? kmpl : unit === "L/100 km" ? 100 / kmpl : kmpl * 2.352146;
const toKmpl = (v, unit = db.set.eco) => unit === "km/L" ? v : unit === "L/100 km" ? 100 / v : v / 2.352146;
const eco = k => k > 0 ? `${num(conv(k))} ${db.set.eco}` : "–";
const dist = km => `${num(km / DF(), 1)} ${db.set.dist}`;
const vol = l => `${num(l / VF())} ${db.set.vol}`;

function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch { alert("Could not save. Browser storage may be full or blocked."); }
}
const car = () => db.vehicles.find(v => v.id === db.active) || db.vehicles[0];
const mine = (list, v = car()) => db[list].filter(r => v && r.vid === v.id);

/* Full-to-full mileage, with data checks */
function analyse(v = car()) {
    const rows = mine("fuel", v).sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);
    const segs = [], issues = {};
    let start = null, litres = 0, bad = false, prev = null;
    for (const r of rows) {
        const why = [];
        if (!(r.odo > 0 && r.qty > 0 && r.price > 0 && r.total > 0)) why.push("incomplete");
        if (prev && r.odo <= prev.odo) why.push("odometer did not increase");
        if (v.tank > 0 && r.qty > v.tank * 1.05) why.push("more than tank capacity");
        if (r.qty && r.price && Math.abs(r.qty * r.price - r.total) > r.total * 0.02) why.push("total does not match");
        if (why.length) issues[r.id] = why.join(", ");
        if (r.missed) start = null;
        if (why.some(w => w !== "total does not match")) bad = true;
        litres += r.qty;
        if (r.type === "Full tank") {
            if (start && !bad && r.odo > start.odo)
                segs.push({ from: start.date, date: r.date, km: r.odo - start.odo, l: litres,
                    k: (r.odo - start.odo) / litres, cond: r.cond, dash: r.dash });
            start = r; litres = 0; bad = false;
        }
        prev = r;
    }
    const k = sum(segs.map(s => s.km)) / sum(segs.map(s => s.l)) || 0;
    const n = Object.keys(issues).length;
    const confidence = segs.length >= 5 && !n ? "High" : segs.length >= 2 ? "Medium" : "Low";
    return { rows, segs, issues, k, confidence };
}
const spend = v => [...mine("fuel", v).map(r => ({ date: r.date, cat: "Fuel", amount: r.total, odo: r.odo })),
    ...mine("expenses", v).map(e => ({ date: e.date, cat: e.cat, amount: e.amount, odo: e.odo }))];
function perKm(v) {
    const odo = spend(v).map(s => s.odo).filter(o => o > 0);
    const km = Math.max(...odo) - Math.min(...odo);
    return km > 0 ? sum(spend(v).map(s => s.amount)) / km : NaN;
}

/* Record forms: [key, label, type, options] */
const CONDS = ["Mixed", "City", "Highway"];
const FORMS = {
    vehicles: [["name","Name"],["brand","Brand"],["model","Model"],["year","Year","number"],
        ["fueltype","Fuel type","select",["Petrol","Octane","Diesel","Hybrid","LPG"]],
        ["tank","Tank capacity","vol"],["base","Manufacturer mileage","eco"]],
    fuel: [["date","Date","date"],["odo","Odometer","dist"],["qty","Fuel quantity","vol"],["price","Price per unit","price"],
        ["total","Total amount","number"],["type","Fill type","select",["Full tank","Partial refill","Emergency top-up"]],
        ["cond","Driving condition","select",CONDS],["dash","Dashboard mileage (optional)","eco"],["missed","I missed logging a refill before this","checkbox"]],
    expenses: [["date","Date","date"],["cat","Category","select",["Maintenance","Servicing","Insurance","Tax","Parking","Toll","Other"]],
        ["amount","Amount","number"],["odo","Odometer (optional)","dist"],["note","Note"]],
    mods: [["date","Installation date","date"],["desc","Description"]]
};
const TITLES = { vehicles: "vehicle", fuel: "refill", expenses: "expense", mods: "modification" };
const factor = t => t === "dist" ? DF() : t === "vol" ? VF() : t === "price" ? 1 / VF() : 1;
const unit = t => ({ dist: db.set.dist, vol: db.set.vol, eco: db.set.eco, price: db.set.currency + "/" + db.set.vol })[t];

function field([key, label, type = "text", opts], val) {
    if (type === "checkbox") return `<label class="check"><input type="checkbox" name="${key}" ${val ? "checked" : ""}>${label}</label>`;
    const text = label + (unit(type) ? ` (${esc(unit(type))})` : "");
    if (type === "select") return `<label>${text}<select name="${key}">${opts.map(o => `<option ${o === val ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
    let shown = val ?? (type === "date" ? today() : key === "price" && db.set.price ? db.set.price / VF() : "");
    if (val > 0 && type === "eco") shown = +conv(val).toFixed(2);
    else if (val > 0 && factor(type) !== 1) shown = +(val / factor(type)).toFixed(3);
    const kind = type === "text" || type === "date" ? type : "number";
    const optional = ["dash", "base", "note", "brand", "model", "year", "tank"].includes(key) || (key === "odo" && label.includes("optional")) || ["qty","price","total"].includes(key);
    return `<label>${text}<input name="${key}" type="${kind}" ${kind === "number" ? 'step="any" min="0"' : ""} value="${esc(shown === 0 ? "" : shown)}" ${optional ? "" : "required"}></label>`;
}
function form(list) {
    const old = editing?.list === list ? db[list].find(r => r.id === editing.id) : null;
    return `<form class="card" data-list="${list}"><h3>${old ? "Edit" : "Add"} ${TITLES[list]}</h3><div class="grid">
        ${FORMS[list].map(f => field(f, old?.[f[0]])).join("")}</div>
        <button class="btn main">Save ${TITLES[list]}</button> ${old ? '<button type="button" class="btn" data-cancel>Cancel</button>' : ""}</form>`;
}
const table = (head, rows, empty = "Nothing here yet.") => rows.length
    ? `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`
    : `<p class="note">${empty}</p>`;
const card = (title, body) => `<section class="card"><h3>${title}</h3>${body}</section>`;
const actions = (list, r) => `<button class="text-button" data-edit="${list}" data-id="${esc(r.id)}">Edit</button> <button class="text-button" data-del="${list}" data-id="${esc(r.id)}">Delete</button>`;

/* Calculators: [key, label, default, options] */
const calc = (id, title, inputs) => `<form class="card" data-calc="${id}"><h3>${title}</h3>${inputs.map(([k, l, d, o]) =>
    `<label>${l}${o ? `<select name="${k}">${o.map(x => `<option>${x}</option>`).join("")}</select>`
    : `<input name="${k}" type="number" step="any" min="0" value="${d ?? ""}">`}</label>`).join("")}<div class="out" aria-live="polite"></div></form>`;

const CALC = {
    economy(d) {
        const k = d.km * DF() / (d.l * VF());
        if (!(k > 0 && isFinite(k))) return "Enter distance and fuel used.";
        const full = d.method === "Full tank to full tank";
        return `<span class="badge ${full ? "" : "est"}">${full ? "Measured" : "Estimated"}</span><br>${["km/L","L/100 km","MPG"].map(u => `${num(conv(k, u))} ${u}`).join("<br>")}<br>Consumption: ${num(100 / k)} L per 100 km`;
    },
    cost(d) {
        const k = toKmpl(+d.m), litres = d.km * DF() / k, total = litres / VF() * d.p;
        return total > 0 && isFinite(total) ? `<span class="badge est">Estimated</span><br>Fuel: ${vol(litres)}<br>Cost: ${money(total)}<br>Per ${db.set.dist}: ${money(total / d.km)}` : "Enter all values.";
    },
    trip(d) {
        const logged = avg(analyse().segs.filter(s => s.cond === d.cond).map(s => s.k));
        const k = logged || toKmpl(+d.m) * { City: 0.85, Highway: 1.1, Mixed: 1 }[d.cond];
        const km = d.km * DF() * (d.way === "Round trip" ? 2 : 1), litres = km / k, total = litres / VF() * d.p;
        if (!(total > 0 && isFinite(total))) return "Enter all values.";
        return `<span class="badge est">Estimated</span><br>${dist(km)}, ${vol(litres)}<br>Total: ${money(total)}<br>Each: ${money(total / Math.max(1, Math.floor(d.people)))}
            <br><span class="note">${logged ? `Using your logged ${d.cond.toLowerCase()} mileage.` : "Using the entered mileage, with city −15% and highway +10% as rough assumptions."}</span>`;
    },
    tyre(d) {
        const dia = p => d[p + "r"] * 25.4 + 2 * d[p + "w"] * d[p + "a"] / 100;
        const a = dia("o"), b = dia("n");
        if (!(a > 0 && b > 0)) return "Enter both tyre sizes.";
        const pct = (b / a - 1) * 100;
        return `Diameter: ${num(a, 1)} → ${num(b, 1)} mm<br>Circumference: ${num(a * Math.PI, 0)} → ${num(b * Math.PI, 0)} mm<br>Difference: ${num(pct)}%<br>When the speedometer shows 100, you are doing ${num(100 + pct, 1)}<br>For every 100 recorded on the odometer, you travel ${num(100 + pct, 1)}`;
    },
    savings(d) {
        const cost = m => d.km * DF() / toKmpl(+m) / VF() * d.p, s = cost(d.a) - cost(d.b);
        return isFinite(s) && d.km > 0 ? `B ${s >= 0 ? "saves" : "costs an extra"} ${money(Math.abs(s))} a month and ${money(Math.abs(s) * 12)} a year.` : "Enter all values.";
    }
};

const need = () => car() ? "" : card("Add your vehicle first", '<p class="note">Open Garage and save a vehicle to start logging.</p>');
const price = () => db.set.price ? +(db.set.price * VF()).toFixed(2) : "";

const VIEWS = {
    Dashboard() {
        if (need()) return need();
        const v = car(), a = analyse(), all = spend(v), m = today().slice(0, 7), y = today().slice(0, 4);
        const total = p => money(sum(all.filter(s => s.date.startsWith(p)).map(s => s.amount)));
        const days = all.length ? Math.max(1, (new Date(today()) - new Date(all.map(s => s.date).sort()[0])) / 864e5 + 1) : 1;
        const daily = sum(all.map(s => s.amount)) / days;
        const stat = (t, x, n = "") => card(t, `<div class="big">${x}</div><p class="note">${n}</p>`);
        const conds = CONDS.map(c => [c, eco(avg(a.segs.filter(s => s.cond === c).map(s => s.k)))]);
        const last = a.segs.at(-1), before = avg(a.segs.slice(0, -1).map(s => s.k));
        const change = before ? (last.k / before - 1) * 100 : 0;
        const next = avg(a.segs.slice(-3).map(s => s.k));
        return `<div class="grid">
            ${stat("Actual mileage", eco(a.k), a.k ? `<span class="badge">Measured</span> ${a.confidence} confidence` : "Log two full-tank refills to measure this.")}
            ${stat("This month", total(m), `Today ${total(today())}<br>This year ${total(y)}`)}
            ${stat("Running cost", money(perKm(v) * DF()), `per ${db.set.dist}<br>Average ${money(daily)} a day, ${money(daily * 30.44)} a month, ${money(daily * 365)} a year`)}
            ${stat("Predicted next", eco(next), '<span class="badge est">Estimated</span> from your last 3 full tanks' + (v.base ? `<br>Manufacturer: ${eco(v.base)}` : ""))}</div>
            ${Math.abs(change) >= 10 ? card("Mileage change", `Your latest tank was ${num(Math.abs(change), 1)}% ${change > 0 ? "better" : "worse"} than before (km/L). Check your modifications, servicing and driving conditions.`) : ""}
            <div class="grid">${card("Mileage trend", '<canvas id="trend"></canvas>')}${card("Expense breakdown", '<canvas id="pie"></canvas>' + table(["Category","Total"], [...new Set(all.map(s => s.cat))].map(c => [esc(c), money(sum(all.filter(s => s.cat === c).map(s => s.amount)))])))}</div>
            ${card("Dashboard vs actual", table(["Date","Actual","Dashboard","Difference"], a.segs.filter(s => s.dash).map(s => [esc(s.date), eco(s.k), eco(s.dash), num((conv(s.dash) / conv(s.k) - 1) * 100, 1) + "%"]), "Add dashboard mileage to a full-tank refill to compare."))}
            ${card("By driving condition", table(["Condition","Mileage"], conds) + '<p class="note">A tank counts under the condition chosen on its closing refill.</p>')}`;
    },
    Log() {
        if (need()) return need();
        const a = analyse();
        return form("fuel") + card("Fuel history", table(["Date","Odometer","Since last","Fuel","Total","Type","Check",""],
            [...a.rows].reverse().map(r => { const i = a.rows.indexOf(r), p = a.rows[i - 1];
                return [esc(r.date), dist(r.odo), p && !r.missed && r.odo > p.odo ? dist(r.odo - p.odo) : "–", vol(r.qty), money(r.total), esc(r.type), esc(a.issues[r.id] || "OK"), actions("fuel", r)]; })))
            + form("expenses") + card("Other expenses", table(["Date","Category","Amount","Note",""],
            mine("expenses").sort((x, y) => y.date.localeCompare(x.date)).map(e => [esc(e.date), esc(e.cat), money(e.amount), esc(e.note), actions("expenses", e)])));
    },
    Tools() {
        const k = car() ? analyse().k || car().base : 0, m = k ? +conv(k).toFixed(2) : "";
        const d = `Distance (${db.set.dist})`, e = `Mileage (${db.set.eco})`, p = `Price per ${db.set.vol}`;
        return `<div class="grid">${calc("economy","Fuel economy",[["km",d],["l",`Fuel used (${db.set.vol})`],["method","How was it measured?","",["Full tank to full tank","Rough figures"]]])}
            ${calc("cost","Fuel cost",[["km",d],["m",e,m],["p",p,price()]])}
            ${calc("trip","Trip cost",[["km",`One-way ${d.toLowerCase()}`],["m",e,m],["p",p,price()],["way","Journey","",["One way","Round trip"]],["cond","Driving","",CONDS],["people","Passengers sharing",1]])}
            ${calc("tyre","Tyre size",[["ow","Original width (mm)",185],["oa","Original aspect (%)",65],["or","Original rim (inch)",15],["nw","New width (mm)",195],["na","New aspect (%)",65],["nr","New rim (inch)",15]])}</div>`;
    },
    Garage() {
        const a = car() && analyse();
        const modRows = car() ? mine("mods").map(m => {
            const b = avg(a.segs.filter(s => s.date <= m.date).map(s => s.k)), c = avg(a.segs.filter(s => s.from >= m.date).map(s => s.k));
            return [esc(m.date), esc(m.desc), eco(b), eco(c), b && c ? num((c / b - 1) * 100, 1) + "% km/L" : "Needs more data", actions("mods", m)]; }) : [];
        return form("vehicles") + card("Compare vehicles", table(["Vehicle","Mileage","L/100 km","Spent",`Cost/${db.set.dist}`,""],
            db.vehicles.map(v => { const k = analyse(v).k; return [esc(`${v.name} ${v.brand} ${v.model} ${v.year || ""}`), eco(k || v.base) + (k ? "" : " (manufacturer)"), num(100 / (k || v.base)), money(sum(spend(v).map(s => s.amount))), money(perKm(v) * DF()), actions("vehicles", v)]; })))
            + calc("savings","Fuel savings, A vs B",[["a",`Mileage A (${db.set.eco})`, a && a.k ? +conv(a.k).toFixed(2) : ""],["b",`Mileage B (${db.set.eco})`],["km",`Distance a month (${db.set.dist})`],["p",`Price per ${db.set.vol}`,price()]])
            + (car() ? form("mods") + card("Modifications", table(["Date","Description","Before","After","Change",""], modRows)) : "");
    },
    Data() {
        const s = db.set, sel = (k, l, o) => `<label>${l}<select data-set="${k}">${o.map(x => `<option ${x === s[k] ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
        return card("Settings", `<label>Currency<input data-set="currency" value="${esc(s.currency)}"></label><label>Default fuel price per ${s.vol}<input data-set="price" type="number" step="any" min="0" value="${price()}"></label>
            ${sel("dist","Distance",["km","mi"])}${sel("vol","Volume (gal is US)",["L","gal"])}${sel("eco","Mileage unit",["km/L","L/100 km","MPG"])}<p class="note">Changing currency changes the label only. Amounts are not converted.</p>`)
            + card("Your data", `<p class="note">Saved automatically in this browser only.</p><button class="btn" data-csv="fuel">Export fuel CSV</button> <button class="btn" data-csv="expenses">Export expenses CSV</button> <button class="btn" data-backup>Back up</button><label>Restore from backup<input type="file" id="restore" accept=".json"></label>`);
    }
};

function render() {
    charts.forEach(c => c.destroy()); charts = [];
    if (!db.vehicles.some(v => v.id === db.active)) db.active = db.vehicles[0]?.id || "";
    $("#vehicle").innerHTML = db.vehicles.map(v => `<option value="${esc(v.id)}" ${v.id === db.active ? "selected" : ""}>${esc(v.name)}</option>`).join("") || "<option>No vehicle yet</option>";
    $("#nav").innerHTML = Object.keys(VIEWS).map(t => `<button class="${t === tab ? "on" : ""}" data-tab="${t}">${t}</button>`).join("");
    $("#view").innerHTML = `<h2>${tab}</h2>` + VIEWS[tab]();
    document.querySelectorAll("[data-calc]").forEach(runCalc);
    if (tab === "Dashboard" && car() && window.Chart) {
        const a = analyse(), all = spend(car()), cats = [...new Set(all.map(s => s.cat))];
        charts.push(new Chart($("#trend"), { type: "line", data: { labels: a.segs.map(s => s.date), datasets: [{ label: db.set.eco, data: a.segs.map(s => conv(s.k)), borderColor: "#2DD4BF" }] } }));
        charts.push(new Chart($("#pie"), { type: "bar", data: { labels: cats, datasets: [{ label: db.set.currency, data: cats.map(c => sum(all.filter(s => s.cat === c).map(s => s.amount))), backgroundColor: "#FFB020" }] } }));
    }
}
function runCalc(f) { f.querySelector(".out").innerHTML = CALC[f.dataset.calc](Object.fromEntries(new FormData(f))); }

function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

function enterApp() {
    $(".auth-layout").classList.add("hidden");
    $("#app").classList.remove("hidden");
    render();
}
$("#signOut").onclick = () => { $("#app").classList.add("hidden"); $(".auth-layout").classList.remove("hidden"); document.querySelectorAll(".auth-form").forEach(f => f.reset()); };
$("#vehicle").onchange = e => { db.active = e.target.value; editing = null; save(); render(); };

$("#app").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab; editing = null; render(); }
    else if (d.edit) { editing = { list: d.edit, id: d.id }; render(); $(`[data-list="${d.edit}"]`).scrollIntoView(); }
    else if ("cancel" in d) { editing = null; render(); }
    else if (d.del && confirm(d.del === "vehicles" ? "Delete this vehicle and all its records?" : "Delete this record?")) {
        db[d.del] = db[d.del].filter(r => r.id !== d.id);
        if (d.del === "vehicles") ["fuel","expenses","mods"].forEach(l => db[l] = db[l].filter(r => r.vid !== d.id));
        editing = null; save(); render();
    }
    else if (d.csv) {
        const cols = ["vehicle", ...FORMS[d.csv].map(f => f[0])];
        const rows = db[d.csv].map(r => ({ ...r, vehicle: db.vehicles.find(v => v.id === r.vid)?.name }));
        download(`mileagelab-${d.csv}.csv`, [cols.map(c => ({ odo: "odo_km", qty: "litres", price: "price_per_litre", dash: "dash_kmpl" })[c] || c), ...rows.map(r => cols.map(c => r[c]))].map(r => r.map(cell).join(",")).join("\n"));
    }
    else if ("backup" in d) download(`mileagelab-backup-${today()}.json`, JSON.stringify(db));
});

$("#app").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target, list = f.dataset.list; if (!list) return;
    const old = editing?.list === list ? db[list].find(r => r.id === editing.id) : null;
    const rec = { id: old?.id || uid(), vid: old?.vid || car()?.id };
    for (const [key, , type = "text"] of FORMS[list]) {
        const el = f.elements[key], raw = el.value.trim();
        if (type === "checkbox") rec[key] = el.checked;
        else if (type === "eco") rec[key] = raw > 0 ? toKmpl(+raw) : 0;
        else if (["number","dist","vol","price"].includes(type)) rec[key] = (+raw || 0) * (key === "year" ? 1 : factor(type));
        else rec[key] = raw;
    }
    if (list === "fuel") {
        if (!rec.total) rec.total = +(rec.qty * rec.price).toFixed(2);
        else if (!rec.qty && rec.price) rec.qty = rec.total / rec.price;
        else if (!rec.price && rec.qty) rec.price = rec.total / rec.qty;
    }
    if (old) db[list][db[list].indexOf(old)] = rec; else db[list].push(rec);
    if (list === "vehicles") db.active = rec.id;
    editing = null; save(); render();
});
$("#app").addEventListener("input", e => { const f = e.target.closest("[data-calc]"); if (f) runCalc(f); });

$("#app").addEventListener("change", e => {
    const t = e.target, key = t.dataset.set;
    if (key) {
        db.set[key] = key === "price" ? (+t.value || 0) / VF() : t.value;
        save(); render();
    } else if (t.id === "restore" && t.files[0]) {
        t.files[0].text().then(text => {
            const data = JSON.parse(text);
            if (!["vehicles","fuel","expenses","mods"].every(k => Array.isArray(data[k]))) throw 0;
            if (!confirm("Replace all current data with this backup?")) return;
            db = { ...blank(), ...data, set: { ...blank().set, ...data.set } };
            save(); render();
        }).catch(() => alert("That file is not a MileageLab backup."));
    }
});