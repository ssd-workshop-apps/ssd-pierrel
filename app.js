// app.js: Pyrénées Race Training Tracker
"use strict";

// Opened without the edit link: view only. style.css then hides every element with the class edit-only.
if (!workshopData.canSave()) document.body.classList.add("view-only");

// --- Screen navigation ---
const screens = document.querySelectorAll(".screen");
const tabBtns = document.querySelectorAll(".tab-btn");

function showScreen(name) {
  screens.forEach(function (s) { s.classList.remove("active"); });
  tabBtns.forEach(function (b) { b.classList.remove("active"); });
  const target = document.getElementById("screen-" + name);
  if (target) target.classList.add("active");
  tabBtns.forEach(function (b) {
    if (b.dataset.screen === name) b.classList.add("active");
  });
  if (name === "progress") renderProgress();
}

tabBtns.forEach(function (btn) {
  btn.addEventListener("click", function () {
    showScreen(btn.dataset.screen);
  });
});

// Show home by default
showScreen("home");

// --- In-memory data ---
let plannedSessions = [];
let loggedRides = [];

// --- Data key names ---
const KEY_SESSIONS = "pyrenees-sessions-v1";
const KEY_RIDES = "pyrenees-rides-v1";

// --- Utility: format duration from decimal hours or "h:mm" string ---
function parseDuration(str) {
  // Accepts "3:45" => 3*60+45 = 225 minutes, or "225" => 225 minutes
  str = String(str).trim();
  if (str.indexOf(":") !== -1) {
    const parts = str.split(":");
    const h = parseInt(parts[0], 10) || 0;
    const m = parseInt(parts[1], 10) || 0;
    return h * 60 + m;
  }
  return parseInt(str, 10) || 0;
}

function formatDuration(minutes) {
  if (!minutes && minutes !== 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h + ":" + (m < 10 ? "0" : "") + m;
}

// --- Bike icon SVG (inline, cycling theme) ---
function makeBikeIcon(cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", cls || "bike-icon");
  // Rear wheel
  const rw = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  rw.setAttribute("cx", "5.5");
  rw.setAttribute("cy", "17");
  rw.setAttribute("r", "3");
  svg.appendChild(rw);
  // Front wheel
  const fw = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  fw.setAttribute("cx", "18.5");
  fw.setAttribute("cy", "17");
  fw.setAttribute("r", "3");
  svg.appendChild(fw);
  // Frame: rear axle up to seat and down to pedal
  const frame = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  frame.setAttribute("points", "5.5,17 9,9 14,9 18.5,17");
  svg.appendChild(frame);
  // Seat tube
  const seat = document.createElementNS("http://www.w3.org/2000/svg", "line");
  seat.setAttribute("x1", "9");
  seat.setAttribute("y1", "9");
  seat.setAttribute("x2", "11");
  seat.setAttribute("y2", "17");
  svg.appendChild(seat);
  // Seat
  const seatBar = document.createElementNS("http://www.w3.org/2000/svg", "line");
  seatBar.setAttribute("x1", "8");
  seatBar.setAttribute("y1", "9");
  seatBar.setAttribute("x2", "12");
  seatBar.setAttribute("y2", "9");
  svg.appendChild(seatBar);
  // Handlebar
  const hb = document.createElementNS("http://www.w3.org/2000/svg", "line");
  hb.setAttribute("x1", "14");
  hb.setAttribute("y1", "7");
  hb.setAttribute("x2", "16");
  hb.setAttribute("y2", "9");
  svg.appendChild(hb);
  // Pedal crank circle
  const pedal = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  pedal.setAttribute("cx", "11");
  pedal.setAttribute("cy", "17");
  pedal.setAttribute("r", "1.2");
  svg.appendChild(pedal);
  return svg;
}

// Inject bike icons into navigation tab buttons
document.querySelectorAll(".tab-bike-icon").forEach(function (span) {
  span.appendChild(makeBikeIcon("tab-bike-svg"));
});

// --- Generate unique id ---
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// --- Get current week bounds (Mon-Sun) ---
function getWeekBounds() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((day + 6) % 7));
  mon.setHours(0, 0, 0, 0);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  sun.setHours(23, 59, 59, 999);
  return { mon: mon, sun: sun };
}

// --- Home screen ---
const weekSessionsList = document.getElementById("week-sessions");
const weekSessionsEmpty = document.getElementById("week-sessions-empty");
const recentRidesList = document.getElementById("recent-rides");
const recentRidesEmpty = document.getElementById("recent-rides-empty");
const homeStatus = document.getElementById("home-status");

function renderHome() {
  const { mon, sun } = getWeekBounds();
  const weekSessions = plannedSessions.filter(function (s) {
    const d = new Date(s.date + "T00:00:00");
    if (d >= mon && d <= sun) return true;
    // Recurring sessions: show if the weekday matches any day in the current week
    // and the original date is before or within this week
    if (s.recurring && d < mon) {
      // Every week has all 7 days, so a recurring session always appears this week
      return true;
    }
    return false;
  });
  weekSessionsList.innerHTML = "";
  if (weekSessions.length === 0) {
    weekSessionsEmpty.style.display = "";
  } else {
    weekSessionsEmpty.style.display = "none";
    weekSessions.forEach(function (s) {
      weekSessionsList.appendChild(buildSessionItem(s, false));
    });
  }

  const recent = loggedRides.slice().sort(function (a, b) {
    return b.date.localeCompare(a.date);
  }).slice(0, 5);
  recentRidesList.innerHTML = "";
  if (recent.length === 0) {
    recentRidesEmpty.style.display = "";
  } else {
    recentRidesEmpty.style.display = "none";
    recent.forEach(function (r) {
      recentRidesList.appendChild(buildRideItem(r, false));
    });
  }
}

// --- Plan a session screen ---
const planForm = document.getElementById("plan-form");
const planDate = document.getElementById("plan-date");
const planType = document.getElementById("plan-type");
const planDistance = document.getElementById("plan-distance");
const planElevation = document.getElementById("plan-elevation");
const planNotes = document.getElementById("plan-notes");
const planRecurring = document.getElementById("plan-recurring");
const planStatus = document.getElementById("plan-status");
const plannedSessionsList = document.getElementById("planned-sessions-list");
const plannedSessionsEmpty = document.getElementById("planned-sessions-empty");

function buildSessionItem(session, withDelete) {
  const li = document.createElement("li");
  li.className = "session-item";

  const header = document.createElement("div");
  header.className = "session-item-header";

  const info = document.createElement("div");
  info.className = "session-item-info";

  const dateEl = document.createElement("div");
  dateEl.className = "session-date";
  dateEl.textContent = session.date;

  const typeWrap = document.createElement("span");
  typeWrap.className = "session-type-with-icon";
  typeWrap.appendChild(makeBikeIcon("bike-icon"));
  const badge = document.createElement("span");
  badge.className = "session-type-badge";
  badge.textContent = session.type;
  typeWrap.appendChild(badge);

  const meta = document.createElement("div");
  meta.className = "session-meta";
  const parts = [];
  if (session.targetDistance) parts.push(session.targetDistance + " km");
  if (session.targetElevation) parts.push(session.targetElevation + " m gain");
  meta.textContent = parts.join(" · ");

  info.appendChild(dateEl);
  info.appendChild(typeWrap);
  if (session.recurring) {
    const recBadge = document.createElement("span");
    recBadge.className = "session-recurring-badge";
    recBadge.textContent = "Recurring";
    info.appendChild(recBadge);
  }
  info.appendChild(meta);
  header.appendChild(info);
  li.appendChild(header);

  if (session.notes) {
    const notes = document.createElement("div");
    notes.className = "session-notes";
    notes.textContent = session.notes;
    li.appendChild(notes);
  }

  if (withDelete) {
    const actions = document.createElement("div");
    actions.className = "list-actions edit-only";
    const delBtn = document.createElement("button");
    delBtn.className = "danger-btn";
    delBtn.type = "button";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", function () {
      deleteSession(session.id);
    });
    actions.appendChild(delBtn);
    li.appendChild(actions);
  }

  return li;
}

function renderPlannedSessions() {
  plannedSessionsList.innerHTML = "";
  if (plannedSessions.length === 0) {
    plannedSessionsEmpty.style.display = "";
  } else {
    plannedSessionsEmpty.style.display = "none";
    const sorted = plannedSessions.slice().sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
    sorted.forEach(function (s) {
      plannedSessionsList.appendChild(buildSessionItem(s, true));
    });
  }
}

planForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  const dateVal = planDate.value.trim();
  if (!dateVal) {
    planStatus.textContent = "Please pick a date.";
    return;
  }
  const session = {
    id: makeId(),
    date: dateVal,
    type: planType.value,
    targetDistance: planDistance.value ? parseFloat(planDistance.value) : null,
    targetElevation: planElevation.value ? parseInt(planElevation.value, 10) : null,
    notes: planNotes.value.trim(),
    recurring: planRecurring.checked
  };
  plannedSessions.push(session);
  planStatus.textContent = "Saving...";
  try {
    await workshopData.set(KEY_SESSIONS, plannedSessions);
    planStatus.textContent = "Session saved.";
    planForm.reset();
    renderPlannedSessions();
    renderHome();
  } catch (err) {
    plannedSessions.pop();
    planStatus.textContent = err.message;
  }
});

async function deleteSession(id) {
  const idx = plannedSessions.findIndex(function (s) { return s.id === id; });
  if (idx === -1) return;
  const removed = plannedSessions.splice(idx, 1)[0];
  planStatus.textContent = "Deleting...";
  try {
    await workshopData.set(KEY_SESSIONS, plannedSessions);
    planStatus.textContent = "Session deleted.";
    renderPlannedSessions();
    renderHome();
  } catch (err) {
    plannedSessions.splice(idx, 0, removed);
    planStatus.textContent = err.message;
  }
}

// --- Log a ride screen ---
const logForm = document.getElementById("log-form");
const logDate = document.getElementById("log-date");
const logDistance = document.getElementById("log-distance");
const logDuration = document.getElementById("log-duration");
const logElevation = document.getElementById("log-elevation");
const segmentsContainer = document.getElementById("segments-container");
const addSegmentBtn = document.getElementById("add-segment-btn");
const logStatus = document.getElementById("log-status");
const loggedRidesList = document.getElementById("logged-rides-list");
const loggedRidesEmpty = document.getElementById("logged-rides-empty");

let segmentCount = 0;

function addSegmentFormRow() {
  segmentCount++;
  const idx = segmentCount;
  const row = document.createElement("div");
  row.className = "segment-form-row";
  row.dataset.segIdx = idx;

  const nameRow = document.createElement("div");
  nameRow.className = "field-row";
  const nameLbl = document.createElement("label");
  nameLbl.textContent = "Segment name";
  nameLbl.htmlFor = "seg-name-" + idx;
  const nameInp = document.createElement("input");
  nameInp.type = "text";
  nameInp.id = "seg-name-" + idx;
  nameInp.placeholder = "e.g. Col du Tourmalet";
  nameRow.appendChild(nameLbl);
  nameRow.appendChild(nameInp);
  row.appendChild(nameRow);

  const fields = document.createElement("div");
  fields.className = "segment-form-fields";

  const distRow = document.createElement("div");
  distRow.className = "field-row";
  const distLbl = document.createElement("label");
  distLbl.textContent = "Distance (km)";
  distLbl.htmlFor = "seg-dist-" + idx;
  const distInp = document.createElement("input");
  distInp.type = "number";
  distInp.id = "seg-dist-" + idx;
  distInp.min = "0";
  distInp.step = "0.1";
  distInp.placeholder = "e.g. 19";
  distRow.appendChild(distLbl);
  distRow.appendChild(distInp);
  fields.appendChild(distRow);

  const elevRow = document.createElement("div");
  elevRow.className = "field-row";
  const elevLbl = document.createElement("label");
  elevLbl.textContent = "Elevation gain (m)";
  elevLbl.htmlFor = "seg-elev-" + idx;
  const elevInp = document.createElement("input");
  elevInp.type = "number";
  elevInp.id = "seg-elev-" + idx;
  elevInp.min = "0";
  elevInp.step = "1";
  elevInp.placeholder = "e.g. 1404";
  elevRow.appendChild(elevLbl);
  elevRow.appendChild(elevInp);
  fields.appendChild(elevRow);

  row.appendChild(fields);

  const timeRow = document.createElement("div");
  timeRow.className = "field-row";
  const timeLbl = document.createElement("label");
  timeLbl.textContent = "Elapsed time (h:mm)";
  timeLbl.htmlFor = "seg-time-" + idx;
  const timeInp = document.createElement("input");
  timeInp.type = "text";
  timeInp.id = "seg-time-" + idx;
  timeInp.placeholder = "e.g. 1:28";
  timeRow.appendChild(timeLbl);
  timeRow.appendChild(timeInp);
  row.appendChild(timeRow);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "segment-form-remove";
  removeBtn.textContent = "Remove segment";
  removeBtn.addEventListener("click", function () {
    row.remove();
  });
  row.appendChild(removeBtn);

  segmentsContainer.appendChild(row);
}

addSegmentBtn.addEventListener("click", function () {
  addSegmentFormRow();
});

function readSegmentsFromForm() {
  const rows = segmentsContainer.querySelectorAll(".segment-form-row");
  const segs = [];
  rows.forEach(function (row) {
    const idx = row.dataset.segIdx;
    const nameEl = document.getElementById("seg-name-" + idx);
    const distEl = document.getElementById("seg-dist-" + idx);
    const elevEl = document.getElementById("seg-elev-" + idx);
    const timeEl = document.getElementById("seg-time-" + idx);
    const name = nameEl ? nameEl.value.trim() : "";
    if (!name) return;
    const dist = distEl && distEl.value ? parseFloat(distEl.value) : null;
    const elev = elevEl && elevEl.value ? parseInt(elevEl.value, 10) : null;
    const time = timeEl && timeEl.value.trim() ? timeEl.value.trim() : null;
    segs.push({ name: name, distance: dist, elevation: elev, time: time });
  });
  return segs;
}

// Draw elevation profile on a canvas element given segments array
function drawElevationProfile(canvas, segments) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (!segments || segments.length === 0) return;

  // Build points: cumulative distance vs cumulative elevation
  const points = [{ x: 0, y: 0 }];
  let cumDist = 0;
  let cumElev = 0;
  segments.forEach(function (seg) {
    cumDist += (seg.distance || 0);
    cumElev += (seg.elevation || 0);
    points.push({ x: cumDist, y: cumElev });
  });

  if (cumDist === 0) return;

  const padX = 4;
  const padY = 8;
  const usableW = W - padX * 2;
  const usableH = H - padY * 2;

  function mapX(x) { return padX + (x / cumDist) * usableW; }
  function mapY(y) { return H - padY - (y / (cumElev || 1)) * usableH; }

  // Draw colour-coded slope segments
  for (let i = 1; i < points.length; i++) {
    const seg = segments[i - 1];
    const dist = seg.distance || 0;
    const elev = seg.elevation || 0;
    let grade = 0;
    if (dist > 0) {
      grade = (elev / (dist * 1000)) * 100;
    }
    let colour;
    if (grade >= 10) {
      colour = "#c0001a";
    } else if (grade >= 5) {
      colour = "#b95000";
    } else {
      colour = "#1a7a3a";
    }

    const x1 = mapX(points[i - 1].x);
    const y1 = mapY(points[i - 1].y);
    const x2 = mapX(points[i].x);
    const y2 = mapY(points[i].y);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // Fill area under
    ctx.beginPath();
    ctx.moveTo(x1, H - padY);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2, H - padY);
    ctx.closePath();
    ctx.fillStyle = colour + "30";
    ctx.fill();
  }
}

function buildRideItem(ride, withDelete) {
  const li = document.createElement("li");
  li.className = "ride-item";

  const header = document.createElement("div");
  header.className = "ride-item-header";

  const info = document.createElement("div");
  info.className = "ride-item-info";

  const rideIconWrap = document.createElement("div");
  rideIconWrap.className = "session-type-with-icon";
  rideIconWrap.appendChild(makeBikeIcon("bike-icon"));
  const dateEl = document.createElement("span");
  dateEl.className = "ride-date";
  dateEl.textContent = ride.date;
  rideIconWrap.appendChild(dateEl);
  info.appendChild(rideIconWrap);

  const meta = document.createElement("div");
  meta.className = "ride-meta";
  const mp = [];
  if (ride.distance) mp.push(ride.distance + " km");
  if (ride.duration) mp.push(formatDuration(ride.duration));
  if (ride.elevation) mp.push(ride.elevation + " m");
  meta.textContent = mp.join(" · ");
  info.appendChild(meta);

  header.appendChild(info);
  li.appendChild(header);

  if (ride.segments && ride.segments.length > 0) {
    // Draw elevation profile
    const wrap = document.createElement("div");
    wrap.className = "elevation-profile-wrap";
    const cv = document.createElement("canvas");
    cv.className = "elevation-profile";
    cv.width = 560;
    cv.height = 80;
    cv.setAttribute("aria-label", "Elevation profile for ride on " + ride.date);
    wrap.appendChild(cv);

    // Legend
    const legend = document.createElement("div");
    legend.className = "slope-legend";
    const items = [
      { cls: "slope-dot-green", label: "easy (<5%)" },
      { cls: "slope-dot-orange", label: "moderate (5–10%)" },
      { cls: "slope-dot-red", label: "steep (>10%)" }
    ];
    items.forEach(function (item) {
      const span = document.createElement("span");
      const dot = document.createElement("span");
      dot.className = "slope-dot " + item.cls;
      span.appendChild(dot);
      span.appendChild(document.createTextNode(item.label));
      legend.appendChild(span);
    });
    wrap.appendChild(legend);
    li.appendChild(wrap);

    // Draw after appending so canvas has layout
    setTimeout(function () { drawElevationProfile(cv, ride.segments); }, 0);

    // Segments list
    ride.segments.forEach(function (seg) {
      const se = document.createElement("div");
      se.className = "segment-entry";
      const sh = document.createElement("div");
      sh.className = "segment-entry-header";
      const sn = document.createElement("span");
      sn.className = "segment-name";
      sn.textContent = seg.name;
      const sm = document.createElement("span");
      sm.className = "segment-meta";
      const sp = [];
      if (seg.distance) sp.push(seg.distance + " km");
      if (seg.elevation) sp.push(seg.elevation + " m");
      if (seg.time) sp.push(seg.time);
      sm.textContent = sp.join(" · ");
      sh.appendChild(sn);
      sh.appendChild(sm);
      se.appendChild(sh);
      li.appendChild(se);
    });
  }

  if (withDelete) {
    const actions = document.createElement("div");
    actions.className = "list-actions edit-only";
    const delBtn = document.createElement("button");
    delBtn.className = "danger-btn";
    delBtn.type = "button";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", function () {
      deleteRide(ride.id);
    });
    actions.appendChild(delBtn);
    li.appendChild(actions);
  }

  return li;
}

function renderLoggedRides() {
  loggedRidesList.innerHTML = "";
  if (loggedRides.length === 0) {
    loggedRidesEmpty.style.display = "";
  } else {
    loggedRidesEmpty.style.display = "none";
    const sorted = loggedRides.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    });
    sorted.forEach(function (r) {
      loggedRidesList.appendChild(buildRideItem(r, true));
    });
  }
}

logForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  const dateVal = logDate.value.trim();
  const distVal = logDistance.value.trim();
  const durVal = logDuration.value.trim();
  const elevVal = logElevation.value.trim();
  if (!dateVal || !distVal || !durVal || !elevVal) {
    logStatus.textContent = "Please fill in all required fields.";
    return;
  }
  const segments = readSegmentsFromForm();
  const ride = {
    id: makeId(),
    date: dateVal,
    distance: parseFloat(distVal),
    duration: parseDuration(durVal),
    elevation: parseInt(elevVal, 10),
    segments: segments
  };
  loggedRides.push(ride);
  logStatus.textContent = "Saving...";
  try {
    await workshopData.set(KEY_RIDES, loggedRides);
    logStatus.textContent = "Ride saved.";
    logForm.reset();
    segmentsContainer.innerHTML = "";
    segmentCount = 0;
    renderLoggedRides();
    renderHome();
  } catch (err) {
    loggedRides.pop();
    logStatus.textContent = err.message;
  }
});

async function deleteRide(id) {
  const idx = loggedRides.findIndex(function (r) { return r.id === id; });
  if (idx === -1) return;
  const removed = loggedRides.splice(idx, 1)[0];
  logStatus.textContent = "Deleting...";
  try {
    await workshopData.set(KEY_RIDES, loggedRides);
    logStatus.textContent = "Ride deleted.";
    renderLoggedRides();
    renderHome();
  } catch (err) {
    loggedRides.splice(idx, 0, removed);
    logStatus.textContent = err.message;
  }
}

// --- Progress and segments screen ---
const chartDistance = document.getElementById("chart-distance");
const chartDistanceEmpty = document.getElementById("chart-distance-empty");
const chartElevation = document.getElementById("chart-elevation");
const chartElevationEmpty = document.getElementById("chart-elevation-empty");
const chartDuration = document.getElementById("chart-duration");
const chartDurationEmpty = document.getElementById("chart-duration-empty");
const segmentSelect = document.getElementById("segment-select");
const segmentTimesContainer = document.getElementById("segment-times-container");
const segmentTimesEmpty = document.getElementById("segment-times-empty");

function drawBarChart(canvas, labels, values, unit, colour) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!values || values.length === 0) return;

  const maxVal = Math.max.apply(null, values) || 1;
  const padLeft = 36;
  const padRight = 8;
  const padTop = 10;
  const padBottom = 28;
  const usableW = W - padLeft - padRight;
  const usableH = H - padTop - padBottom;
  const barW = Math.max(4, Math.floor(usableW / values.length) - 4);

  // Axis
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--border").trim() || "#d0d0dc";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, H - padBottom);
  ctx.lineTo(W - padRight, H - padBottom);
  ctx.stroke();

  // Y labels
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim() || "#5c5c66";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.round(maxVal)), padLeft - 4, padTop + 2);
  ctx.fillText("0", padLeft - 4, H - padBottom);

  // Bars
  values.forEach(function (val, i) {
    const barH = usableH * (val / maxVal);
    const x = padLeft + (usableW / values.length) * i + (usableW / values.length - barW) / 2;
    const y = H - padBottom - barH;
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, barW, barH);

    // Bike icon marker at the top of each bar
    const mx = x + barW / 2;
    const my = y - 10;
    const r = 4;
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Rear wheel
    ctx.beginPath();
    ctx.arc(mx - r, my + r * 0.5, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    // Front wheel
    ctx.beginPath();
    ctx.arc(mx + r, my + r * 0.5, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    // Frame
    ctx.beginPath();
    ctx.moveTo(mx - r, my + r * 0.5);
    ctx.lineTo(mx - r * 0.3, my - r * 0.5);
    ctx.lineTo(mx + r * 0.3, my - r * 0.5);
    ctx.lineTo(mx + r, my + r * 0.5);
    ctx.stroke();
    // Seat tube
    ctx.beginPath();
    ctx.moveTo(mx - r * 0.3, my - r * 0.5);
    ctx.lineTo(mx, my + r * 0.5);
    ctx.stroke();
    ctx.restore();

    // X label (date short)
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim() || "#a5a5b0";
    ctx.font = "9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const lbl = labels[i] ? labels[i].slice(5) : ""; // MM-DD
    ctx.fillText(lbl, x + barW / 2, H - padBottom + 4);
  });
}

function collectSegmentNames() {
  const names = new Set();
  loggedRides.forEach(function (ride) {
    if (ride.segments) {
      ride.segments.forEach(function (seg) {
        if (seg.name) names.add(seg.name);
      });
    }
  });
  return Array.from(names).sort();
}

function renderSegmentTimes(name) {
  segmentTimesContainer.innerHTML = "";
  if (!name) {
    segmentTimesEmpty.style.display = "";
    return;
  }
  const entries = [];
  loggedRides.forEach(function (ride) {
    if (ride.segments) {
      ride.segments.forEach(function (seg) {
        if (seg.name === name && seg.time) {
          entries.push({ date: ride.date, time: seg.time, minutes: parseDuration(seg.time) });
        }
      });
    }
  });
  if (entries.length === 0) {
    segmentTimesEmpty.style.display = "";
    return;
  }
  segmentTimesEmpty.style.display = "none";
  entries.sort(function (a, b) { return a.date.localeCompare(b.date); });
  const best = Math.min.apply(null, entries.map(function (e) { return e.minutes; }));
  const list = document.createElement("div");
  list.className = "segment-times-list";
  entries.forEach(function (entry) {
    const row = document.createElement("div");
    row.className = "segment-time-row";
    const dateEl = document.createElement("span");
    dateEl.className = "segment-time-date";
    dateEl.textContent = entry.date;
    const timeEl = document.createElement("span");
    timeEl.className = "segment-time-val" + (entry.minutes === best ? " best-time" : "");
    timeEl.textContent = entry.time + (entry.minutes === best ? " ★ best" : "");
    row.appendChild(dateEl);
    row.appendChild(timeEl);
    list.appendChild(row);
  });
  segmentTimesContainer.appendChild(list);
}

function renderProgress() {
  const sorted = loggedRides.slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
  const labels = sorted.map(function (r) { return r.date; });
  const distances = sorted.map(function (r) { return r.distance || 0; });
  const elevations = sorted.map(function (r) { return r.elevation || 0; });
  const durations = sorted.map(function (r) { return r.duration || 0; });

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#2f5bd3";
  const green = getComputedStyle(document.documentElement).getPropertyValue("--green").trim() || "#1a7a3a";
  const orange = getComputedStyle(document.documentElement).getPropertyValue("--orange").trim() || "#b95000";

  if (sorted.length === 0) {
    chartDistanceEmpty.style.display = "";
    chartElevationEmpty.style.display = "";
    chartDurationEmpty.style.display = "";
    chartDistance.style.display = "none";
    chartElevation.style.display = "none";
    chartDuration.style.display = "none";
  } else {
    chartDistanceEmpty.style.display = "none";
    chartElevationEmpty.style.display = "none";
    chartDurationEmpty.style.display = "none";
    chartDistance.style.display = "";
    chartElevation.style.display = "";
    chartDuration.style.display = "";
    drawBarChart(chartDistance, labels, distances, "km", accent);
    drawBarChart(chartElevation, labels, elevations, "m", green);
    drawBarChart(chartDuration, labels, durations, "min", orange);
  }

  // Segment select
  const names = collectSegmentNames();
  const prev = segmentSelect.value;
  while (segmentSelect.options.length > 1) segmentSelect.remove(1);
  names.forEach(function (n) {
    const opt = document.createElement("option");
    opt.value = n;
    opt.textContent = n;
    segmentSelect.appendChild(opt);
  });
  if (prev && names.indexOf(prev) !== -1) {
    segmentSelect.value = prev;
    renderSegmentTimes(prev);
  } else {
    segmentSelect.value = "";
    renderSegmentTimes("");
  }
}

segmentSelect.addEventListener("change", function () {
  renderSegmentTimes(segmentSelect.value);
});

// --- Load data ---
async function loadAll() {
  homeStatus.textContent = "Loading…";
  try {
    const sessions = await workshopData.get(KEY_SESSIONS);
    plannedSessions = Array.isArray(sessions) ? sessions : [];
  } catch (err) {
    homeStatus.textContent = err.message;
  }
  try {
    const rides = await workshopData.get(KEY_RIDES);
    loggedRides = Array.isArray(rides) ? rides : [];
  } catch (err) {
    homeStatus.textContent = err.message;
  }
  homeStatus.textContent = "";
  renderHome();
  renderPlannedSessions();
  renderLoggedRides();
}

loadAll();
