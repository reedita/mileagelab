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

// SUPABASE CONFIGURATION

const SUPABASE_URL = "https://vzmonfaxduvhiobubpja.supabase.co";
const SUPABASE_KEY = "sb_publishable_fYEVULInfVVPWguwfw3vjA_XACgjqNJ";

if (!window.supabase) {
    document.body.textContent = "MileageLab could not load. Check your internet and reload.";
    throw new Error("Supabase library missing");
}
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
supabaseClient.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT") return setTimeout(() => leaveApp());
    if (event !== "PASSWORD_RECOVERY") return;
    setTimeout(async () => {
        const password = prompt("Type a new password (8+ characters)");
        if (!password) return;
        const { error } = await supabaseClient.auth.updateUser({ password });
        alert(error ? error.message : "Password changed.");
    });
});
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

// SIGN IN
loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        displayMessage("Please enter your email and password.", true);
        return;
    }

    const submitButton = loginForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    displayMessage("Logging in...");

    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        displayMessage("Login successful!");

        // Open MileageLab after successful authentication.
        enterApp();

    } catch (error) {
        displayMessage(error.message || "Login failed. Please try again.", true);
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
});


// SIGN UP

// SIGN UP
signupForm.addEventListener("submit", async event => {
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
        displayMessage("Your password must contain at least 8 characters.", true);
        return;
    }

    if (password !== confirmPassword) {
        displayMessage("Your passwords do not match. Please try again.", true);
        return;
    }

    const submitButton = signupForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    displayMessage("Creating your account...");

    try {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name
                }
            }
        });

        if (error) throw error;

        if (data.session) {
            displayMessage("Account created successfully!");
            enterApp();
        } else {
            displayMessage(
                "Account created! Please check your email and verify your account before logging in."
            );
            signupForm.reset();
        }

    } catch (error) {
        displayMessage(error.message || "Could not create your account.", true);
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
});



// FORGOT PASSWORD
forgotForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.getElementById("resetEmail").value.trim();

    if (!email) {
        displayMessage("Please enter your email address.", true);
        return;
    }

    try {
        displayMessage("Sending password reset email...");

        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin
        });

        if (error) throw error;

        displayMessage(
            "If an account exists with this email, a password reset link will be sent."
        );

    } catch (error) {
        displayMessage(
            error.message || "Could not send the password reset email.",
            true
        );
    }
});


/* ================= APP ================= */
const KEY = "mileagelab-v1";
const blank = () => ({ vehicles: [], fuel: [], expenses: [], mods: [], active: "",
    set: { currency: "BDT", dist: "km", vol: "L", eco: "km/L", price: 0 } });
let db = blank();
// data is loaded after login, see loadAccount()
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

/* ===== STORAGE: each account has its own copy, changes are merged ===== */
const LISTS = ["vehicles", "fuel", "expenses", "mods"];
let userId = null, queue = Promise.resolve();
const userKey = () => KEY + ":" + userId;
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// Combine two copies: newest version of each record wins, deleted stays deleted
function merge(a, b) {
    const out = { ...blank(), ...a, ...b };
    out.deleted = [...new Set([...(a.deleted || []), ...(b.deleted || [])])];
    for (const list of LISTS) {
        const byId = new Map();
        for (const r of [...(a[list] || []), ...(b[list] || [])]) {
            if (!byId.has(r.id) || (r.t || 0) >= (byId.get(r.id).t || 0)) byId.set(r.id, r);
        }
        out[list] = [...byId.values()].filter(r => !out.deleted.includes(r.id));
    }
    out.set = (b.setAt || 0) > (a.setAt || 0) ? b.set : a.set || b.set;
    out.setAt = Math.max(a.setAt || 0, b.setAt || 0);
    return out;
}
function loadAccount() {
    let data = merge({}, read(userKey()) || blank());
    const old = read(KEY);   // data saved before accounts had separate copies
    if (old && (!old.owner || old.owner === userId)) {
        data = { ...merge(old, data), pending: true };
        localStorage.setItem(userKey(), JSON.stringify(data));
        localStorage.removeItem(KEY);
    }
    return data;
}
function keepLocal() {
    if (!userId) return;
    try {
        db = merge(read(userKey()) || {}, db);
        localStorage.setItem(userKey(), JSON.stringify(db));
    } catch { alert("Could not save in this browser."); }
}
function syncNote(text) {
    let el = $("#sync");
    if (!el) {
        el = document.createElement("p");
        el.id = "sync"; el.className = "note"; el.setAttribute("role", "status");
        $("#nav").before(el);
    }
    el.textContent = text;
}
function save() {
    db.pending = true;
    keepLocal();
    cloudSave();
}
// Saves run one at a time: read the cloud, merge, then write
function cloudSave() {
    queue = queue.then(syncNow).catch(() => syncNote("Saved on this device, not yet synced."));
}
async function syncNow() {
    const id = userId;
    if (!id) return;
    const { data, error } = await supabaseClient.from("app_data").select("data").eq("user_id", id).maybeSingle();
    if (error) throw error;
    if (userId !== id) return;
    const snapshot = () => JSON.stringify([LISTS.map(l => db[l]), db.set]);
    const before = snapshot();
    db = merge(data?.data || {}, db);
    const changed = snapshot() !== before, sent = snapshot();
    const { pending, ...payload } = db;
    const result = await supabaseClient.from("app_data")
        .upsert({ user_id: id, data: payload, updated_at: new Date().toISOString() });
    if (result.error) throw result.error;
    if (userId !== id) return;
    if (snapshot() === sent) db.pending = false;
    keepLocal();
    syncNote("All changes synced.");
    if (changed) render();
}
addEventListener("online", cloudSave);
addEventListener("storage", e => {   // another tab saved something
    if (!userId || e.key !== userKey() || !e.newValue) return;
    db = merge(JSON.parse(e.newValue), db);
    render();
});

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
$("#vehicle").onchange = e => { db.active = e.target.value; editing = null; save(); render(); };
const spend = v => [...mine("fuel", v).map(r => ({ date: r.date, cat: "Fuel", amount: r.total, odo: r.odo })),
    ...mine("expenses", v).map(e => ({ date: e.date, cat: e.cat, amount: e.amount, odo: e.odo }))];
function perKm(v, from = "", to = "9999") {
    const inside = r => r.date >= from && r.date <= to;
    const fills = mine("fuel", v).filter(r => r.odo > 0 && inside(r)).sort((a, b) => a.odo - b.odo);
    if (fills.length < 2) return NaN;
    const km = fills.at(-1).odo - fills[0].odo;
    // the first fill only starts the count, so its cost is left out
    return km > 0 ? (sum(spend(v).filter(inside).map(s => s.amount)) - fills[0].total) / km : NaN;
}

/* Compare chosen vehicles over the dates they all have records for */
let chosen = null;
function compareCard() {
    if (db.vehicles.length < 2) return card("Compare vehicles", '<p class="note">Add at least two vehicles.</p>');
    const ids = chosen || db.vehicles.slice(0, 2).map(v => v.id);
    const list = db.vehicles.filter(v => ids.includes(v.id));
    const boxes = db.vehicles.map(v => `<label class="check"><input type="checkbox" data-cmp="${esc(v.id)}" ${ids.includes(v.id) ? "checked" : ""}>${esc(v.name)}</label>`).join("");
    const done = body => card("Compare vehicles", boxes + body);
    if (list.length < 2) return done('<p class="note">Tick at least two vehicles.</p>');
    const dates = list.map(v => spend(v).map(s => s.date).sort());
    if (dates.some(d => !d.length)) return done('<p class="note">Every ticked vehicle needs records.</p>');
    const from = dates.map(d => d[0]).sort().at(-1), to = dates.map(d => d.at(-1)).sort()[0];
    const days = (new Date(to) - new Date(from)) / 864e5 + 1;
    if (!(days >= 7)) return done('<p class="note">These vehicles need at least 7 days of records in the same period.</p>');
    const rows = list.map(v => {
        const segs = analyse(v).segs.filter(s => s.from >= from && s.date <= to);
        const k = sum(segs.map(s => s.km)) / sum(segs.map(s => s.l));
        const all = spend(v).filter(s => s.date >= from && s.date <= to);
        const total = sum(all.map(s => s.amount));
        return [esc(v.name), k > 0 ? eco(k) : "Not enough data", k > 0 ? num(100 / k) : "–",
            money(sum(all.filter(s => s.cat === "Fuel").map(s => s.amount))),
            money(total / days * 30.44), money(total / days * 365), money(perKm(v, from, to) * DF())];
    });
    return done(`<p class="note">Logged records only, ${from} to ${to}. Monthly and yearly figures are projections.</p>`
        + table(["Vehicle","Mileage","L/100 km","Fuel spent","Per month","Per year",`Cost/${db.set.dist}`], rows));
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
        const logged = d.source === "Logged mileage"
            ? avg(analyse().segs.filter(s => s.cond === d.cond).map(s => s.k)) : 0;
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
        const next = a.segs.length >= 3 ? avg(a.segs.slice(-3).map(s => s.k)) : NaN; // needs 3 intervals
        return `<div class="grid">
            ${stat("Actual mileage", eco(a.k), a.k ? `<span class="badge">Measured</span> ${a.confidence} confidence` : "Log two full-tank refills to measure this.")}
            ${stat("This month", total(m), `Today ${total(today())}<br>This year ${total(y)}`)}
            ${stat("Running cost", money(perKm(v) * DF()), `per ${db.set.dist}<br>Average ${money(daily)} a day, ${money(daily * 30.44)} a month, ${money(daily * 365)} a year`)}
            ${stat("Predicted next", eco(next), '<span class="badge est">Estimated</span> average of your last 3 full tanks (needs at least 3)' + (v.base ? `<br>Manufacturer: ${eco(v.base)}` : ""))}</div>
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
            ${calc("trip","Trip cost",[["km",`One-way ${d.toLowerCase()}`],["m",e,m],["p",p,price()],["way","Journey","",["One way","Round trip"]],["cond","Driving","",CONDS],["people","Passengers sharing",1],["source","Mileage to use","",["What I typed","Logged mileage"]]])}
            ${calc("tyre","Tyre size",[["ow","Original width (mm)",185],["oa","Original aspect (%)",65],["or","Original rim (inch)",15],["nw","New width (mm)",195],["na","New aspect (%)",65],["nr","New rim (inch)",15]])}</div>`;
    },
    Garage() {
        const a = car() && analyse();
        const modRows = car() ? mine("mods").map(m => {
            const b = avg(a.segs.filter(s => s.date <= m.date).map(s => s.k)), c = avg(a.segs.filter(s => s.from >= m.date).map(s => s.k));
            return [esc(m.date), esc(m.desc), eco(b), eco(c), b && c ? num((c / b - 1) * 100, 1) + "% km/L" : "Needs more data", actions("mods", m)]; }) : [];
        return form("vehicles") + compareCard() + card("Your vehicles", table(["Vehicle","Mileage","L/100 km","Spent",`Cost/${db.set.dist}`,""],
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
function runCalc(f) {
    const negative = [...f.querySelectorAll("input[type=number]")].some(i => +i.value < 0);
    f.querySelector(".out").innerHTML = negative ? "Numbers cannot be negative."
        : CALC[f.dataset.calc](Object.fromEntries(new FormData(f)));
}

function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };

function enterApp() {
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
        if (!session) return;
        userId = session.user.id;
        db = loadAccount();
        $("#welcome")?.classList.add("hidden");
        $(".auth-layout").classList.add("hidden");
        $("#app").classList.remove("hidden");
        render();
        cloudSave();
    });
}
function leaveApp() {
    if (!userId) return;
    if (!db.pending) localStorage.removeItem(userKey());   // keep only unsynced work
    userId = null; db = blank(); tab = "Dashboard"; editing = null; chosen = null;
    charts.forEach(c => c.destroy()); charts = [];
    $("#view").innerHTML = ""; $("#vehicle").innerHTML = ""; $("#sync")?.remove();
    $("#app").classList.add("hidden");
    $(".auth-layout").classList.remove("hidden");
    document.querySelectorAll(".auth-form").forEach(f => f.reset());
    showForm(loginForm);
}

// If already signed in, go straight to the app
enterApp();

$("#signOut").onclick = async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) return alert("Could not sign out: " + error.message);
    leaveApp();
};
$("#vehicle").onchange = e => { db.active = e.target.value; editing = null; save(); render(); };

$("#app").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab; editing = null; render(); }
    else if (d.edit) { editing = { list: d.edit, id: d.id }; render(); $(`[data-list="${d.edit}"]`).scrollIntoView(); }
    else if ("cancel" in d) { editing = null; render(); }
    else if (d.del && confirm(d.del === "vehicles" ? "Delete this vehicle and all its records?" : "Delete this record?")) {
        const gone = [d.id, ...(d.del === "vehicles" ? ["fuel","expenses","mods"].flatMap(l => db[l].filter(r => r.vid === d.id).map(r => r.id)) : [])];
        db.deleted = [...(db.deleted || []), ...gone];
        LISTS.forEach(l => db[l] = db[l].filter(r => !gone.includes(r.id)));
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
        if (el.required && !raw) return alert("Please fill in every required box.");
        if (key === "date" && raw > today()) return alert("The date cannot be in the future.");
        if (old && type !== "checkbox" && type !== "select" && el.value === el.defaultValue) { rec[key] = old[key]; continue; }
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
    if (list === "fuel" && !(rec.odo > 0 && rec.qty > 0 && rec.price > 0)) return alert("Enter the odometer and any two of quantity, price and total.");
    if (list === "expenses" && !(rec.amount > 0)) return alert("The amount must be more than zero.");
    rec.t = Date.now();
    if (old) db[list][db[list].indexOf(old)] = rec; else db[list].push(rec);
    if (list === "vehicles") db.active = rec.id;
    editing = null; save(); render();
});
$("#app").addEventListener("input", e => { const f = e.target.closest("[data-calc]"); if (f) runCalc(f); });

$("#app").addEventListener("change", e => {
    const t = e.target, key = t.dataset.set;
    if (t.dataset.cmp) {
        chosen = [...document.querySelectorAll("[data-cmp]:checked")].map(b => b.dataset.cmp);
        return render();
    }
    if (key) {
        db.set[key] = key === "price" ? Math.max(0, +t.value || 0) / VF() : t.value;
        db.setAt = Date.now();
        save(); render();
    } else if (t.id === "restore" && t.files[0]) {
        t.files[0].text().then(text => {
            const data = JSON.parse(text);
            const good = (r, l) => r && typeof r.id === "string" && (l === "vehicles" ? typeof r.name === "string"
                : typeof r.date === "string" && data.vehicles.some(v => v && v.id === r.vid)
                && ["odo","qty","price","total","amount"].every(k => r[k] === undefined || (Number.isFinite(r[k]) && r[k] >= 0)));
            if (!LISTS.every(l => Array.isArray(data[l]) && data[l].every(r => good(r, l)))) throw 0;
            if (!confirm("Replace all current data with this backup?")) return;
            const now = Date.now(), ids = new Map(data.vehicles.map(v => [v.id, uid()]));
            const next = { ...blank(), set: { ...blank().set, ...data.set }, setAt: now,
                deleted: [...(db.deleted || []), ...LISTS.flatMap(l => db[l].map(r => r.id))] };
            LISTS.forEach(l => next[l] = data[l].map(r => l === "vehicles"
                ? { ...r, id: ids.get(r.id), t: now } : { ...r, id: uid(), vid: ids.get(r.vid), t: now }));
            db = next;
            save(); render();
        }).catch(() => alert("That file is not a MileageLab backup."));
    }
});

/* ================= WELCOME ANIMATION ================= */
(() => {
    const box = $("#welcome"), canvas = $("#scene"), ctx = canvas.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DRIVE = 3600, END = 5200;
    let W, H, S, road, targets = [], puffs = [], start, frame, finished = false;

    // one soft puff, drawn once and reused
    const puff = document.createElement("canvas");
    puff.width = puff.height = 32;
    const p = puff.getContext("2d"), g = p.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(225,230,235,.9)"); g.addColorStop(1, "rgba(225,230,235,0)");
    p.fillStyle = g; p.fillRect(0, 0, 32, 32);

    function setup() {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        W = box.clientWidth; H = box.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        S = Math.min(W * .72 / 400, H * .2 / 110, 1.35);   // car scale
        road = H * .62;
        // sample the letters into points
        const off = document.createElement("canvas"), o = off.getContext("2d");
        off.width = W; off.height = H;
        word(o, "#fff");
        const data = o.getImageData(0, 0, off.width, off.height).data, step = W < 600 ? 4 : 6;
        targets = [];
        for (let y = 0; y < off.height; y += step)
            for (let x = 0; x < off.width; x += step)
                if (data[(y * off.width + x) * 4 + 3] > 128) targets.push({ x, y });
        targets.sort((a, b) => a.x - b.x);
        puffs = [];
    }

    function word(c, color) {
        c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = color;
        let size = Math.min(W * .14, 120, H * .16);
        c.font = `700 ${size}px "Space Grotesk", sans-serif`;
        const wide = c.measureText("MILEAGELAB").width;
        if (wide > W * .9) c.font = `700 ${size * W * .9 / wide}px "Space Grotesk", sans-serif`;
        c.fillText("MILEAGELAB", W / 2, H * .3);
    }

    const carX = t => { const k = Math.min(t / DRIVE, 1); return -220 * S + (W / 2 + 220 * S) * (1 - Math.pow(1 - k, 3)); };

    function wheel(x, angle) {
        ctx.save(); ctx.translate(x, -28);
        ctx.fillStyle = "#050607"; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
        ctx.rotate(angle);
        ctx.strokeStyle = "#AEB6BC"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7);
        for (let i = 0; i < 5; i++) { ctx.moveTo(0, 0); ctx.lineTo(19 * Math.cos(i * 1.2566), 19 * Math.sin(i * 1.2566)); }
        ctx.stroke(); ctx.restore();
    }

    function car(x, t) {
        const moving = t < DRIVE, bob = moving ? Math.sin(t / 45) * 1.2 : 0;
        ctx.save(); ctx.translate(x, road); ctx.scale(S, S);
        ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.beginPath(); ctx.ellipse(0, 4, 205, 8, 0, 0, 7); ctx.fill();
        // headlight beam
        const beam = ctx.createLinearGradient(190, 0, 390, 0);
        beam.addColorStop(0, "rgba(255,214,140,.28)"); beam.addColorStop(1, "rgba(255,214,140,0)");
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(192, -52); ctx.lineTo(390, -70); ctx.lineTo(390, 0); ctx.fill();
        ctx.translate(0, bob);
        const paint = ctx.createLinearGradient(0, -110, 0, -20);
        paint.addColorStop(0, "#59636B"); paint.addColorStop(.55, "#242A30"); paint.addColorStop(1, "#101316");
        ctx.fillStyle = paint; ctx.beginPath();
        ctx.moveTo(-196, -26); ctx.lineTo(-198, -68); ctx.lineTo(-160, -72);
        ctx.bezierCurveTo(-100, -108, -30, -118, 30, -102);
        ctx.lineTo(90, -72); ctx.bezierCurveTo(140, -68, 185, -60, 198, -46);
        ctx.lineTo(196, -24); ctx.lineTo(162, -22);
        ctx.arc(125, -28, 37, 0, Math.PI, true);
        ctx.lineTo(-88, -22);
        ctx.arc(-125, -28, 37, 0, Math.PI, true);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#FFB020"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-190, -56); ctx.bezierCurveTo(-60, -64, 80, -64, 188, -50); ctx.stroke();
        ctx.fillStyle = "#0B0E11"; ctx.beginPath();
        ctx.moveTo(-118, -76); ctx.bezierCurveTo(-70, -104, -15, -108, 28, -96); ctx.lineTo(72, -73); ctx.fill();
        ctx.fillStyle = "#FFE2A8"; ctx.fillRect(176, -55, 18, 5);
        ctx.fillStyle = "#FF4A2E"; ctx.fillRect(-197, -64, 9, 8);
        const angle = (x + 220 * S) / (30 * S);   // rolls without slipping
        wheel(-125, angle); wheel(125, angle);
        ctx.restore();
    }

    function draw(t) {
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#14181B"; ctx.fillRect(0, road, W, 1);
        ctx.fillStyle = "#3A3326";
        const x = carX(t);
        for (let i = 0; i < W; i += 90) ctx.fillRect(i, road + 16 * S, 40, 2);

        // smoke: each puff leaves the exhaust and drifts to its place in a letter
        const want = Math.floor(targets.length * Math.min(Math.max(t - 500, 0) / (DRIVE - 300), 1));
        while (puffs.length < want) {
            const to = targets[puffs.length];
            puffs.push({ to, born: t, x: x - 198 * S, y: road - 30 * S, bend: (Math.random() - .5) * 90 });
        }
        for (const q of puffs) {
            const k = Math.min((t - q.born) / 1300, 1), e = k * k * (3 - 2 * k), swirl = Math.sin(k * Math.PI) * q.bend;
            const size = (W < 600 ? 9 : 14) + Math.sin(k * Math.PI) * 26;
            ctx.globalAlpha = .18 + .32 * e;
            ctx.drawImage(puff, q.x + (q.to.x - q.x) * e + swirl - size / 2, q.y + (q.to.y - q.y) * e + swirl * .5 - size / 2, size, size);
        }
        // trailing exhaust behind the car
        if (t < DRIVE) for (let i = 1; i < 14; i++) {
            const size = (12 + i * 6) * S;
            ctx.globalAlpha = .2 * (1 - i / 14) * (1 - t / DRIVE);
            ctx.drawImage(puff, x - (198 + i * 17) * S - size / 2, road - (30 + i * 2 + Math.sin(t / 130 + i) * 5) * S - size / 2, size, size);
        }
        ctx.globalAlpha = Math.min(Math.max((t - DRIVE) / (END - DRIVE), 0), 1) * .85;
        word(ctx, "#F4F6F7");
        ctx.globalAlpha = 1;
        car(x, t);
    }

    function finish() {
        cancelAnimationFrame(frame); finished = true;
        draw(END); box.classList.add("done");
    }
    function tick(now) {
        start ??= now;
        if (now - start >= END) return finish();   // loop stops here
        draw(now - start);
        frame = requestAnimationFrame(tick);
    }
    function open(form) {
        finish(); box.classList.add("hidden");
        $(".auth-layout").classList.remove("hidden");
        showForm(form);
    }

    $("#skip").onclick = () => { finish(); $("#goSignup").focus(); };
    $("#goSignup").onclick = () => open(signupForm);
    $("#goLogin").onclick = () => open(loginForm);
    $("#toWelcome").onclick = () => { $(".auth-layout").classList.add("hidden"); box.classList.remove("hidden"); setup(); finish(); };
    addEventListener("resize", () => { if (!box.classList.contains("hidden")) { setup(); if (finished) draw(END); } });

    const font = document.fonts ? Promise.race([document.fonts.load('700 80px "Space Grotesk"'), new Promise(r => setTimeout(r, 1200))]) : Promise.resolve();
    font.catch(() => {}).then(() => {
        if (box.classList.contains("hidden")) return;
        setup();
        if (finished) draw(END);
        else if (still) finish();
        else frame = requestAnimationFrame(tick);
    });
})();