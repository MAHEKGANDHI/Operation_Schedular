import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartPulse,
  ListFilter,
  Loader2,
  Move,
  PlayCircle,
  PauseCircle,
  Plus,
  Search,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import "./OperationScheduler.css";

// Constants & utilities (same as before) ...
const DAY_START_MIN = 6 * 60;
const DAY_END_MIN = 22 * 60;
const TOTAL_MIN = DAY_END_MIN - DAY_START_MIN;
const STATUSES = [
  "Scheduled",
  "In Prep",
  "In Progress",
  "Paused",
  "Completed",
  "Cancelled",
];
const PRIORITIES = ["Elective", "Urgent", "Emergency"];

function fmtTime(minsFromMidnight) {
  const h = Math.floor(minsFromMidnight / 60);
  const m = minsFromMidnight % 60;
  const hh = ((h + 11) % 12) + 1;
  const ampm = h >= 12 ? "PM" : "AM";
  return `${hh}:${m.toString().padStart(2, "0")} ${ampm}`;
}
function toPct(minsFromStart) {
  return (minsFromStart / TOTAL_MIN) * 100;
}
function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
function nowMins() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
function uid() {
  return Math.random().toString(36).slice(2, 9);
}
function hasOverlap(cases, edited) {
  return cases.some((c) => {
    if (c.id === edited.id) return false;
    if (c.roomId !== edited.roomId) return false;
    const latestStart = Math.max(c.startMin, edited.startMin);
    const earliestEnd = Math.min(c.endMin, edited.endMin);
    return latestStart < earliestEnd;
  });
}
const ROOMS = [
  { id: "or1", name: "OR-1", specialty: "Cardio" },
  { id: "or2", name: "OR-2", specialty: "Neuro" },
  { id: "or3", name: "OR-3", specialty: "Ortho" },
  { id: "or4", name: "OR-4", specialty: "General" },
];
function seedCases() {
  return [
    {
      id: uid(),
      patient: "John Patel",
      procedure: "CABG x3",
      surgeon: "Dr. A. Mehra",
      anesthetist: "Dr. K. Rao",
      roomId: "or1",
      startMin: 7 * 60 + 30,
      endMin: 10 * 60,
      status: "Scheduled",
      priority: "Urgent",
      notes: "HX: HTN, DM2",
    },
    {
      id: uid(),
      patient: "Riya Shah",
      procedure: "Lumbar Decompression L4-L5",
      surgeon: "Dr. S. Iyer",
      anesthetist: "Dr. P. Kulkarni",
      roomId: "or2",
      startMin: 8 * 60,
      endMin: 9 * 60 + 45,
      status: "In Prep",
      priority: "Elective",
    },
    {
      id: uid(),
      patient: "Aarav Singh",
      procedure: "Total Knee Replacement",
      surgeon: "Dr. V. Nanda",
      anesthetist: "Dr. M. Bose",
      roomId: "or3",
      startMin: 9 * 60 + 15,
      endMin: 11 * 60 + 15,
      status: "Scheduled",
      priority: "Elective",
    },
    {
      id: uid(),
      patient: "Meera Joshi",
      procedure: "Laparoscopic Cholecystectomy",
      surgeon: "Dr. R. Desai",
      anesthetist: "Dr. T. Menon",
      roomId: "or4",
      startMin: 12 * 60 + 30,
      endMin: 13 * 60 + 45,
      status: "Scheduled",
      priority: "Elective",
    },
  ];
}

// UI primitives with styling classes
const Btn = ({ children, className = "", onClick, type = "button", variant = "primary", disabled }) => {
  const baseCls =
    "px-3 py-2 rounded-2xl text-sm font-medium transition active:scale-[.99] border cursor-pointer";
  const variants = {
    primary: "bg-black text-white border-black hover:bg-zinc-800",
    ghost: "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100",
    danger: "bg-red-600 text-white border-red-600 hover:bg-red-700",
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseCls} ${variants[variant] || variants.primary} ${
        disabled ? "opacity-50 cursor-not-allowed" : ""
      } ${className}`}
    >
      {children}
    </button>
  );
};
const Input = ({ value, onChange, placeholder, className = "", type = "text" }) => (
  <input
    type={type}
    value={value}
    onChange={(e) => onChange && onChange(e.target.value)}
    placeholder={placeholder}
    className={`w-full px-3 py-2 rounded-xl border border-zinc-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-black ${className}`}
  />
);
const Badge = ({ children, color = "zinc", className = "" }) => {
  const colorClasses = {
    green: "bg-green-50 text-green-700 border-green-200",
    red: "bg-red-50 text-red-700 border-red-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    zinc: "bg-zinc-50 text-zinc-700 border-zinc-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium border ${
        colorClasses[color] || colorClasses.zinc
      } ${className}`}
    >
      {children}
    </span>
  );
};
function Modal({ open, onClose, children, title }) {
  if (!open) return null;
  return (
    <div className="modal-overlay">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-content">
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
function StatCard({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div>
        <p>{label}</p>
        <div className="value">{value}</div>
      </div>
      <div className="icon">{icon}</div>
    </div>
  );
}
function CaseForm({ value, onSave, onCancel, conflict, onChangeConflict, rooms }) {
  const [form, setForm] = useState({ ...value });
  useEffect(() => setForm({ ...value }), [value]);
  function setField(key, v) {
    if (onChangeConflict) onChangeConflict(null);
    setForm((f) => ({ ...f, [key]: v }));
  }
  function parseTimeToMin(t) {
    const [hh, mm] = t.split(":").map(Number);
    return hh * 60 + mm;
  }
  return (
    <div className="form-container">
      {conflict && (
        <div className="alert alert-warn">
          <AlertTriangle /> {conflict}
        </div>
      )}
      <div className="form-grid">
        <div>
          <label>Patient</label>
          <Input value={form.patient} onChange={(v) => setField("patient", v)} />
        </div>
        <div>
          <label>Procedure</label>
          <Input value={form.procedure} onChange={(v) => setField("procedure", v)} />
        </div>
        <div>
          <label>Surgeon</label>
          <Input value={form.surgeon} onChange={(v) => setField("surgeon", v)} />
        </div>
        <div>
          <label>Anesthetist</label>
          <Input value={form.anesthetist} onChange={(v) => setField("anesthetist", v)} />
        </div>
      </div>
      <div className="form-grid-3">
        <div>
          <label>Room</label>
          <select value={form.roomId} onChange={(e) => setField("roomId", e.target.value)} className="form-select">
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Start</label>
          <input
            type="time"
            value={`${String(Math.floor(form.startMin / 60)).padStart(2, "0")}:${String(form.startMin % 60).padStart(2, "0")}`}
            onChange={(e) => {
              const v = parseTimeToMin(e.target.value);
              setField("startMin", clamp(v, DAY_START_MIN, form.endMin - 15));
            }}
            className="form-input"
          />
        </div>
        <div>
          <label>End</label>
          <input
            type="time"
            value={`${String(Math.floor(form.endMin / 60)).padStart(2, "0")}:${String(form.endMin % 60).padStart(2, "0")}`}
            onChange={(e) => {
              const v = parseTimeToMin(e.target.value);
              setField("endMin", clamp(v, form.startMin + 15, DAY_END_MIN));
            }}
            className="form-input"
          />
        </div>
      </div>
      <div className="form-grid-3">
        <div>
          <label>Status</label>
          <select value={form.status} onChange={(e) => setField("status", e.target.value)} className="form-select">
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Priority</label>
          <select value={form.priority} onChange={(e) => setField("priority", e.target.value)} className="form-select">
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Notes</label>
          <Input value={form.notes || ""} onChange={(v) => setField("notes", v)} />
        </div>
      </div>
      <div className="form-buttons">
        <Btn variant="ghost" onClick={onCancel}>
          Cancel
        </Btn>
        <div className="buttons-right">
          <Btn variant="danger" onClick={() => onSave({ ...form, status: "Cancelled" })}>
            Cancel Case
          </Btn>
          <Btn onClick={() => onSave(form)}>Save Changes</Btn>
        </div>
      </div>
    </div>
  );
}

export default function OperationScheduler() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rooms] = useState(ROOMS);
  const [cases, setCases] = useState(seedCases);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [liveConnected, setLiveConnected] = useState(true);
  const [log, setLog] = useState([]);
  const [dragging, setDragging] = useState(null);
  const gridRef = useRef(null);
  const [editing, setEditing] = useState(null);
  const [conflict, setConflict] = useState(null);

  const filtered = useMemo(() => {
    return cases.filter((c) => {
      const matchQ = `${c.patient} ${c.procedure} ${c.surgeon}`.toLowerCase().includes(query.toLowerCase());
      const matchS = statusFilter === "All" ? true : c.status === statusFilter;
      const matchP = priorityFilter === "All" ? true : c.priority === priorityFilter;
      return matchQ && matchS && matchP;
    });
  }, [cases, query, statusFilter, priorityFilter]);

  const utilizationData = useMemo(() => {
    const perHour = {};
    for (let h = 6; h <= 21; h++) perHour[h] = 0;
    cases.forEach((c) => {
      let startH = Math.max(6, Math.floor(c.startMin / 60));
      let endH = Math.min(21, Math.ceil(c.endMin / 60));
      for (let h = startH; h <= endH; h++) {
        const slotStart = Math.max(c.startMin, h * 60);
        const slotEnd = Math.min(c.endMin, (h + 1) * 60);
        const mins = Math.max(0, slotEnd - slotStart);
        perHour[h] += mins;
      }
    });
    const maxCapacity = rooms.length * 60; // per hour
    return Object.keys(perHour).map((h) => ({
      hour: `${(+h % 12) || 12}${+h >= 12 ? "PM" : "AM"}`,
      utilization: Math.round((perHour[h] / maxCapacity) * 100),
    }));
  }, [cases, rooms.length]);

  useEffect(() => {
    if (!liveConnected) return;
    const id = setInterval(() => {
      setCases((prev) => {
        if (prev.length === 0) return prev;
        const idx = Math.floor(Math.random() * prev.length);
        const target = { ...prev[idx] };
        const next = [...prev];
        const action = Math.random();
        if (action < 0.6) {
          const order = ["Scheduled", "In Prep", "In Progress", "Paused", "In Progress", "Completed"];
          const currentIndex = order.indexOf(target.status);
          const newStatus = order[Math.min(order.length - 1, currentIndex + 1)] || "Completed";
          target.status = newStatus;
          next[idx] = target;
          pushLog(`${target.patient} → ${newStatus}`, newStatus === "Completed" ? "ok" : undefined);
        } else {
          const delta = Math.random() < 0.5 ? -5 : 5;
          target.startMin = clamp(target.startMin + delta, DAY_START_MIN, DAY_END_MIN - 15);
          target.endMin = clamp(target.endMin + delta, target.startMin + 15, DAY_END_MIN);
          if (!hasOverlap(prev, target)) {
            next[idx] = target;
            pushLog(`Rescheduled ${target.patient} by ${delta} min`);
          }
        }
        return next;
      });
    }, 6000);
    return () => clearInterval(id);
  }, [liveConnected]);

  function pushLog(text, tone) {
    setLog((l) => [{ id: uid(), ts: new Date(), text, tone }, ...l].slice(0, 40));
  }

function addCase(roomId) {
  // Prepare a blank case object (with only required fields)
  const now = clamp(nowMins(), DAY_START_MIN, DAY_END_MIN - 60);
  setEditing({
    id: uid(),
    patient: "",
    procedure: "",
    surgeon: "",
    anesthetist: "",
    roomId: roomId || rooms[0].id,
    startMin: now,
    endMin: now + 60,
    status: "Scheduled",
    priority: "Elective",
    notes: "",
    isNew: true  // mark as new
  });
  setConflict(null);
}


  function removeCase(id) {
    setCases((prev) => prev.filter((c) => c.id !== id));
    pushLog(`Removed case ${id}`, "warn");
  }

  function saveCase(updated) {
  if (hasOverlap(cases, updated)) {
    setConflict("Time overlaps with another case in this room.");
    pushLog(`Overlap detected for ${updated.patient}`, "warn");
    return;
  }

  if (updated.isNew) {
    // Remove isNew before storing
    const { isNew, ...caseData } = updated;
    setCases((prev) => [...prev, caseData]);
    pushLog(`Added case for ${caseData.patient}`);
  } else {
    setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    pushLog(`Updated ${updated.patient}`);
  }
  setEditing(null);
  setConflict(null);
}


  function onDragStart(e, c) {
    const grid = gridRef.current;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    setDragging({ id: c.id, startX: e.clientX, originalStart: c.startMin, originalEnd: c.endMin, roomId: c.roomId });
    document.addEventListener("mousemove", onDragMove);
    document.addEventListener("mouseup", onDragEnd);

    function onDragMove(ev) {
      setCases((prev) => {
        const idx = prev.findIndex((x) => x.id === c.id);
        if (idx === -1) return prev;
        const copy = [...prev];
        const pxDelta = ev.clientX - e.clientX;
        const widthPx = rect.width - 120;
        const minPerPx = TOTAL_MIN / Math.max(1, widthPx);
        const minDelta = Math.round(pxDelta * minPerPx);
        const moved = { ...copy[idx] };
        moved.startMin = clamp(dragging.originalStart + minDelta, DAY_START_MIN, DAY_END_MIN - 15);
        moved.endMin = clamp(moved.endMin + minDelta, moved.startMin + 15, DAY_END_MIN);
        copy[idx] = moved;
        return copy;
      });
    }
    function onDragEnd() {
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      setDragging(null);
      setCases((prev) => {
        const me = prev.find((x) => x.id === c.id);
        if (!me) return prev;
        if (hasOverlap(prev, me)) {
          pushLog(`Overlap after drag for ${me.patient}`, "warn");
        } else {
          pushLog(`Rescheduled ${me.patient}`);
        }
        return prev;
      });
    }
  }

  const currentMin = nowMins();
  const showNow = currentMin >= DAY_START_MIN && currentMin <= DAY_END_MIN;

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-icon">
          <Stethoscope />
        </div>
        <div>
          <h1>Operation Scheduler</h1>
          <p>Hospital OR management &bull; Real-time view</p>
        </div>
        <Badge color={liveConnected ? "green" : "red"} className="ml-2">
          <Activity /> {liveConnected ? "LIVE" : "Offline"}
        </Badge>
      </header>

      {/* Controls */}
      <div className="filters" style={{ alignItems: "center" }}>
        <Input type="date" value={date} onChange={setDate} />
        <div style={{ position: "relative", flexGrow: 1 }}>
          <Search style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#999" }} />
          <Input value={query} onChange={setQuery} placeholder="Search patient, procedure, surgeon" className="pl-8" />
        </div>
        <Btn variant="ghost" onClick={() => setStatusFilter("All")}>
          <ListFilter /> Reset filters
        </Btn>
        <Btn onClick={() => addCase()}>
          <Plus /> New Case
        </Btn>
        <Btn variant={liveConnected ? "ghost" : "primary"} onClick={() => setLiveConnected((v) => !v)}>
          {liveConnected ? <PauseCircle /> : <PlayCircle />} {liveConnected ? "Pause" : "Go Live"}
        </Btn>
      </div>

      {/* Filters selection */}
      <div className="filters">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="form-select">
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="form-select">
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Stats cards */}
      <div className="stats-grid">
        <div>
          <p>OR Utilization (per hour)</p>
          <ResponsiveContainer width="100%" height={100}>
            <LineChart data={utilizationData} margin={{ top: 10, right: 20, bottom: 0, left: -10 }}>
              <XAxis dataKey="hour" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="utilization" stroke="#2563eb" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <StatCard label="Total Cases" value={cases.length} icon={<Clock />} />
        <StatCard label="In Progress" value={cases.filter((c) => c.status === "In Progress").length} icon={<Activity />} />
      </div>

      {/* Scheduler Grid */}
      <div className="schedule-grid">
        {/* Rooms */}
        <div className="rooms-column">
          {rooms.map((r) => (
            <div key={r.id}>
              <div>{r.name}</div>
              <div className="specialty">{r.specialty || "Multi"}</div>
              <Btn variant="ghost" className="add-case-btn" onClick={() => addCase(r.id)}>
                <Plus /> Add Case
              </Btn>
            </div>
          ))}
        </div>

        {/* Schedule area */}
        <div>
          <div className="time-scale">
            {Array.from({ length: 16 }, (_, i) => 6 + i).map((h) => (
              <div key={h}>{((h + 11) % 12) + 1}:00 {h >= 12 ? "PM" : "AM"}</div>
            ))}
          </div>

          {/* Timeline rows */}
          {rooms.map((r) => (
            <div key={r.id} className="timeline-row">
              {/* Vertical lines */}
              {Array.from({ length: 16 }).map((_, i) => (
                <div key={i} className="vertical-line" />
              ))}

              {/* Current time line */}
              {showNow && <div className="current-time-line" style={{ left: `${toPct(currentMin - DAY_START_MIN)}%` }} />}

              {/* Cases */}
              {filtered
                .filter((c) => c.roomId === r.id)
                .sort((a, b) => a.startMin - b.startMin)
                .map((c) => {
                  let bgClass = "case-card yellow";
                  if (c.status === "In Progress") bgClass = "case-card blue";
                  else if (c.status === "In Prep") bgClass = "case-card purple";
                  let prClass = "priority-badge";
                  if (c.priority === "Elective") prClass += " priority-elective";
                  else if (c.priority === "Urgent") prClass += " priority-urgent";
                  else if (c.priority === "Emergency") prClass += " priority-emergency";

                  return (
                    <motion.div
                        key={c.id}
                        layout
                        className={bgClass}
                        style={{
                          left: `${toPct(c.startMin - DAY_START_MIN)}%`,
                          width: `${toPct(c.endMin - c.startMin)}%`,
                        }}
                        onMouseDown={(e) => onDragStart(e, c)}
                      >
                        <div className="card-top">
                          <span className="card-name">
                            <UserRound style={{ marginRight: 3, fontSize: "1.13em", opacity: 0.78 }} />
                            {c.patient}
                          </span>
                          <span className={prClass}>{c.priority}</span>
                        </div>
                        <div className="card-details">
                          {c.procedure && <>{c.procedure} &bull; {c.surgeon}</>}
                          
                        </div>
                        <div className="card-bottom">
                          <span className="card-time">
                            <Clock style={{ verticalAlign: "middle" }} /> {fmtTime(c.startMin)}–{fmtTime(c.endMin)}
                          </span>
                          <span className="card-actions">
                            <button title="Edit" onClick={e => { e.stopPropagation(); setEditing(c); }}>
                              <Move />
                            </button>
                            <button title="Delete" onClick={e => { e.stopPropagation(); removeCase(c.id); }}>
                              <X />
                            </button>
                          </span>
                        </div>
                    </motion.div>
                  );
                })}
              </div>
           ))}
        </div>
      </div>

      {/* Bottom panels: live feed, legend, insights */}
      <div className="stats-grid" style={{ marginTop: "2rem" }}>
        <div className="live-feed">
          <h3>Live Feed</h3>
          <Badge color="zinc">{new Date(date).toLocaleDateString()}</Badge>
          <div>
            <AnimatePresence>
              {log.length === 0 ? (
                <p>No events yet…</p>
              ) : (
                log.map((l) => (
                  <motion.div
                    key={l.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className={`log-entry ${
                      l.tone === "warn" ? "log-warn" : l.tone === "ok" ? "log-ok" : ""
                    }`}
                  >
                    <span style={{ fontSize: "0.75rem", color: "#666" }}>{l.ts.toLocaleTimeString()}</span> {l.text}
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="legend">
          <h3>Legend</h3>
          <div className="legend-item">
            <span className="legend-color legend-scheduled" /> Scheduled
          </div>
          <div className="legend-item">
            <span className="legend-color legend-in-prep" /> In Prep
          </div>
          <div className="legend-item">
            <span className="legend-color legend-in-progress" /> In Progress
          </div>
          <div className="legend-item">
            <span className="legend-color legend-paused" /> Paused
          </div>
          <div className="legend-item">
            <span className="legend-color legend-completed" /> Completed
          </div>
          <div className="legend-item">
            <span className="legend-color legend-cancelled" /> Cancelled
          </div>
          <p style={{ marginTop: "1rem", fontSize: "0.85rem", color: "#555" }}>
            Drag a case horizontally to reschedule within the day. Click the <em>move</em> icon to edit details.
          </p>
        </div>

        <div className="quick-insights">
          <h3>Quick Insights</h3>
          <ul>
            <li>
              <CheckCircle2 style={{ color: "#22c55e" }} /> {cases.filter((c) => c.status === "Completed").length} completed
            </li>
            <li>
              <Activity style={{ color: "#3b82f6" }} /> {cases.filter((c) => c.status === "In Progress").length} running
            </li>
            <li>
              <AlertTriangle style={{ color: "#fbbf24" }} /> {cases.filter((c) => c.priority === "Emergency").length} emergency
            </li>
          </ul>
        </div>
      </div>

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Case">
        {editing && (
  <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Case">
    <CaseForm
      value={editing}
      onCancel={() => setEditing(null)}
      onSave={(updated) => {
        // Save updated case & close modal
        saveCase(updated);
      }}
      conflict={conflict}
      onChangeConflict={setConflict}
      rooms={rooms}
    />
  </Modal>
)}
      </Modal>
    </div>
  );
}
