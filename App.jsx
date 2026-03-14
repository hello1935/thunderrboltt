import { useState, useRef, useEffect } from "react";

/* ── DEVICE-LOCAL SESSION STORAGE ───────────────────────────────────────────── */
const sg = async k => { try { const r = await window.storage?.get(k); return r ? JSON.parse(r.value) : null; } catch { return null; } };
const ss = async (k, v) => { try { await window.storage?.set(k, JSON.stringify(v)); } catch {} };
const sd = async k => { try { await window.storage?.delete(k); } catch {} };
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const userKey = email => "eduhub-user-" + email.toLowerCase().replace(/[^a-z0-9]/g, "");

/* ── CROSS-DEVICE USER DATABASE ─────────────────────────────────────────────── */
// Uses window.storage with shared=true — the artifact's built-in cross-device
// shared store. shared=true data is visible to ALL users/devices of this artifact.
// This is the only storage that is guaranteed to work inside the artifact sandbox.

const USERS_KEY = "eduhub-users-v3";

// Read the full users table from shared storage
const _usersRead = async () => {
  try {
    const r = await window.storage.get(USERS_KEY, true);
    if (r && r.value) return JSON.parse(r.value);
  } catch {}
  return {};
};

// Write the full users table to shared storage, verify it landed
const _usersWrite = async (users) => {
  const val = JSON.stringify(users);
  for (let i = 0; i < 4; i++) {
    try {
      if (i > 0) await new Promise(res => setTimeout(res, 400 * i));
      const result = await window.storage.set(USERS_KEY, val, true);
      if (result !== null && result !== undefined) {
        // Verify the write actually landed
        const check = await window.storage.get(USERS_KEY, true);
        if (check && check.value) return true;
      }
    } catch {}
  }
  return false;
};

const dbGetUser = async (email) => {
  const key = email.trim().toLowerCase();
  // Primary: shared storage (works from any device)
  const users = await _usersRead();
  if (users[key]) return users[key];
  // Fallback: local private cache (same device only)
  try {
    const r = await window.storage.get("eu-priv-" + key);
    if (r && r.value) return JSON.parse(r.value);
  } catch {}
  return null;
};

const dbSave = async (user) => {
  const key = user.email.trim().toLowerCase();
  // 1. Write into shared users table
  const users = await _usersRead();
  users[key] = user;
  await _usersWrite(users);
  // 2. Also write private local cache for instant same-device restore
  try { await window.storage.set("eu-priv-" + key, JSON.stringify(user)); } catch {}
};

const dbCreateUser = async (user) => {
  const existing = await dbGetUser(user.email);
  if (existing) throw new Error("Account already exists.");
  await dbSave(user);
  const verify = await dbGetUser(user.email);
  if (!verify) throw new Error("Could not save account. Please try again.");
  return true;
};

const dbUpdateUser = async (user) => { await dbSave(user); return true; };

/* ── DESIGN SYSTEM ───────────────────────────────────────────────────────────── */
const mkT = d => {
  const accent = "#4F6EF7";
  return {
    dark: d,
    accent,
    bg:     d ? "#09090B" : "#F8F8FA",
    bg2:    d ? "#111115" : "#EFEFF3",
    card:   d ? "#16161A" : "#FFFFFF",
    nav:    d ? "#0F0F13" : "#FEFEFE",
    panel:  d ? "#1C1C21" : "#F2F2F6",
    t1:     d ? "#EDEDF0" : "#0E0E12",
    t2:     d ? "#7A7A8C" : "#5A5A6E",
    t3:     d ? "#35353F" : "#C4C4D0",
    border:  d ? "rgba(255,255,255,0.065)" : "rgba(0,0,0,0.075)",
    borderM: d ? "rgba(255,255,255,0.12)"  : "rgba(0,0,0,0.14)",
    inp:  d ? "#1C1C21" : "#F2F2F6",
    inpB: d ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
    A: "#D97706",
    B: accent,
    C: "#0F9D65",
    D: "#6D52C8",
    E: "#DC3545",
    O: "#DD6B20",
    shadow:  d
      ? "0 1px 2px rgba(0,0,0,0.6), 0 4px 20px rgba(0,0,0,0.35)"
      : "0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.07)",
    shadowL: d
      ? "0 4px 12px rgba(0,0,0,0.55), 0 20px 56px rgba(0,0,0,0.4)"
      : "0 4px 24px rgba(0,0,0,0.09), 0 1px 4px rgba(0,0,0,0.05)",
    shadowSm: d
      ? "0 1px 3px rgba(0,0,0,0.4)"
      : "0 1px 3px rgba(0,0,0,0.06)",
  };
};

/* ── AI ──────────────────────────────────────────────────────────────────────── */
async function ai(system, messages, max = 1400) {
  const apiKey = import.meta.env.VITE_ANTHROPIC_KEY;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: max, system, messages }),
    });
    const d = await r.json();
    return d.content?.map(b => b.text || "").join("") || "No response.";
  } catch { return "Connection error. Please try again."; }
}

// Gemini API — used for SVG diagram & video illustration generation
async function gemini(prompt, max = 3000) {
  const GEMINI_KEY = "AIzaSyBmK_iW0ORYlIomawIDPn6InpYq_0qaL9E";
  const key = import.meta.env.VITE_GEMINI_KEY || "";
  if (!key) return { error: "no-key" };
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: max, temperature: 0.4 },
        }),
      }
    );
    const d = await r.json();
    if (d.error) return { error: d.error.message || "Gemini error" };
    return { text: d.candidates?.[0]?.content?.parts?.[0]?.text || "" };
  } catch (e) {
    return { error: e.message || "Connection error" };
  }
}

const gradeCtx = g => {
  const n = parseInt(g);
  if (n <= 5) return `a Grade ${g} elementary student (age ~${5 + n}). Use only the simplest words a child this age knows. Very short sentences. Real-life examples. No technical terms — if a new word must appear, explain it immediately in one plain sentence.`;
  if (n <= 8) return `a Grade ${g} middle school student. Use simple clear language. Explain every new term when it first appears. Only include what is in a typical Grade ${g} syllabus. No college-level content.`;
  if (n <= 10) return `a Grade ${g} high school student. Standard school-level language. Only cover what is in the Grade ${g} curriculum. Explain technical terms clearly.`;
  return `a Grade ${g} senior secondary student. Proper academic language for senior board exam level. Stay within Grade ${g} syllabus scope.`;
};

const cleanMD = raw => raw
  .replace(/^#{1,6}\s*/gm, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1")
  .replace(/__(.+?)__/g, "$1").replace(/_(.+?)_/g, "$1").replace(/`{1,3}[^`]*`{1,3}/g, m => m.replace(/`/g, ""))
  .replace(/^[-*+]\s+/gm, "  - ").replace(/^\s*>\s*/gm, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/\|[-: |]+\|/g, "").replace(/\|/g, "  ").replace(/^---+$/gm, "")
  .replace(/\n{3,}/g, "\n\n").trim();

/* ── SPEECH ──────────────────────────────────────────────────────────────────── */
const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const getBestVoice = () => {
  const voices = window.speechSynthesis?.getVoices() || [];
  // Priority: Google voices > Microsoft > Apple > any English
  const preferred = ["Google UK English Female","Google US English","Microsoft Aria Online","Microsoft Jenny Online","Samantha","Karen","Victoria","Moira","Daniel","Alex"];
  for (const name of preferred) { const v = voices.find(v => v.name === name); if (v) return v; }
  return voices.find(v => v.lang?.startsWith("en") && !v.name.toLowerCase().includes("espeak")) || voices[0] || null;
};
const speak = (text, onDone) => {
  try {
    window.speechSynthesis?.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = getBestVoice();
    if (voice) u.voice = voice;
    u.rate = 0.88; u.pitch = 1.0; u.volume = 1;
    if (onDone) u.onend = onDone;
    window.speechSynthesis.speak(u);
  } catch { if (onDone) onDone(); }
};
const stopSpeak = () => { try { window.speechSynthesis?.cancel(); } catch {} };

/* ── DESIGN TOKENS & SHARED UI ───────────────────────────────────────────────── */

// Input style — clean, airy, professional
const iS = t => ({
  width: "100%",
  background: t.inp,
  color: t.t1,
  border: `1px solid ${t.inpB}`,
  borderRadius: 8,
  padding: "10px 13px",
  fontFamily: "inherit",
  fontSize: 13.5,
  boxSizing: "border-box",
  outline: "none",
  transition: "border-color 0.15s, box-shadow 0.15s",
});

// Card — elevated surface
function Card({ t, children, style = {}, glow, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => onClick && setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: t.card,
        border: `1px solid ${hov && onClick ? t.borderM : t.border}`,
        borderRadius: 14,
        padding: 22,
        boxShadow: glow
          ? `${t.shadow}, 0 0 32px ${glow}0F`
          : hov && onClick ? t.shadowL : t.shadow,
        cursor: onClick ? "pointer" : "default",
        transition: "box-shadow 0.18s, border-color 0.18s, transform 0.18s",
        transform: hov && onClick ? "translateY(-1px)" : "none",
        ...style,
      }}
    >{children}</div>
  );
}

// Button — clean, minimal, intentional
function Btn({ t, children, onClick, variant = "primary", style = {}, disabled = false, full }) {
  const [hov, setHov] = useState(false);
  const base = {
    primary: { bg: t.accent, col: "#fff", hbg: "#3B59E8" },
    blue:    { bg: t.accent, col: "#fff", hbg: "#3B59E8" },
    green:   { bg: t.C,      col: "#fff", hbg: "#0A8A55" },
    amber:   { bg: t.A,      col: "#fff", hbg: "#B96200" },
    violet:  { bg: t.D,      col: "#fff", hbg: "#5B42AC" },
    danger:  { bg: t.E,      col: "#fff", hbg: "#C02B38" },
    orange:  { bg: t.O,      col: "#fff", hbg: "#BB5A18" },
    ghost:   { bg: "transparent", col: t.t2, hbg: t.bg2, border: t.border },
    outline: { bg: "transparent", col: t.accent, hbg: t.accent + "0C", border: t.accent + "50" },
  };
  const v = base[variant] || base.primary;
  return (
    <button onClick={onClick} disabled={disabled}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: hov && !disabled ? v.hbg : v.bg,
        color: v.col,
        borderRadius: 8,
        padding: "9px 18px",
        fontWeight: 600,
        fontSize: 13,
        cursor: disabled ? "not-allowed" : "pointer",
        border: `1px solid ${v.border || "transparent"}`,
        fontFamily: "inherit",
        transition: "background 0.14s, opacity 0.14s, box-shadow 0.14s",
        opacity: disabled ? 0.42 : 1,
        letterSpacing: "0.01em",
        width: full ? "100%" : "auto",
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
        boxShadow: hov && !disabled && !["ghost","outline"].includes(variant)
          ? `0 4px 14px ${v.bg}40` : "none",
        ...style,
      }}
    >{children}</button>
  );
}

// Field — clean label + input wrapper
function Field({ t, label, children, style = {}, hint }) {
  return (
    <div style={style}>
      {label && (
        <label style={{
          display: "block",
          color: t.t2,
          fontSize: 11.5,
          fontWeight: 600,
          marginBottom: 7,
          letterSpacing: "0.05em",
          textTransform: "uppercase",
        }}>{label}</label>
      )}
      {children}
      {hint && <p style={{ color: t.t2, fontSize: 11.5, marginTop: 5, margin: "5px 0 0" }}>{hint}</p>}
    </div>
  );
}

// Badge — semantic chip
function Badge({ t, children, color }) {
  const c = color || t.accent;
  return (
    <span style={{
      background: c + "14",
      color: c,
      border: `1px solid ${c}28`,
      borderRadius: 5,
      padding: "2px 8px",
      fontSize: 10.5,
      fontWeight: 600,
      letterSpacing: "0.04em",
      textTransform: "uppercase",
      display: "inline-flex", alignItems: "center",
    }}>{children}</span>
  );
}

// Spinner
function Spinner({ color = "#fff", size = 15 }) {
  return (
    <div style={{
      width: size, height: size,
      border: `1.5px solid ${color}24`, borderTopColor: color,
      borderRadius: "50%", animation: "spin 0.65s linear infinite",
      display: "inline-block", flexShrink: 0,
    }} />
  );
}

// Page title
function PageTitle({ t, children, sub, action }) {
  return (
    <div style={{ marginBottom: 28, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
      <div>
        <h2 style={{ fontSize: 21, fontWeight: 700, color: t.t1, margin: 0, marginBottom: sub ? 4 : 0, letterSpacing: "-0.025em", lineHeight: 1.3 }}>{children}</h2>
        {sub && <p style={{ color: t.t2, fontSize: 13.5, margin: 0, lineHeight: 1.55 }}>{sub}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

// Tabs — refined underline style
function Tabs({ t, tabs, active, onSelect, color }) {
  const ac = color || t.accent;
  return (
    <div style={{
      display: "flex",
      gap: 0,
      marginBottom: 24,
      borderBottom: `1px solid ${t.border}`,
      overflowX: "auto",
      scrollbarWidth: "none",
    }}>
      {tabs.map(tab => (
        <button key={tab.id} onClick={() => onSelect(tab.id)} style={{
          padding: "8px 15px",
          border: "none",
          borderBottom: `2px solid ${active === tab.id ? ac : "transparent"}`,
          marginBottom: -1,
          background: "transparent",
          color: active === tab.id ? t.t1 : t.t2,
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: active === tab.id ? 600 : 400,
          fontSize: 13,
          whiteSpace: "nowrap",
          transition: "color 0.14s, border-color 0.14s",
          letterSpacing: "0.01em",
        }}>{tab.label}</button>
      ))}
    </div>
  );
}

// Chat bubble — editorial, content-first
function ChatBubble({ t, msg, accentColor }) {
  const isUser = msg.role === "user";
  const ac = accentColor || t.accent;
  if (isUser) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 2 }}>
        <div style={{
          maxWidth: "72%",
          background: t.accent + "12",
          border: `1px solid ${t.accent}20`,
          borderRadius: "14px 4px 14px 14px",
          padding: "10px 14px",
          color: t.t1,
          fontSize: 13.5,
          lineHeight: 1.7,
          whiteSpace: "pre-wrap",
        }}>{msg.text}</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 2 }}>
      <div style={{
        width: 26, height: 26, borderRadius: 8,
        background: ac + "15", border: `1px solid ${ac}25`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontWeight: 700, color: ac, fontSize: 9.5, flexShrink: 0,
        letterSpacing: "0.04em", marginTop: 1,
      }}>AI</div>
      <div style={{
        flex: 1,
        background: t.panel,
        border: `1px solid ${t.border}`,
        borderRadius: "4px 14px 14px 14px",
        padding: "11px 15px",
        color: t.t1,
        fontSize: 13.5,
        lineHeight: 1.75,
        whiteSpace: "pre-wrap",
      }}>{msg.text}</div>
    </div>
  );
}

/* ── RANGE SLIDER ────────────────────────────────────────────────────────────── */
function RangeSlider({ t, value, min = 1, max = 12, step = 0.5, onChange, color, label, unit = "h" }) {
  const pct = ((value - min) / (max - min)) * 100;
  const ac = color || t.accent;
  return (
    <div>
      {label && (
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
          <span style={{ fontSize:11.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em" }}>{label}</span>
          <span style={{ fontSize:14, fontWeight:700, color:ac, letterSpacing:"-0.01em" }}>{value}{unit}</span>
        </div>
      )}
      <div style={{ position:"relative", height:20, display:"flex", alignItems:"center" }}>
        {/* Track background */}
        <div style={{ position:"absolute", left:0, right:0, height:5, borderRadius:99, background:t.border, overflow:"hidden" }}>
          {/* Fill */}
          <div style={{ height:"100%", width:`${pct}%`, background:ac, borderRadius:99, transition:"width 0.1s" }} />
        </div>
        {/* Native input (invisible but functional) */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          style={{
            position:"absolute", left:0, right:0, width:"100%",
            opacity:0, cursor:"pointer", height:20, margin:0,
            WebkitAppearance:"none", appearance:"none",
            zIndex:2,
          }}
        />
        {/* Custom thumb */}
        <div style={{
          position:"absolute",
          left:`calc(${pct}% - 10px)`,
          width:20, height:20,
          borderRadius:"50%",
          background:ac,
          boxShadow:`0 0 0 3px ${ac}25, 0 2px 6px rgba(0,0,0,0.25)`,
          transition:"left 0.1s",
          pointerEvents:"none",
          zIndex:1,
        }} />
      </div>
      {/* Min / Max labels */}
      <div style={{ display:"flex", justifyContent:"space-between", marginTop:6 }}>
        <span style={{ fontSize:10.5, color:t.t3 }}>{min}{unit}</span>
        <span style={{ fontSize:10.5, color:t.t3 }}>{max}{unit}</span>
      </div>
    </div>
  );
}


/* ── POMODORO FOCUS TIMER ──────────────────────────────────────────────────── */
function PomodoroTimer({ t, user }) {
  // Config
  const [totalHours, setTotalHours] = useState(2);
  const [studyMins,  setStudyMins]  = useState(25);
  const [shortBreak, setShortBreak] = useState(5);
  const [longBreak,  setLongBreak]  = useState(15);
  const [sessionsBeforeLong, setSessionsBeforeLong] = useState(4);

  // Runtime state
  const [phase,    setPhase]    = useState("idle");   // idle | study | break | longbreak | done
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionN, setSessionN] = useState(1);
  const [cycleN,   setCycleN]   = useState(0);        // completed study sessions this run
  const [totalStudied, setTotalStudied] = useState(0); // seconds actually studied
  const [log,      setLog]      = useState([]);        // [{type, mins, at}]
  const [paused,   setPaused]   = useState(false);

  const timerRef  = useRef(null);
  const audioCtx  = useRef(null);

  // Derived plan
  const studySec = studyMins * 60;
  const shortSec = shortBreak * 60;
  const longSec  = longBreak * 60;
  const totalSec = totalHours * 3600;

  // Calculate session plan from total hours
  const planSessions = () => {
    const sessions = [];
    let remaining = totalSec;
    let n = 1;
    while (remaining > 0) {
      const secs = Math.min(studySec, remaining);
      sessions.push({ n, type:"study", secs });
      remaining -= secs;
      if (remaining <= 0) break;
      const isLong = n % sessionsBeforeLong === 0;
      const bSecs = isLong ? Math.min(longSec, remaining) : Math.min(shortSec, remaining);
      sessions.push({ n, type: isLong ? "longbreak" : "break", secs: bSecs });
      remaining -= bSecs;
      n++;
    }
    return sessions;
  };
  const plan = planSessions();
  const totalStudySessions = plan.filter(p => p.type === "study").length;
  const totalBreaks = plan.filter(p => p.type !== "study").length;

  // Beep sound via Web Audio API
  const beep = (freq = 440, dur = 0.3, type = "sine") => {
    try {
      if (!audioCtx.current) audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioCtx.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + dur);
    } catch {}
  };
  const chime = () => { beep(523, 0.15); setTimeout(() => beep(659, 0.15), 160); setTimeout(() => beep(784, 0.25), 320); };
  const ding  = () => { beep(880, 0.2); setTimeout(() => beep(660, 0.3), 220); };

  // Tick
  useEffect(() => {
    if (phase === "idle" || phase === "done" || paused) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handlePhaseEnd();
          return 0;
        }
        if (phase === "study") setTotalStudied(s => s + 1);
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase, paused]);

  const handlePhaseEnd = () => {
    if (phase === "study") {
      chime();
      const newCycle = cycleN + 1;
      setCycleN(newCycle);
      setLog(l => [...l, { type:"study", mins:studyMins, at: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }]);
      const studiedSoFar = (newCycle) * studySec;
      if (studiedSoFar >= totalSec) {
        setPhase("done"); return;
      }
      const isLong = newCycle % sessionsBeforeLong === 0;
      setPhase(isLong ? "longbreak" : "break");
      setTimeLeft(isLong ? longSec : shortSec);
      setSessionN(n => n + 1);
    } else {
      ding();
      setLog(l => [...l, { type:phase, mins: phase==="longbreak"?longBreak:shortBreak, at: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) }]);
      setPhase("study");
      setTimeLeft(studySec);
    }
  };

  const start = () => {
    setPhase("study");
    setTimeLeft(studySec);
    setSessionN(1);
    setCycleN(0);
    setTotalStudied(0);
    setLog([]);
    setPaused(false);
  };

  const togglePause = () => {
    setPaused(p => !p);
    if (paused) {} // will restart via useEffect
    else clearInterval(timerRef.current);
  };

  const reset = () => {
    clearInterval(timerRef.current);
    setPhase("idle");
    setTimeLeft(0);
    setSessionN(1);
    setCycleN(0);
    setTotalStudied(0);
    setLog([]);
    setPaused(false);
  };

  // Formatting
  const fmt = s => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  const fmtHm = s => s >= 3600 ? `${Math.floor(s/3600)}h ${Math.floor((s%3600)/60)}m` : `${Math.floor(s/60)}m`;

  // Circle progress
  const radius = 88;
  const circ = 2 * Math.PI * radius;
  const totalForPhase = phase === "study" ? studySec : phase === "longbreak" ? longSec : shortSec;
  const progress = phase === "idle" || phase === "done" ? 0 : totalForPhase > 0 ? (totalForPhase - timeLeft) / totalForPhase : 0;
  const dashOffset = circ * (1 - progress);

  const phaseColor = phase === "study" ? t.accent : phase === "longbreak" ? t.D : t.C;
  const phaseLabel = phase === "idle" ? "Ready" : phase === "study" ? "Focus" : phase === "longbreak" ? "Long Break" : phase === "done" ? "Done!" : "Break";
  const phaseBg = phase === "study" ? t.accent+"10" : phase === "longbreak" ? t.D+"10" : phase === "break" ? t.C+"10" : t.inp;

  const overallProgress = totalSec > 0 ? Math.min(1, totalStudied / totalSec) : 0;

  return (
    <div style={{ animation:"fadeUp 0.2s ease", maxWidth:680, margin:"0 auto" }}>
      <PageTitle t={t} children="⏱ Focus Timer" sub="Pomodoro-style study sessions with automatic breaks" />

      {/* Main timer card */}
      <Card t={t} style={{ marginBottom:14, background: phaseBg, borderColor: phase !== "idle" && phase !== "done" ? phaseColor+"30" : t.border }}>
        {/* Phase label */}
        <div style={{ textAlign:"center", marginBottom:20 }}>
          <div style={{ display:"inline-flex", alignItems:"center", gap:7, padding:"5px 14px", borderRadius:20, background: phase !== "idle" && phase !== "done" ? phaseColor+"18" : t.inp, border:`1px solid ${phase !== "idle" && phase !== "done" ? phaseColor+"30" : t.border}` }}>
            <div style={{ width:7, height:7, borderRadius:"50%", background: phase !== "idle" && phase !== "done" ? phaseColor : t.t3, animation: phase !== "idle" && !paused && phase !== "done" ? "dotPulse 1s ease-in-out infinite alternate" : "none" }} />
            <span style={{ fontSize:12.5, fontWeight:700, color: phase !== "idle" && phase !== "done" ? phaseColor : t.t2, letterSpacing:"0.05em", textTransform:"uppercase" }}>{phaseLabel}</span>
            {paused && <span style={{ fontSize:11, color:t.t3, fontWeight:600 }}>· Paused</span>}
          </div>
        </div>

        {/* SVG Circle Timer */}
        <div style={{ display:"flex", justifyContent:"center", marginBottom:20 }}>
          <div style={{ position:"relative", width:220, height:220 }}>
            <svg width="220" height="220" style={{ transform:"rotate(-90deg)" }}>
              {/* Track */}
              <circle cx="110" cy="110" r={radius} fill="none" stroke={t.border} strokeWidth="8" strokeLinecap="round" />
              {/* Progress arc */}
              <circle cx="110" cy="110" r={radius} fill="none"
                stroke={phase !== "idle" && phase !== "done" ? phaseColor : t.t3}
                strokeWidth="8" strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={phase === "idle" || phase === "done" ? circ : dashOffset}
                style={{ transition:"stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1), stroke 0.3s" }}
              />
            </svg>
            {/* Center display */}
            <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2 }}>
              <div style={{ fontSize: phase === "idle" ? 22 : 42, fontWeight:800, color: phase !== "idle" && phase !== "done" ? phaseColor : t.t1, letterSpacing:"-0.04em", fontVariantNumeric:"tabular-nums", lineHeight:1 }}>
                {phase === "idle" ? "Ready" : phase === "done" ? "✓" : fmt(timeLeft)}
              </div>
              {phase !== "idle" && phase !== "done" && (
                <div style={{ fontSize:12, color:t.t2, fontWeight:500 }}>
                  Session {cycleN + 1} of {totalStudySessions}
                </div>
              )}
              {phase === "done" && (
                <div style={{ fontSize:13, color:t.C, fontWeight:700, marginTop:4 }}>All done!</div>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display:"flex", justifyContent:"center", gap:10, marginBottom:20 }}>
          {phase === "idle" || phase === "done" ? (
            <Btn t={t} onClick={start} style={{ minWidth:140, padding:"11px 24px", fontSize:14 }}>
              {phase === "done" ? "Start Again" : "▶ Start Timer"}
            </Btn>
          ) : (
            <>
              <Btn t={t} variant="ghost" onClick={togglePause} style={{ minWidth:100, padding:"10px 20px" }}>
                {paused ? "▶ Resume" : "⏸ Pause"}
              </Btn>
              <Btn t={t} variant="ghost" onClick={reset} style={{ padding:"10px 20px", color:t.E }}>
                ↺ Reset
              </Btn>
            </>
          )}
        </div>

        {/* Overall progress bar */}
        {phase !== "idle" && (
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ fontSize:11.5, color:t.t2, fontWeight:600 }}>Overall Progress</span>
              <span style={{ fontSize:11.5, color:t.accent, fontWeight:700 }}>{fmtHm(totalStudied)} / {totalHours}h studied</span>
            </div>
            <div style={{ height:6, background:t.border, borderRadius:99, overflow:"hidden" }}>
              <div style={{ height:"100%", width:`${Math.round(overallProgress*100)}%`, background:t.accent, borderRadius:99, transition:"width 1s linear" }} />
            </div>
          </div>
        )}
      </Card>

      {/* Config + Plan — only shown when idle */}
      {phase === "idle" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
          {/* Session config */}
          <Card t={t}>
            <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:18 }}>Session Settings</div>
            <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
              <RangeSlider t={t} value={totalHours} min={0.5} max={10} step={0.5} color={t.accent} label="Total study time" onChange={v => setTotalHours(v)} />
              <RangeSlider t={t} value={studyMins} min={10} max={60} step={5} color={t.accent} label="Focus session length"
                onChange={v => setStudyMins(v)} unit="m" />
            </div>
          </Card>
          {/* Break config */}
          <Card t={t}>
            <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:18 }}>Break Settings</div>
            <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
              <RangeSlider t={t} value={shortBreak} min={1} max={15} step={1} color={t.C} label="Short break" onChange={v => setShortBreak(v)} unit="m" />
              <RangeSlider t={t} value={longBreak} min={5} max={30} step={5} color={t.D} label="Long break" onChange={v => setLongBreak(v)} unit="m" />
              <Field t={t} label={`Long break every ${sessionsBeforeLong} sessions`}>
                <RangeSlider t={t} value={sessionsBeforeLong} min={2} max={6} step={1} color={t.D} onChange={v => setSessionsBeforeLong(v)} />
              </Field>
            </div>
          </Card>
        </div>
      )}

      {/* Session Plan preview */}
      {phase === "idle" && (
        <Card t={t} style={{ marginBottom:14 }}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Session Plan Preview</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
            {plan.map((s, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
                <div style={{ padding:"4px 10px", borderRadius:20, background: s.type==="study" ? t.accent+"14" : s.type==="longbreak" ? t.D+"14" : t.C+"14", border:`1px solid ${s.type==="study" ? t.accent+"28" : s.type==="longbreak" ? t.D+"28" : t.C+"28"}`, display:"flex", flexDirection:"column", alignItems:"center", minWidth:52 }}>
                  <span style={{ fontSize:9.5, fontWeight:700, color: s.type==="study" ? t.accent : s.type==="longbreak" ? t.D : t.C, textTransform:"uppercase", letterSpacing:"0.05em" }}>
                    {s.type==="study" ? "Focus" : s.type==="longbreak" ? "L.Break" : "Break"}
                  </span>
                  <span style={{ fontSize:12, fontWeight:700, color:t.t1 }}>{Math.round(s.secs/60)}m</span>
                </div>
                {i < plan.length - 1 && <span style={{ color:t.t3, fontSize:11 }}>→</span>}
              </div>
            ))}
          </div>
          <div style={{ display:"flex", gap:16, marginTop:14, flexWrap:"wrap" }}>
            {[
              { label:"Focus sessions", value:totalStudySessions, color:t.accent },
              { label:"Short breaks", value:plan.filter(p=>p.type==="break").length, color:t.C },
              { label:"Long breaks", value:plan.filter(p=>p.type==="longbreak").length, color:t.D },
              { label:"Total time", value:`${totalHours}h`, color:t.t1 },
            ].map(s => (
              <div key={s.label}>
                <div style={{ fontSize:10, color:t.t3, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:2 }}>{s.label}</div>
                <div style={{ fontSize:16, fontWeight:700, color:s.color }}>{s.value}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Session log */}
      {log.length > 0 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:12 }}>Session Log</div>
          <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
            {log.map((entry, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", background:t.inp, borderRadius:8, border:`1px solid ${t.border}` }}>
                <div style={{ width:8, height:8, borderRadius:"50%", background: entry.type==="study" ? t.accent : entry.type==="longbreak" ? t.D : t.C, flexShrink:0 }} />
                <span style={{ flex:1, color:t.t1, fontSize:13, fontWeight:500, textTransform:"capitalize" }}>
                  {entry.type === "study" ? `Focus session` : entry.type === "longbreak" ? "Long break" : "Short break"}
                </span>
                <span style={{ color:t.t2, fontSize:12.5 }}>{entry.mins} min</span>
                <span style={{ color:t.t3, fontSize:11.5 }}>{entry.at}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}


/* ── GRADE EXAM CHIPS ────────────────────────────────────────────────────────── */
const GRADE_EXAMS = {
  1: [{ label:"Junior Olympiads", sub:"SOF · Silverzone · IMAS", color:"#F97316" }],
  2: [{ label:"Junior Olympiads", sub:"SOF · Silverzone · IMAS", color:"#F97316" }],
  3: [{ label:"Junior Olympiads", sub:"SOF · Silverzone · IMAS", color:"#F97316" }],
  4: [{ label:"Junior Olympiads", sub:"SOF · Silverzone · IMAS", color:"#F97316" }],
  5: [{ label:"Junior Olympiads", sub:"SOF · Silverzone · IMAS", color:"#F97316" }],
  6: [{ label:"IMO", sub:"Int'l Math Olympiad", color:"#8B5CF6" }, { label:"NSO", sub:"Science Olympiad", color:"#0EA5E9" }, { label:"IEO", sub:"English Olympiad", color:"#10B981" }],
  7: [{ label:"IMO", sub:"Int'l Math Olympiad", color:"#8B5CF6" }, { label:"NSO", sub:"Science Olympiad", color:"#0EA5E9" }, { label:"IEO", sub:"English Olympiad", color:"#10B981" }],
  8: [{ label:"IMO", sub:"Int'l Math Olympiad", color:"#8B5CF6" }, { label:"NSO", sub:"Science Olympiad", color:"#0EA5E9" }, { label:"NTSE", sub:"National Talent Search", color:"#14B8A6" }],
  9: [{ label:"NTSE", sub:"Talent Search Exam", color:"#14B8A6" }, { label:"KVPY", sub:"Science Scholarship", color:"#6366F1" }, { label:"RMO", sub:"Regional Math Olympiad", color:"#EC4899" }, { label:"NSEP/NSEC", sub:"Physics · Chemistry", color:"#F43F5E" }],
  10:[{ label:"NTSE", sub:"Talent Search Exam", color:"#14B8A6" }, { label:"KVPY", sub:"Science Scholarship", color:"#6366F1" }, { label:"RMO", sub:"Regional Math Olympiad", color:"#EC4899" }, { label:"NSEP/NSEC/NSEB", sub:"Physics · Chem · Bio", color:"#F43F5E" }],
  11:[{ label:"JEE Main", sub:"NIT · IIIT Entrance", color:"#0EA5E9" }, { label:"JEE Advanced", sub:"IIT Entrance", color:"#8B5CF6" }, { label:"NEET UG", sub:"Medical Entrance", color:"#10B981" }, { label:"CUET UG", sub:"Central Univ. Entrance", color:"#D97706" }, { label:"KVPY", sub:"Science Scholarship", color:"#6366F1" }, { label:"RMO / INMO", sub:"Math Olympiad", color:"#EC4899" }],
  12:[{ label:"JEE Main", sub:"NIT · IIIT Entrance", color:"#0EA5E9" }, { label:"JEE Advanced", sub:"IIT Entrance", color:"#8B5CF6" }, { label:"NEET UG", sub:"Medical Entrance", color:"#10B981" }, { label:"CUET UG", sub:"Central Univ. Entrance", color:"#D97706" }, { label:"NDA", sub:"Defence Forces", color:"#64748B" }, { label:"KVPY", sub:"Science Scholarship", color:"#6366F1" }],
};

function GradeExamChips({ t, grade }) {
  const items = GRADE_EXAMS[grade] || [];
  if (!items.length) return null;
  return (
    <div style={{ background: t.dark ? "rgba(79,110,247,0.06)" : "rgba(79,110,247,0.05)", border: `1px solid ${t.accent}20`, borderRadius: 9, padding: "11px 13px" }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: t.t2, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 9 }}>
        Exams you can prepare for · Grade {grade}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {items.map(ex => (
          <div key={ex.label} style={{ padding: "5px 10px", borderRadius: 7, background: ex.color + "12", border: `1px solid ${ex.color}28` }}>
            <div style={{ fontSize: 12, fontWeight: 650, color: ex.color, lineHeight: 1.3 }}>{ex.label}</div>
            <div style={{ fontSize: 10.5, color: t.t2, lineHeight: 1.3, marginTop: 1 }}>{ex.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── AUTH ────────────────────────────────────────────────────────────────────── */
function AuthPage({ t, onLogin }) {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("student");
  const [form, setForm] = useState({ name: "", email: "", grade: "9", school: "", subjects: "", password: "" });
  const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const [storageOk, setStorageOk] = useState(null);
  const u = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    const testStorage = async () => {
      try {
        const testKey = "eduhub-storage-test";
        const testVal = "ok-" + Date.now();
        const writeResult = await window.storage.set(testKey, testVal, true);
        if (!writeResult) { setStorageOk("WRITE RETURNED NULL"); return; }
        const readResult = await window.storage.get(testKey, true);
        if (!readResult || readResult.value !== testVal) { setStorageOk("READ MISMATCH"); return; }
        setStorageOk("OK");
      } catch(e) { setStorageOk("ERROR: " + e.message); }
    };
    testStorage();
  }, []);

  const submit = async () => {
    setErr(""); setLoading(true);
    if (mode === "signup") {
      if (!form.name.trim() || !form.email.trim() || !form.school.trim() || !form.password) { setErr("Please fill in all fields."); setLoading(false); return; }
      if (!form.email.includes("@")) { setErr("Please enter a valid email address."); setLoading(false); return; }
      if (form.password.length < 6) { setErr("Password must be at least 6 characters."); setLoading(false); return; }
      try {
        const cleanEmail = form.email.trim().toLowerCase();
        const existing = await dbGetUser(cleanEmail);
        if (existing) { setErr("An account with this email already exists. Please log in."); setLoading(false); return; }
        const user = { name: form.name.trim(), email: cleanEmail, password: form.password, grade: form.grade || "", school: form.school.trim(), subjects: form.subjects || "", role, id: uid(), roboticsLevel: null, createdAt: new Date().toISOString() };
        await dbCreateUser(user);
        await ss("eduhub-active-session", user);
        onLogin(user);
      } catch(e) { setErr("Sign up failed: " + (e.message || "Unknown error.")); setLoading(false); return; }
    } else {
      if (!form.email.trim() || !form.password) { setErr("Please enter your email and password."); setLoading(false); return; }
      try {
        const cleanEmail = form.email.trim().toLowerCase();
        const saved = await dbGetUser(cleanEmail);
        if (!saved) { setErr("No account found. Please sign up first."); setLoading(false); return; }
        if (saved.password !== form.password) { setErr("Incorrect password."); setLoading(false); return; }
        await ss("eduhub-active-session", saved);
        setLoading(false);
        onLogin(saved);
      } catch(e) { setErr("Login failed: " + (e.message || "Unknown error.")); setLoading(false); return; }
    }
    setLoading(false);
  };

  const FEATURES = [
    { icon: "⚛️", label: "AI Notes & Videos",    desc: "Generate exam-ready notes from any topic instantly" },
    { icon: "🧠", label: "Doubt Solver",           desc: "Speak or type — get precise answers in seconds" },
    { icon: "📊", label: "Exam Analytics",         desc: "Mock tests, performance tracking and AI mentor" },
    { icon: "⌨️", label: "Coding Lab",             desc: "Guided curriculum for Python, JavaScript and more" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: t.bg, display: "flex" }}>
      {/* Left panel — branding, visible on wider screens via CSS class */}
      <div className="auth-left" style={{
        flex: "0 0 44%", maxWidth: 520,
        background: t.dark ? "#0B0B10" : "#F0F0F5",
        borderRight: `1px solid ${t.border}`,
        padding: "48px 48px 40px",
        display: "flex", flexDirection: "column",
        position: "sticky", top: 0, height: "100vh", overflowY: "auto",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accent, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: "#fff", fontSize: 15, letterSpacing: "-0.03em" }}>E</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: t.t1, letterSpacing: "-0.02em", lineHeight: 1 }}>EdHub</div>
            <div style={{ fontSize: 10.5, color: t.t2, fontWeight: 500, marginTop: 1 }}>AI Learning Platform</div>
          </div>
        </div>

        {/* Hero copy — fixed distance from logo */}
        <div style={{ marginTop: 64, flexShrink: 0 }}>
          <h1 style={{ fontSize: 34, fontWeight: 800, color: t.t1, letterSpacing: "-0.04em", lineHeight: 1.15, margin: "0 0 14px" }}>
            Your intelligent<br />study companion.
          </h1>
          <p style={{ color: t.t2, fontSize: 14, lineHeight: 1.75, margin: "0 0 32px", maxWidth: 340 }}>
            AI-powered tools for notes, doubt solving, exam prep, and coding — built for students who want results.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {FEATURES.map(f => (
              <div key={f.label} style={{ display: "flex", alignItems: "flex-start", gap: 13 }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, background: t.dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)", border: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 }}>{f.icon}</div>
                <div>
                  <div style={{ color: t.t1, fontWeight: 600, fontSize: 13.5, marginBottom: 2 }}>{f.label}</div>
                  <div style={{ color: t.t2, fontSize: 12.5, lineHeight: 1.5 }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Copyright — pushed to bottom */}
        <div style={{ marginTop: "auto", paddingTop: 32, color: t.t3, fontSize: 11.5, fontWeight: 500, flexShrink: 0 }}>© BoltForge Systems · EdHub AI</div>
      </div>

      {/* Right panel — form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 24px", overflowY: "auto" }}>
        <div style={{ width: "100%", maxWidth: 380, animation: "fadeUp 0.2s ease" }}>
          {/* Mobile logo */}
          <div className="auth-mobile-logo" style={{ textAlign: "center", marginBottom: 32 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: t.accent, display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 12, fontWeight: 800, color: "#fff", fontSize: 18 }}>E</div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: t.t1, margin: 0, letterSpacing: "-0.025em" }}>EdHub AI</h1>
            <p style={{ color: t.t2, marginTop: 5, fontSize: 13 }}>Your intelligent learning platform</p>
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 700, color: t.t1, margin: "0 0 6px", letterSpacing: "-0.025em" }}>
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p style={{ color: t.t2, fontSize: 13, margin: "0 0 24px", lineHeight: 1.5 }}>
            {mode === "login" ? "Sign in to continue to EdHub AI" : "Start your AI-powered learning journey"}
          </p>

          {/* Mode switcher */}
          <div style={{ display: "flex", background: t.bg2, borderRadius: 9, padding: 3, marginBottom: 24, border: `1px solid ${t.border}` }}>
            {[["login","Sign in"],["signup","Create account"]].map(([m, label]) => (
              <button key={m} onClick={() => { setMode(m); setErr(""); }} style={{
                flex: 1, padding: "8px 14px", borderRadius: 7, border: "none",
                cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 13,
                transition: "all 0.15s",
                background: mode === m ? t.card : "transparent",
                color: mode === m ? t.t1 : t.t2,
                boxShadow: mode === m ? t.shadow : "none",
              }}>{label}</button>
            ))}
          </div>

          {/* Role selector */}
          {mode === "signup" && (
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: t.t2, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>I am a</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {["student","teacher"].map(r => (
                  <button key={r} onClick={() => setRole(r)} style={{
                    padding: "9px 12px", borderRadius: 8,
                    border: `1px solid ${role === r ? t.accent : t.border}`,
                    background: role === r ? t.accent + "0E" : t.card,
                    color: role === r ? t.accent : t.t2,
                    cursor: "pointer", fontFamily: "inherit",
                    fontWeight: 600, fontSize: 13, transition: "all 0.14s",
                  }}>{r.charAt(0).toUpperCase() + r.slice(1)}</button>
                ))}
              </div>
            </div>
          )}

          {/* Form */}
          <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
            {mode === "signup" && <Field t={t} label="Full name"><input value={form.name} onChange={u("name")} placeholder="Your full name" style={iS(t)} /></Field>}
            <Field t={t} label="Email address"><input value={form.email} onChange={u("email")} type="email" placeholder="you@email.com" style={iS(t)} /></Field>
            {mode === "signup" && role === "student" && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Field t={t} label="Grade">
                    <select value={form.grade} onChange={u("grade")} style={iS(t)}>
                      <option value="1">Grade 1 — Jr. Olympiads</option>
                      <option value="2">Grade 2 — Jr. Olympiads</option>
                      <option value="3">Grade 3 — Jr. Olympiads</option>
                      <option value="4">Grade 4 — Jr. Olympiads</option>
                      <option value="5">Grade 5 — Jr. Olympiads</option>
                      <option value="6">Grade 6 — IMO · NSO · IEO</option>
                      <option value="7">Grade 7 — IMO · NSO · IEO</option>
                      <option value="8">Grade 8 — IMO · NSO · NTSE</option>
                      <option value="9">Grade 9 — NTSE · KVPY · Olympiads</option>
                      <option value="10">Grade 10 — NTSE · KVPY · Olympiads</option>
                      <option value="11">Grade 11 — JEE · NEET · CUET · KVPY</option>
                      <option value="12">Grade 12 — JEE · NEET · CUET · NDA</option>
                    </select>
                  </Field>
                  <Field t={t} label="School"><input value={form.school} onChange={u("school")} placeholder="School name" style={iS(t)} /></Field>
                </div>
                {/* Exam chips — grade-aware */}
                <GradeExamChips t={t} grade={parseInt(form.grade)} />
              </>
            )}
            {mode === "signup" && role === "teacher" && (
              <>
                <Field t={t} label="School"><input value={form.school} onChange={u("school")} placeholder="School name" style={iS(t)} /></Field>
                <Field t={t} label="Subjects"><input value={form.subjects} onChange={u("subjects")} placeholder="e.g. Physics, Mathematics" style={iS(t)} /></Field>
              </>
            )}
            <Field t={t} label="Password">
              <input value={form.password} onChange={u("password")} type="password" onKeyDown={e => e.key === "Enter" && submit()} placeholder="Min. 6 characters" style={iS(t)} />
            </Field>
          </div>

          {storageOk !== null && storageOk !== "OK" && (
            <div style={{ color: t.E, fontSize: 12, marginTop: 12, padding: "9px 12px", background: t.E + "0E", borderRadius: 7, border: `1px solid ${t.E}24` }}>
              ⚠ Storage issue: {storageOk}
            </div>
          )}
          {err && (
            <div style={{ color: t.E, fontSize: 12.5, marginTop: 12, padding: "9px 12px", background: t.E + "0E", borderRadius: 7, border: `1px solid ${t.E}24` }}>{err}</div>
          )}

          <button onClick={submit} disabled={loading} style={{
            marginTop: 20,
            width: "100%",
            padding: "11px 16px",
            borderRadius: 9,
            border: "none",
            background: t.accent,
            color: "#fff",
            fontFamily: "inherit",
            fontWeight: 600,
            fontSize: 14,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.6 : 1,
            transition: "opacity 0.15s",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          }}>
            {loading ? <><Spinner color="#fff" /> {mode === "login" ? "Signing in…" : "Creating account…"}</> : mode === "login" ? "Sign in" : "Create account"}
          </button>

          <p style={{ textAlign: "center", color: t.t2, fontSize: 12.5, marginTop: 20 }}>
            {mode === "login" ? "Don't have an account? " : "Already have an account? "}
            <button onClick={() => { setMode(mode === "login" ? "signup" : "login"); setErr(""); }} style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 600 }}>
              {mode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}


/* ── PROFILE ─────────────────────────────────────────────────────────────────── */
function ProfilePage({ t, user, onUpdate, onBack }) {
  const [form, setForm] = useState({ ...user });
  const [saved, setSaved] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState("");
  const u = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

/* ── NOTEBOOK VIDEO PLAYER ───────────────────────────────────────────────────── */
function NotebookVideoPlayer({ t, item }) {
  const [curr, setCurr] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playRef = useRef(null);

  const scenes = (() => { try { return JSON.parse(item.content); } catch { return null; } })();

  const stop = () => { setPlaying(false); stopSpeak(); clearTimeout(playRef.current); };

  const play = () => {
    if (!scenes) return;
    setPlaying(true);
    const adv = (i) => {
      if (i >= scenes.length) { setPlaying(false); return; }
      setCurr(i);
      speak(scenes[i].narration, () => {
        playRef.current = setTimeout(() => adv(i + 1), 800);
      });
    };
    adv(curr);
  };

  useEffect(() => () => stop(), []);

  if (!scenes) return (
    <Card t={t}>
      <div style={{ color: t.t2, fontSize: 14 }}>Could not load video scenes.</div>
    </Card>
  );

  return (
    <div>
      <Card t={t} style={{ marginBottom: 14 }}>
        <div style={{ background: t.bg2, borderRadius: 12, aspectRatio: "16/9", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 28, position: "relative", overflow: "hidden", border: `1px solid ${t.border}`, marginBottom: 14 }}>
          <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at center,${t.D}12,transparent)` }} />
          <div style={{ position: "absolute", top: 12, left: 12 }}><Badge t={t} color={t.D}>Scene {curr + 1} / {scenes.length}</Badge></div>
          {playing && <div style={{ position: "absolute", top: 12, right: 12 }}><Badge t={t} color={t.E}>Playing</Badge></div>}
          <div style={{ color: t.t1, fontWeight: 800, fontSize: 20, textAlign: "center", marginBottom: 10 }}>{scenes[curr]?.title}</div>
          <div style={{ color: t.t2, fontSize: 14, textAlign: "center", maxWidth: 500, lineHeight: 1.6, marginBottom: 12 }}>{scenes[curr]?.visual}</div>
          <div style={{ padding: "8px 18px", background: t.D + "22", border: `1px solid ${t.D}44`, borderRadius: 10, color: t.D, fontSize: 13, fontWeight: 700 }}>{scenes[curr]?.keyPoint}</div>
        </div>
        <div style={{ background: t.inp, borderRadius: 10, padding: "12px 16px", marginBottom: 14, border: `1px solid ${t.inpB}` }}>
          <div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 5 }}>Narration</div>
          <div style={{ color: t.t1, fontSize: 14, lineHeight: 1.7 }}>{scenes[curr]?.narration}</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Btn t={t} variant={playing ? "danger" : "green"} onClick={playing ? stop : play} style={{ padding: "10px 22px" }}>{playing ? "Stop" : "Play All"}</Btn>
          <Btn t={t} variant="ghost" onClick={() => { stop(); setCurr(c => Math.max(0, c - 1)); }} disabled={curr === 0} style={{ padding: "10px 14px" }}>← Prev</Btn>
          <Btn t={t} variant="ghost" onClick={() => { stop(); setCurr(c => Math.min(scenes.length - 1, c + 1)); }} disabled={curr === scenes.length - 1} style={{ padding: "10px 14px" }}>Next →</Btn>
        </div>
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 8 }}>
        {scenes.map((s, i) => (
          <div key={i} onClick={() => { stop(); setCurr(i); }} style={{ padding: "10px 12px", borderRadius: 10, background: i === curr ? t.D + "22" : t.inp, border: `1px solid ${i === curr ? t.D : t.border}`, cursor: "pointer", transition: "all 0.15s" }}>
            <div style={{ color: i === curr ? t.D : t.t2, fontSize: 11, fontWeight: 700, marginBottom: 3 }}>Scene {i + 1}</div>
            <div style={{ color: t.t1, fontSize: 12, fontWeight: 600, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{s.title}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── NOTEBOOK ────────────────────────────────────────────────────────────────── */
function Notebook({ t, user }) {
  const [items, setItems] = useState([]);
  const [activeGrade, setActiveGrade] = useState(user.grade || "1");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [newNote, setNewNote] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: "", content: "", type: "note", subject: "General" });
  const [viewItem, setViewItem] = useState(null);

  const nbKey = g => `notebook-${user.id}-g${g}`;

  useEffect(() => { loadItems(); }, [activeGrade]);

  const loadItems = async () => {
    const saved = await sg(nbKey(activeGrade));
    setItems(saved || []);
  };

  const saveItems = async newItems => { await ss(nbKey(activeGrade), newItems); setItems(newItems); };

  const addItem = async () => {
    if (!noteForm.title.trim()) return;
    const item = { id: uid(), ...noteForm, grade: activeGrade, createdAt: new Date().toISOString() };
    await saveItems([item, ...items]);
    setNoteForm({ title: "", content: "", type: "note", subject: "General" });
    setNewNote(false);
  };

  const deleteItem = async id => { await saveItems(items.filter(i => i.id !== id)); if (viewItem?.id === id) setViewItem(null); };

  const updateItem = async (id, updates) => {
    const updated = items.map(i => i.id === id ? { ...i, ...updates } : i);
    await saveItems(updated);
    if (viewItem?.id === id) setViewItem(v => ({ ...v, ...updates }));
    setEditing(null);
  };

  const downloadItem = item => {
    const content = `EdHub AI Notebook\n${"=".repeat(35)}\nTitle:   ${item.title}\nType:    ${item.type}\nSubject: ${item.subject}\nGrade:   ${item.grade}\nDate:    ${new Date(item.createdAt).toLocaleDateString()}\n${"=".repeat(35)}\n\n${item.content}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${item.title.replace(/[^a-z0-9]/gi, "_")}.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const typeColor = tp => ({ note: t.B, video: t.D, code: t.O, circuit: t.C, assignment: t.E, link: t.A }[tp] || t.B);
  const gradeList = Array.from({ length: 12 }, (_, i) => String(i + 1));
  const filtered = filter === "all" ? items : items.filter(i => i.type === filter);
  const subjects = ["General", "Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English", "Robotics"];

  if (viewItem) {
    const isEditingView = editing === viewItem.id;
    return (
      <div style={{ animation: "fadeUp 0.3s ease" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <Btn t={t} variant="ghost" onClick={() => { setViewItem(null); setEditing(null); }} style={{ padding: "8px 14px", fontSize: 13 }}>← Notebook</Btn>
          <Badge t={t} color={typeColor(viewItem.type)}>{viewItem.type}</Badge>
          <Badge t={t} color={t.B}>Grade {viewItem.grade}</Badge>
          <div style={{ flex: 1 }} />
          {!isEditingView && <Btn t={t} variant="ghost" onClick={() => setEditing(viewItem.id)} style={{ padding: "8px 14px", fontSize: 13 }}>Edit</Btn>}
          {!isEditingView && <Btn t={t} variant="ghost" onClick={() => downloadItem(viewItem)} style={{ padding: "8px 14px", fontSize: 13 }}>Download</Btn>}
          {!isEditingView && <Btn t={t} variant="danger" onClick={() => deleteItem(viewItem.id)} style={{ padding: "8px 14px", fontSize: 13 }}>Delete</Btn>}
        </div>
        {isEditingView ? (
          <Card t={t}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Field t={t} label="Title"><input defaultValue={viewItem.title} id="edit-title" style={iS(t)} /></Field>
              <Field t={t} label="Content"><textarea defaultValue={viewItem.content} id="edit-content" rows={16} style={{ ...iS(t), resize: "vertical" }} /></Field>
              <div style={{ display: "flex", gap: 10 }}>
                <Btn t={t} onClick={() => updateItem(viewItem.id, { title: document.getElementById("edit-title").value, content: document.getElementById("edit-content").value })} style={{ padding: "10px 22px" }}>Save</Btn>
                <Btn t={t} variant="ghost" onClick={() => setEditing(null)} style={{ padding: "10px 22px" }}>Cancel</Btn>
              </div>
            </div>
          </Card>
        ) : viewItem.type === "video" ? (
          <NotebookVideoPlayer t={t} item={viewItem} />
        ) : (
          <Card t={t}>
            <h3 style={{ fontSize: 20, fontWeight: 900, color: t.t1, marginTop: 0, marginBottom: 8 }}>{viewItem.title}</h3>
            <div style={{ color: t.t2, fontSize: 12, marginBottom: 18 }}>{viewItem.subject} · {new Date(viewItem.createdAt).toLocaleDateString()}</div>
            <pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{viewItem.content || "No content."}</pre>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 }}>
        <div>
          <h2 style={{ fontSize: 26, fontWeight: 900, color: t.t1, margin: 0, marginBottom: 4 }}>My Notebook</h2>
          <p style={{ color: t.t2, fontSize: 14, margin: 0 }}>Each grade has its own folder. Switch grades to access different sets of notes.</p>
        </div>
        <Btn t={t} variant="blue" onClick={() => setNewNote(true)} style={{ padding: "10px 20px" }}>+ New Item</Btn>
      </div>

      {/* Grade folder tabs */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>Grade Folders</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {gradeList.map(g => (
            <button key={g} onClick={() => setActiveGrade(g)} style={{ padding: "7px 14px", borderRadius: 20, border: `2px solid ${activeGrade === g ? t.B : t.border}`, background: activeGrade === g ? t.B + "18" : t.inp, color: activeGrade === g ? t.B : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, transition: "all 0.15s" }}>
              Grade {g} {g === user.grade ? "(Current)" : ""}
            </button>
          ))}
        </div>
      </div>

      {/* Type filter */}
      <div style={{ display: "flex", gap: 6, marginBottom: 18, flexWrap: "wrap" }}>
        {["all", "note", "video", "code", "circuit", "assignment"].map(tp => (
          <button key={tp} onClick={() => setFilter(tp)} style={{ padding: "6px 14px", borderRadius: 20, border: `1px solid ${filter === tp ? typeColor(tp) : t.border}`, background: filter === tp ? typeColor(tp) + "15" : t.inp, color: filter === tp ? typeColor(tp) : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 12, transition: "all 0.15s" }}>
            {tp.charAt(0).toUpperCase() + tp.slice(1)}
          </button>
        ))}
      </div>

      {/* Add new item form */}
      {newNote && (
        <Card t={t} style={{ marginBottom: 16, border: `1px solid ${t.B}33` }}>
          <div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 14 }}>Add to Grade {activeGrade} Notebook</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
            <Field t={t} label="Title"><input value={noteForm.title} onChange={e => setNoteForm(f => ({ ...f, title: e.target.value }))} placeholder="Title..." style={iS(t)} /></Field>
            <Field t={t} label="Type"><select value={noteForm.type} onChange={e => setNoteForm(f => ({ ...f, type: e.target.value }))} style={iS(t)}><option value="note">Note</option><option value="video">Video Storyboard</option><option value="code">Code</option><option value="circuit">Circuit</option><option value="assignment">Assignment</option><option value="link">Link</option></select></Field>
            <Field t={t} label="Subject"><select value={noteForm.subject} onChange={e => setNoteForm(f => ({ ...f, subject: e.target.value }))} style={iS(t)}>{subjects.map(s => <option key={s}>{s}</option>)}</select></Field>
          </div>
          <Field t={t} label="Content" style={{ marginBottom: 14 }}><textarea value={noteForm.content} onChange={e => setNoteForm(f => ({ ...f, content: e.target.value }))} rows={5} placeholder="Paste or type content here..." style={{ ...iS(t), resize: "vertical" }} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Btn t={t} onClick={addItem} style={{ padding: "10px 22px" }}>Save to Notebook</Btn>
            <Btn t={t} variant="ghost" onClick={() => setNewNote(false)} style={{ padding: "10px 22px" }}>Cancel</Btn>
          </div>
        </Card>
      )}

      {filtered.length === 0 ? (
        <Card t={t} style={{ textAlign: "center", padding: 48 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📓</div>
          <div style={{ color: t.t1, fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Grade {activeGrade} folder is empty</div>
          <div style={{ color: t.t2, fontSize: 14 }}>Add notes, save AI-generated content, or paste code snippets here.</div>
        </Card>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14 }}>
          {filtered.map(item => (
            <Card t={t} key={item.id} glow={typeColor(item.type)} onClick={() => setViewItem(item)} style={{ cursor: "pointer" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <Badge t={t} color={typeColor(item.type)}>{item.type}</Badge>
                <button onClick={e => { e.stopPropagation(); deleteItem(item.id); }} style={{ background: "none", border: "none", color: t.t3, cursor: "pointer", fontSize: 14, padding: 2 }}>✕</button>
              </div>
              <div style={{ fontWeight: 800, color: t.t1, fontSize: 14, marginBottom: 5 }}>{item.title}</div>
              <div style={{ color: t.t2, fontSize: 12, marginBottom: 8 }}>{item.subject}</div>
              <div style={{ color: t.t2, fontSize: 12, lineHeight: 1.5, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{item.content?.slice(0, 120) || "No content"}</div>
              <div style={{ color: t.t3, fontSize: 11, marginTop: 10 }}>{new Date(item.createdAt).toLocaleDateString()}</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── UPLOAD & GENERATE ───────────────────────────────────────────────────────── */
function UploadGenerate({ t, user }) {
  const [sourceType, setSourceType] = useState("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [genType, setGenType] = useState("notes");
  const [subject, setSubject] = useState("Physics");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const [saved, setSaved] = useState(false);
  const fileRef = useRef(null);

  const loadPdf = file => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = e => {
      const bytes = new Uint8Array(e.target.result);
      let extracted = "";
      for (let i = 0; i < bytes.length; i++) {
        const c = bytes[i];
        if ((c >= 32 && c <= 126) || c === 10 || c === 13) extracted += String.fromCharCode(c);
      }
      const cleaned = extracted.replace(/[^\x20-\x7E\n]/g, " ").replace(/ {3,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      setText(cleaned.slice(0, 8000));
    };
    reader.readAsArrayBuffer(file);
  };

  const fetchUrl = async () => {
    if (!url.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`);
      const html = await res.text();
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      tmp.querySelectorAll("script,style,nav,footer,header").forEach(el => el.remove());
      const plain = (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim().slice(0, 8000);
      setText(plain);
    } catch { setText("Could not fetch URL. Please paste the text manually instead."); }
    setLoading(false);
  };

  const generate = async () => {
    const src = text.trim();
    if (!src) return;
    setLoading(true); setResult("");
    const baseInfo = `Subject: ${subject}${topic ? `, Topic: ${topic}` : ""}\n\nSource Content:\n${src.slice(0, 6000)}`;

    if (genType === "notes") {
      const res = await ai(
        `You are a school notes writer for ${gradeCtx(user.grade || "9")}. CONTENT RULES: Only include grade-appropriate content. FORMATTING RULES: No markdown symbols (#, *, **, _, backticks, |). Section headings in PLAIN CAPITALS followed by colon. Plain numbered lists. Clean readable plain text only.`,
        [{ role: "user", content: `${baseInfo}\n\nGenerate structured study notes from this content.` }], 2000
      );
      setResult(cleanMD(res));
    } else if (genType === "video") {
      const res = await ai(
        `You are an educational video script writer for ${gradeCtx(user.grade || "9")}. Return ONLY valid JSON array. Format: [{"title":"Scene Title","narration":"2-3 sentences","visual":"what appears on screen","keyPoint":"core takeaway"}]`,
        [{ role: "user", content: `${baseInfo}\n\nCreate a 6-scene explainer video storyboard from this content.` }], 1800
      );
      try { setResult(JSON.stringify(JSON.parse(res.replace(/```json|```/g, "").trim()), null, 2)); }
      catch { setResult(cleanMD(res)); }
    } else if (genType === "test") {
      const res = await ai(
        `You are a test creator for ${gradeCtx(user.grade || "9")}. Return ONLY valid JSON. Format: {"title":"Test Title","questions":[{"q":"question text","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"A","explanation":"why this answer is correct"}]}`,
        [{ role: "user", content: `${baseInfo}\n\nCreate a 10-question multiple choice test from this content.` }], 2000
      );
      try { setResult(JSON.stringify(JSON.parse(res.replace(/```json|```/g, "").trim()), null, 2)); }
      catch { setResult(cleanMD(res)); }
    } else if (genType === "quiz") {
      const res = await ai(
        `You are a quiz creator for ${gradeCtx(user.grade || "9")}. Return ONLY valid JSON. Format: {"title":"Quiz Title","questions":[{"q":"question","answer":"model answer","hint":"one-word hint"}]}`,
        [{ role: "user", content: `${baseInfo}\n\nCreate a 8-question short answer quiz from this content.` }], 1600
      );
      try { setResult(JSON.stringify(JSON.parse(res.replace(/```json|```/g, "").trim()), null, 2)); }
      catch { setResult(cleanMD(res)); }
    }
    setLoading(false);
  };

  const saveToNotebook = async () => {
    const key = `notebook-${user.id}-g${user.grade}`;
    const existing = (await sg(key)) || [];
    const item = { id: uid(), title: topic || `${genType} from ${subject}`, content: result, type: genType === "notes" ? "note" : genType, subject, grade: user.grade, createdAt: new Date().toISOString() };
    await ss(key, [item, ...existing]);
    setSaved(true); setTimeout(() => setSaved(false), 2500);
  };

  const downloadResult = () => {
    const blob = new Blob([result], { type: "text/plain" });
    const url2 = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url2; a.download = `${topic || genType}_${subject}.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url2);
  };

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <PageTitle t={t} sub="Upload a PDF, paste a URL, or type text — then generate notes, videos, tests, or quizzes.">Upload & Generate</PageTitle>

      <Card t={t} style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 12 }}>Choose your source</div>
        <Tabs t={t} tabs={[{ id: "text", label: "Paste Text" }, { id: "pdf", label: "Upload PDF" }, { id: "url", label: "Webpage URL" }]} active={sourceType} onSelect={setSourceType} />

        {sourceType === "text" && <Field t={t} label="Paste chapter text, transcript, or any content"><textarea value={text} onChange={e => setText(e.target.value)} rows={8} placeholder="Paste your text content here..." style={{ ...iS(t), resize: "vertical" }} /></Field>}

        {sourceType === "pdf" && (
          <div>
            <input type="file" accept=".pdf,.txt" ref={fileRef} style={{ display: "none" }} onChange={e => e.target.files[0] && loadPdf(e.target.files[0])} />
            <div onClick={() => fileRef.current.click()} style={{ border: `2px dashed ${t.inpB}`, borderRadius: 12, padding: "32px 20px", textAlign: "center", cursor: "pointer", marginBottom: 12, background: t.inp }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>📄</div>
              <div style={{ color: t.t1, fontWeight: 700, marginBottom: 4 }}>{fileName || "Click to upload PDF or TXT file"}</div>
              <div style={{ color: t.t2, fontSize: 13 }}>Text-based PDFs only. Scanned images are not supported.</div>
            </div>
            {text && <div style={{ color: t.C, fontSize: 13, fontWeight: 600 }}>Extracted {text.length} characters from {fileName}</div>}
          </div>
        )}

        {sourceType === "url" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/article" style={{ ...iS(t), flex: 1 }} />
              <Btn t={t} variant="blue" onClick={fetchUrl} disabled={loading || !url.trim()} style={{ padding: "11px 20px" }}>{loading ? <Spinner /> : "Fetch"}</Btn>
            </div>
            <div style={{ color: t.A, fontSize: 12, marginBottom: 12 }}>Note: Some websites block external fetches. If it fails, copy and paste the page text manually.</div>
            {text && <Field t={t} label="Fetched content (editable)"><textarea value={text} onChange={e => setText(e.target.value)} rows={6} style={{ ...iS(t), resize: "vertical" }} /></Field>}
          </div>
        )}
      </Card>

      <Card t={t} style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 12 }}>What do you want to generate?</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10, marginBottom: 16 }}>
          {[{ id: "notes", label: "Study Notes", color: t.B }, { id: "video", label: "Video Storyboard", color: t.D }, { id: "test", label: "MCQ Test", color: t.E }, { id: "quiz", label: "Short Quiz", color: t.C }].map(g => (
            <button key={g.id} onClick={() => setGenType(g.id)} style={{ padding: "14px 10px", borderRadius: 12, border: `2px solid ${genType === g.id ? g.color : t.border}`, background: genType === g.id ? g.color + "15" : t.inp, color: genType === g.id ? g.color : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, transition: "all 0.15s" }}>{g.label}</button>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <Field t={t} label="Subject"><select value={subject} onChange={e => setSubject(e.target.value)} style={iS(t)}>{["Physics", "Mathematics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English", "Robotics"].map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field t={t} label="Topic (optional)"><input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Chapter or topic name..." style={iS(t)} /></Field>
        </div>
        <Btn t={t} onClick={generate} disabled={loading || !text.trim()} full style={{ padding: "13px", fontSize: 15 }}>{loading ? <><Spinner /> &nbsp;Generating...</> : `Generate ${genType === "notes" ? "Study Notes" : genType === "video" ? "Video Storyboard" : genType === "test" ? "MCQ Test" : "Quiz"}`}</Btn>
      </Card>

      {result && (
        <Card t={t} glow={t.C}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 800, color: t.t1, fontSize: 16 }}>{genType === "notes" ? "Study Notes" : genType === "video" ? "Video Storyboard" : genType === "test" ? "MCQ Test" : "Quiz"} — {subject}</div>
              <div style={{ color: t.t2, fontSize: 13, marginTop: 3 }}>Grade {user.grade} · Generated from {sourceType}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn t={t} variant="green" onClick={saveToNotebook} style={{ fontSize: 13, padding: "8px 14px" }}>{saved ? "Saved!" : "Save to Notebook"}</Btn>
              <Btn t={t} variant="ghost" onClick={downloadResult} style={{ fontSize: 13, padding: "8px 14px" }}>Download</Btn>
            </div>
          </div>
          <ResultViewer t={t} result={result} genType={genType} user={user} />
        </Card>
      )}
    </div>
  );
}

function ResultViewer({ t, result, genType, user }) {
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  if (genType === "test") {
    try {
      const data = JSON.parse(result);
      const score = submitted ? data.questions.filter((q, i) => answers[i] === q.answer[0]).length : 0;
      return (
        <div>
          <div style={{ fontWeight: 800, color: t.t1, fontSize: 16, marginBottom: 16 }}>{data.title}</div>
          {data.questions?.map((q, i) => (
            <div key={i} style={{ marginBottom: 18, padding: "14px 16px", borderRadius: 12, background: t.inp, border: `1px solid ${submitted ? (answers[i] === q.answer[0] ? t.C + "40" : t.E + "40") : t.border}` }}>
              <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 10 }}>{i + 1}. {q.q}</div>
              {q.options?.map((opt, j) => {
                const letter = ["A", "B", "C", "D"][j];
                const isSelected = answers[i] === letter;
                const isCorrect = submitted && letter === q.answer[0];
                const isWrong = submitted && isSelected && letter !== q.answer[0];
                return <div key={j} onClick={() => !submitted && setAnswers(a => ({ ...a, [i]: letter }))} style={{ padding: "8px 12px", borderRadius: 8, marginBottom: 5, cursor: submitted ? "default" : "pointer", border: `1px solid ${isCorrect ? t.C : isWrong ? t.E : isSelected ? t.B : t.border}`, background: isCorrect ? t.C + "15" : isWrong ? t.E + "15" : isSelected ? t.B + "15" : "transparent", color: isCorrect ? t.C : isWrong ? t.E : isSelected ? t.B : t.t2, fontSize: 13, fontWeight: isSelected || isCorrect ? 700 : 400 }}>{opt}</div>;
              })}
              {submitted && <div style={{ color: t.B, fontSize: 12, marginTop: 6, fontStyle: "italic" }}>{q.explanation}</div>}
            </div>
          ))}
          {!submitted ? <Btn t={t} variant="blue" onClick={() => setSubmitted(true)} style={{ padding: "11px 28px" }}>Submit Answers</Btn>
            : <div style={{ padding: "16px", background: t.C + "15", borderRadius: 12, border: `1px solid ${t.C}40` }}><div style={{ fontWeight: 800, color: t.C, fontSize: 18 }}>Score: {score}/{data.questions?.length}</div><div style={{ color: t.t2, fontSize: 13 }}>Keep practicing to improve!</div></div>}
        </div>
      );
    } catch {}
  }

  if (genType === "quiz") {
    try {
      const data = JSON.parse(result);
      return (
        <div>
          <div style={{ fontWeight: 800, color: t.t1, fontSize: 16, marginBottom: 16 }}>{data.title}</div>
          {data.questions?.map((q, i) => (
            <div key={i} style={{ marginBottom: 16, padding: "14px 16px", borderRadius: 12, background: t.inp, border: `1px solid ${t.border}` }}>
              <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 8 }}>{i + 1}. {q.q}</div>
              <textarea placeholder="Write your answer here..." rows={3} style={{ ...iS(t), resize: "vertical", fontSize: 13 }} />
              <details style={{ marginTop: 8 }}><summary style={{ color: t.B, fontSize: 12, cursor: "pointer" }}>Show Answer</summary><div style={{ color: t.C, fontSize: 13, marginTop: 6, lineHeight: 1.6 }}>{q.answer}</div></details>
            </div>
          ))}
        </div>
      );
    } catch {}
  }

  return <pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{result}</pre>;
}

/* ── TEACHER PORTAL ──────────────────────────────────────────────────────────── */
function TeacherPortal({ t, user }) {
  const [tab, setTab] = useState("classrooms");
  const [classrooms, setClassrooms] = useState([]);
  const [creating, setCreating] = useState(false);
  const [newClass, setNewClass] = useState({ name: "", grade: "9", subject: "Physics", description: "" });
  const [selectedClass, setSelectedClass] = useState(null);
  const [classStudents, setClassStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [creating2, setCreating2] = useState(false);
  const [newAssign, setNewAssign] = useState({ title: "", type: "assignment", description: "", dueDate: "" });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [aiQ, setAiQ] = useState("");

  useEffect(() => { loadClassrooms(); }, []);

  const tcKey = () => `teacher-classrooms-${user.id}`;
  const assignKey = cid => `classroom-assignments-${cid}`;
  const membersKey = cid => `classroom-members-${cid}`;

  const loadClassrooms = async () => {
    const ids = (await sg(tcKey())) || [];
    const rooms = await Promise.all(ids.map(id => sg(`classroom-${id}`)));
    setClassrooms(rooms.filter(Boolean));
  };

  const createClassroom = async () => {
    if (!newClass.name.trim()) return;
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const room = { id: uid(), ...newClass, teacherId: user.id, teacherName: user.name, inviteCode: code, createdAt: new Date().toISOString() };
    await ss(`classroom-${room.id}`, room);
    await ss(`invite-${code}`, room.id);
    const ids = (await sg(tcKey())) || [];
    await ss(tcKey(), [room.id, ...ids]);
    setClassrooms(c => [room, ...c]);
    setNewClass({ name: "", grade: "9", subject: "Physics", description: "" });
    setCreating(false);
  };

  const openClass = async room => {
    setSelectedClass(room);
    const members = (await sg(membersKey(room.id))) || [];
    setClassStudents(members);
    const assigns = (await sg(assignKey(room.id))) || [];
    setAssignments(assigns);
    setTab("manage");
  };

  const createAssignment = async () => {
    if (!newAssign.title.trim() || !selectedClass) return;
    const assign = { id: uid(), ...newAssign, classroomId: selectedClass.id, createdAt: new Date().toISOString(), submissions: [] };
    const updated = [assign, ...assignments];
    await ss(assignKey(selectedClass.id), updated);
    setAssignments(updated);
    setNewAssign({ title: "", type: "assignment", description: "", dueDate: "" });
    setCreating2(false);
  };

  const deleteAssignment = async id => {
    const updated = assignments.filter(a => a.id !== id);
    await ss(assignKey(selectedClass.id), updated);
    setAssignments(updated);
  };

  const getAiHelp = async () => {
    if (!aiQ.trim()) return;
    setAiLoading(true);
    const res = await ai(
      `You are an AI assistant for teachers. Provide actionable teaching insights, lesson plans, quiz ideas, and classroom strategies. Be specific and practical. Do NOT use markdown symbols. Write in clean plain text with clear section headings in CAPITALS.`,
      [{ role: "user", content: aiQ }], 1000
    );
    setAiResult(cleanMD(res)); setAiLoading(false);
  };

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <PageTitle t={t} sub={`Teacher portal for ${user.name} · ${user.school}`}>Teacher Portal</PageTitle>
      <Tabs t={t} tabs={[{ id: "classrooms", label: "My Classrooms" }, { id: "manage", label: selectedClass ? `Manage: ${selectedClass.name}` : "Manage Class" }, { id: "ai", label: "AI Teaching Assistant" }]} active={tab} onSelect={setTab} color={t.D} />

      {tab === "classrooms" && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
            <Btn t={t} variant="violet" onClick={() => setCreating(c => !c)} style={{ padding: "10px 20px" }}>{creating ? "Cancel" : "+ Create Classroom"}</Btn>
          </div>
          {creating && (
            <Card t={t} style={{ marginBottom: 16, border: `1px solid ${t.D}33` }}>
              <div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 14 }}>New Classroom</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <Field t={t} label="Class Name"><input value={newClass.name} onChange={e => setNewClass(c => ({ ...c, name: e.target.value }))} placeholder="e.g. Grade 9 Physics A" style={iS(t)} /></Field>
                <Field t={t} label="Subject"><select value={newClass.subject} onChange={e => setNewClass(c => ({ ...c, subject: e.target.value }))} style={iS(t)}>{["Physics", "Mathematics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English"].map(s => <option key={s}>{s}</option>)}</select></Field>
                <Field t={t} label="Grade"><select value={newClass.grade} onChange={e => setNewClass(c => ({ ...c, grade: e.target.value }))} style={iS(t)}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>Grade {i + 1}</option>)}</select></Field>
                <Field t={t} label="Description (optional)"><input value={newClass.description} onChange={e => setNewClass(c => ({ ...c, description: e.target.value }))} placeholder="Brief description..." style={iS(t)} /></Field>
              </div>
              <Btn t={t} variant="violet" onClick={createClassroom} style={{ padding: "10px 22px" }}>Create Classroom</Btn>
            </Card>
          )}
          {classrooms.length === 0 ? (
            <Card t={t} style={{ textAlign: "center", padding: 48 }}>
              <div style={{ color: t.t1, fontWeight: 700, fontSize: 16, marginBottom: 6 }}>No classrooms yet</div>
              <div style={{ color: t.t2, fontSize: 14 }}>Create your first classroom and share the invite code with students.</div>
            </Card>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 14 }}>
              {classrooms.map(room => (
                <Card t={t} key={room.id} glow={t.D}>
                  <div style={{ fontWeight: 800, color: t.t1, fontSize: 16, marginBottom: 5 }}>{room.name}</div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                    <Badge t={t} color={t.D}>{room.subject}</Badge>
                    <Badge t={t} color={t.B}>Grade {room.grade}</Badge>
                  </div>
                  {room.description && <div style={{ color: t.t2, fontSize: 13, marginBottom: 10 }}>{room.description}</div>}
                  <div style={{ background: t.bg2, borderRadius: 10, padding: "10px 14px", marginBottom: 12, border: `1px solid ${t.border}` }}>
                    <div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>Invite Code</div>
                    <div style={{ fontWeight: 900, color: t.D, fontSize: 22, letterSpacing: 4 }}>{room.inviteCode}</div>
                    <div style={{ color: t.t2, fontSize: 11, marginTop: 3 }}>Share this code with students to join</div>
                  </div>
                  <Btn t={t} variant="violet" onClick={() => openClass(room)} full style={{ padding: "10px", fontSize: 13 }}>Manage Class</Btn>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "manage" && !selectedClass && (
        <Card t={t} style={{ textAlign: "center", padding: 40 }}>
          <div style={{ color: t.t2 }}>Select a classroom from the "My Classrooms" tab to manage it.</div>
        </Card>
      )}

      {tab === "manage" && selectedClass && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div><div style={{ fontWeight: 800, color: t.t1, fontSize: 18 }}>{selectedClass.name}</div><div style={{ color: t.t2, fontSize: 13 }}>{selectedClass.subject} · Grade {selectedClass.grade} · Invite code: <span style={{ color: t.D, fontWeight: 700 }}>{selectedClass.inviteCode}</span></div></div>
            <Btn t={t} variant="violet" onClick={() => { setCreating2(c => !c); }} style={{ padding: "10px 18px" }}>{creating2 ? "Cancel" : "+ Assign Work"}</Btn>
          </div>
          {creating2 && (
            <Card t={t} style={{ marginBottom: 16, border: `1px solid ${t.D}33` }}>
              <div style={{ fontWeight: 700, color: t.t1, fontSize: 15, marginBottom: 14 }}>Create Assignment / Test / Quiz</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
                <Field t={t} label="Title"><input value={newAssign.title} onChange={e => setNewAssign(a => ({ ...a, title: e.target.value }))} placeholder="Assignment title..." style={iS(t)} /></Field>
                <Field t={t} label="Type"><select value={newAssign.type} onChange={e => setNewAssign(a => ({ ...a, type: e.target.value }))} style={iS(t)}><option value="assignment">Assignment</option><option value="test">Test</option><option value="quiz">Quiz</option><option value="project">Project</option></select></Field>
                <Field t={t} label="Due Date"><input type="date" value={newAssign.dueDate} onChange={e => setNewAssign(a => ({ ...a, dueDate: e.target.value }))} style={iS(t)} /></Field>
              </div>
              <Field t={t} label="Description / Instructions" style={{ marginBottom: 12 }}><textarea value={newAssign.description} onChange={e => setNewAssign(a => ({ ...a, description: e.target.value }))} rows={4} placeholder="Describe the task, questions to answer, or instructions..." style={{ ...iS(t), resize: "vertical" }} /></Field>
              <Btn t={t} variant="violet" onClick={createAssignment} style={{ padding: "10px 22px" }}>Assign to Class</Btn>
            </Card>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: 16 }}>
            <Card t={t} style={{ padding: 18 }}>
              <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 12 }}>Students ({classStudents.length})</div>
              {classStudents.length === 0 ? <div style={{ color: t.t2, fontSize: 13 }}>No students have joined yet.</div> : classStudents.map((s, i) => <div key={i} style={{ padding: "8px 0", borderBottom: `1px solid ${t.border}`, color: t.t1, fontSize: 13 }}>{s.name}<div style={{ color: t.t2, fontSize: 11 }}>{s.email}</div></div>)}
            </Card>
            <div>
              <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 12 }}>Assigned Work ({assignments.length})</div>
              {assignments.length === 0 ? <Card t={t} style={{ textAlign: "center", padding: 32 }}><div style={{ color: t.t2 }}>No assignments yet. Click "Assign Work" to create one.</div></Card>
                : assignments.map(a => (
                  <Card t={t} key={a.id} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div>
                        <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 5 }}>{a.title}</div>
                        <div style={{ display: "flex", gap: 8, marginBottom: 6 }}><Badge t={t} color={a.type === "test" ? t.E : a.type === "quiz" ? t.C : t.D}>{a.type}</Badge>{a.dueDate && <span style={{ color: t.t2, fontSize: 12 }}>Due: {new Date(a.dueDate).toLocaleDateString()}</span>}</div>
                        <div style={{ color: t.t2, fontSize: 13 }}>{a.description}</div>
                      </div>
                      <button onClick={() => deleteAssignment(a.id)} style={{ background: "none", border: "none", color: t.t3, cursor: "pointer", fontSize: 14 }}>✕</button>
                    </div>
                  </Card>
                ))}
            </div>
          </div>
        </div>
      )}

      {tab === "ai" && (
        <div>
          <Card t={t} style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 700, color: t.t1, fontSize: 15, marginBottom: 10 }}>AI Teaching Assistant</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              {["Create a Grade 9 Physics quiz on Newton's Laws", "How to re-explain photosynthesis to struggling students?", "Suggest 5 engaging activities for Grade 8 Math", "Generate a 1-week lesson plan outline"].map(q => (
                <button key={q} onClick={() => setAiQ(q)} style={{ background: t.inp, color: t.t2, border: `1px solid ${t.border}`, borderRadius: 16, padding: "6px 12px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>{q}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <textarea value={aiQ} onChange={e => setAiQ(e.target.value)} rows={3} placeholder="Ask for lesson plans, quiz ideas, teaching strategies, or classroom activities..." style={{ ...iS(t), flex: 1, resize: "none" }} />
              <Btn t={t} variant="violet" onClick={getAiHelp} disabled={aiLoading || !aiQ.trim()} style={{ padding: "11px 20px", alignSelf: "stretch" }}>{aiLoading ? <Spinner /> : "Ask AI"}</Btn>
            </div>
          </Card>
          {aiResult && <Card t={t} glow={t.D}><pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{aiResult}</pre></Card>}
        </div>
      )}
    </div>
  );
}

/* ── STUDENT CLASSROOM SECTION ───────────────────────────────────────────────── */
function MyClassrooms({ t, user }) {
  const [code, setCode] = useState("");
  const [classrooms, setClassrooms] = useState([]);
  const [msg, setMsg] = useState("");
  const [selected, setSelected] = useState(null);
  const [assignments, setAssignments] = useState([]);

  const scKey = () => `student-classrooms-${user.id}`;

  useEffect(() => { loadClassrooms(); }, []);

  const loadClassrooms = async () => {
    const ids = (await sg(scKey())) || [];
    const rooms = await Promise.all(ids.map(id => sg(`classroom-${id}`)));
    setClassrooms(rooms.filter(Boolean));
  };

  const joinClass = async () => {
    if (!code.trim()) return;
    const cid = await sg(`invite-${code.toUpperCase()}`);
    if (!cid) { setMsg("Invalid invite code. Please check with your teacher."); return; }
    const room = await sg(`classroom-${cid}`);
    if (!room) { setMsg("Classroom not found."); return; }
    const ids = (await sg(scKey())) || [];
    if (ids.includes(cid)) { setMsg("You have already joined this classroom."); return; }
    await ss(scKey(), [cid, ...ids]);
    const membersKey = `classroom-members-${cid}`;
    const members = (await sg(membersKey)) || [];
    await ss(membersKey, [...members, { id: user.id, name: user.name, email: user.email }]);
    setClassrooms(c => [room, ...c]);
    setCode(""); setMsg(`Joined "${room.name}" successfully!`);
    setTimeout(() => setMsg(""), 3000);
  };

  const openClass = async room => {
    setSelected(room);
    const assigns = (await sg(`classroom-assignments-${room.id}`)) || [];
    setAssignments(assigns);
  };

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <PageTitle t={t} sub="Join classrooms with invite codes and view assignments from your teachers.">My Classrooms</PageTitle>
      <Card t={t} style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 10 }}>Join a Classroom</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Enter invite code (e.g. AB12CD)" style={{ ...iS(t), flex: 1, textTransform: "uppercase", letterSpacing: 2, fontWeight: 700, fontSize: 16 }} />
          <Btn t={t} variant="blue" onClick={joinClass} style={{ padding: "11px 22px" }}>Join</Btn>
        </div>
        {msg && <div style={{ color: msg.includes("success") ? t.C : t.E, fontSize: 13, marginTop: 10 }}>{msg}</div>}
      </Card>

      {selected ? (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <Btn t={t} variant="ghost" onClick={() => setSelected(null)} style={{ padding: "8px 14px", fontSize: 13 }}>← All Classes</Btn>
            <div style={{ fontWeight: 800, color: t.t1, fontSize: 18 }}>{selected.name}</div>
            <Badge t={t} color={t.B}>{selected.subject}</Badge>
          </div>
          <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 12 }}>Assignments ({assignments.length})</div>
          {assignments.length === 0 ? <Card t={t} style={{ textAlign: "center", padding: 32 }}><div style={{ color: t.t2 }}>No assignments posted yet.</div></Card>
            : assignments.map(a => (
              <Card t={t} key={a.id} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 700, color: t.t1, fontSize: 15, marginBottom: 5 }}>{a.title}</div>
                    <div style={{ display: "flex", gap: 8, marginBottom: 6 }}><Badge t={t} color={a.type === "test" ? t.E : a.type === "quiz" ? t.C : t.D}>{a.type}</Badge>{a.dueDate && <span style={{ color: t.A, fontSize: 12, fontWeight: 700 }}>Due: {new Date(a.dueDate).toLocaleDateString()}</span>}</div>
                    <div style={{ color: t.t2, fontSize: 14, lineHeight: 1.65 }}>{a.description}</div>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      ) : (
        classrooms.length === 0 ? (
          <Card t={t} style={{ textAlign: "center", padding: 48 }}>
            <div style={{ color: t.t1, fontWeight: 700, fontSize: 16, marginBottom: 6 }}>No classrooms joined yet</div>
            <div style={{ color: t.t2, fontSize: 14 }}>Enter an invite code from your teacher above to join a classroom.</div>
          </Card>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14 }}>
            {classrooms.map(room => (
              <Card t={t} key={room.id} glow={t.B} onClick={() => openClass(room)} style={{ cursor: "pointer" }}>
                <div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 6 }}>{room.name}</div>
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}><Badge t={t} color={t.B}>{room.subject}</Badge><Badge t={t} color={t.A}>Grade {room.grade}</Badge></div>
                <div style={{ color: t.t2, fontSize: 13 }}>Teacher: {room.teacherName}</div>
                <div style={{ color: t.B, fontSize: 13, fontWeight: 700, marginTop: 10 }}>View Assignments →</div>
              </Card>
            ))}
          </div>
        )
      )}
    </div>
  );
}

/* ── REMAINING STUDENT PAGES (Classroom Capture, Notes, Videos, Mistakes, Doubt, Robotics) ─ */
function Classroom({ t, user }) {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [subject, setSubject] = useState("Physics");
  const [secs, setSecs] = useState(0);
  const [summary, setSummary] = useState("");
  const [loadingSum, setLoadingSum] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState("record");
  const [viewItem, setViewItem] = useState(null);
  const recRef = useRef(null); const timerRef = useRef(null);
  const subjects = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English", "Robotics"];
  const histKey = `transcripts-${user.id}`;

  useEffect(() => {
    sg(histKey).then(h => { if (h) setHistory(h); });
  }, []);

  const startRec = () => {
    if (!SR) { alert("Speech recognition requires Chrome browser."); return; }
    const rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US";
    rec.onresult = e => { let fin = "", int = ""; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript + " "; else int = e.results[i][0].transcript; } if (fin) setTranscript(p => p + fin); setInterim(int); };
    rec.onerror = () => {}; rec.start(); recRef.current = rec;
    setRecording(true); setSecs(0); timerRef.current = setInterval(() => setSecs(s => s + 1), 1000);
  };

  const stopRec = () => { recRef.current?.stop(); clearInterval(timerRef.current); setRecording(false); setInterim(""); };

  const genSummary = async () => {
    if (!transcript) return; setLoadingSum(true);
    const r = await ai(`You are an educational AI for ${gradeCtx(user.grade)}. Create a class summary with three sections: KEY CONCEPTS, IMPORTANT DEFINITIONS, EXAM-ORIENTED POINTS. No markdown symbols. Plain CAPITALS for headings. Clean plain text only.`, [{ role: "user", content: `Subject: ${subject}\n\n${transcript}` }], 800);
    setSummary(cleanMD(r)); setLoadingSum(false);
  };

  const saveTranscript = async () => {
    const entry = { id: uid(), subject, transcript, summary, date: new Date().toISOString(), duration: secs, wordCount: transcript.split(" ").filter(Boolean).length };
    const newHistory = [entry, ...history.slice(0, 29)];
    setHistory(newHistory);
    await ss(histKey, newHistory);
    setSavedMsg("Saved!"); setTimeout(() => setSavedMsg(""), 2500);
  };

  const clearCurrent = () => { setTranscript(""); setSummary(""); setSecs(0); };

  const downloadTranscript = (item) => {
    const text = `EdHub AI — Class Transcript\n${"=".repeat(36)}\nSubject: ${item.subject}\nDate:    ${new Date(item.date).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}\nWords:   ${item.wordCount}\n${"=".repeat(36)}\n\nTRANSCRIPT:\n${item.transcript}${item.summary ? "\n\nAI SUMMARY:\n" + item.summary : ""}`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = (item.subject + "_Transcript_" + new Date(item.date).toLocaleDateString().split("/").join("_") + ".txt");
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ fontSize: 26, fontWeight: 900, color: t.t1, margin: 0 }}>Transcripts</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {["record", "transcripts"].map(tb => (
            <button key={tb} onClick={() => { setTab(tb); setViewItem(null); }} style={{ padding: "8px 18px", borderRadius: 24, border: `1px solid ${tab === tb ? t.B : t.border}`, background: tab === tb ? t.B + "18" : t.inp, color: tab === tb ? t.B : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, transition: "all 0.15s" }}>
              {tb === "record" ? "Record" : `Transcripts (${history.length})`}
            </button>
          ))}
        </div>
      </div>

      {tab === "record" && <>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
          <Field t={t} label="Subject"><select value={subject} onChange={e => setSubject(e.target.value)} style={iS(t)}>{subjects.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Card t={t} style={{ padding: 16 }}><div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>Date</div><div style={{ color: t.t1, fontWeight: 700 }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</div></Card>
        </div>
        <Card t={t} glow={recording ? t.E : t.B} style={{ textAlign: "center", padding: 40, marginBottom: 14 }}>
          <div style={{ fontSize: 58, fontWeight: 900, color: recording ? t.E : t.B, fontVariantNumeric: "tabular-nums", letterSpacing: 2, marginBottom: 12 }}>{fmt(secs)}</div>
          {recording && <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 3, height: 34, marginBottom: 14 }}>{Array.from({ length: 22 }).map((_, i) => <div key={i} style={{ width: 3, borderRadius: 2, background: t.E, animation: `audiobar${i % 4} ${0.4 + (i % 5) * 0.1}s ease-in-out infinite alternate`, minHeight: 4 }} />)}</div>}
          {!recording && <div style={{ color: t.t2, fontSize: 14, marginBottom: 20 }}>Click Start to begin live transcription</div>}
          {interim && <div style={{ color: t.t2, fontStyle: "italic", fontSize: 13, marginBottom: 14 }}>{interim}</div>}
          <Btn t={t} variant={recording ? "danger" : "blue"} onClick={recording ? stopRec : startRec} style={{ padding: "13px 40px", fontSize: 15, borderRadius: 50 }}>{recording ? "Stop Recording" : "Start Recording"}</Btn>
        </Card>
        {transcript && <Card t={t} style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ fontWeight: 800, color: t.t1 }}>Transcript — {subject}</div>
            <span style={{ color: t.t2, fontSize: 12 }}>{transcript.split(" ").filter(Boolean).length} words · {fmt(secs)}</span>
          </div>
          <div style={{ color: t.t2, fontSize: 14, lineHeight: 1.8, maxHeight: 220, overflowY: "auto", padding: "12px 14px", background: t.inp, borderRadius: 10, border: `1px solid ${t.inpB}`, marginBottom: 12 }}>{transcript}</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Btn t={t} onClick={genSummary} disabled={loadingSum} style={{ fontSize: 13, padding: "9px 16px" }}>{loadingSum ? <Spinner color="#0F172A" /> : "Generate AI Summary"}</Btn>
            <Btn t={t} variant="ghost" onClick={saveTranscript} style={{ fontSize: 13, padding: "9px 16px" }}>{savedMsg || "Save Transcript"}</Btn>
            <Btn t={t} variant="ghost" onClick={clearCurrent} style={{ fontSize: 13, padding: "9px 16px" }}>Clear</Btn>
          </div>
        </Card>}
        {summary && <Card t={t} glow={t.C}><div style={{ fontWeight: 800, color: t.t1, marginBottom: 10 }}>AI Class Summary</div><pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{summary}</pre></Card>}
      </>}

      {tab === "transcripts" && <>
        {viewItem ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <Btn t={t} variant="ghost" onClick={() => setViewItem(null)} style={{ padding: "8px 14px", fontSize: 13 }}>← Transcripts</Btn>
              <div style={{ fontWeight: 800, color: t.t1, fontSize: 17 }}>{viewItem.subject}</div>
              <Badge t={t} color={t.B}>{new Date(viewItem.date).toLocaleDateString()}</Badge>
              <div style={{ flex: 1 }} />
              <Btn t={t} variant="ghost" onClick={() => downloadTranscript(viewItem)} style={{ fontSize: 13, padding: "8px 14px" }}>Download</Btn>
            </div>
            <Card t={t} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 16, marginBottom: 14, flexWrap: "wrap" }}>
                {[["Subject", viewItem.subject, t.B], ["Words", viewItem.wordCount, t.A], ["Duration", fmt(viewItem.duration || 0), t.C], ["Date", new Date(viewItem.date).toLocaleDateString(), t.D]].map(([l, v, c]) => (
                  <div key={l} style={{ padding: "10px 16px", background: c + "12", borderRadius: 10, border: `1px solid ${c}30` }}>
                    <div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 3 }}>{l}</div>
                    <div style={{ color: c, fontWeight: 800, fontSize: 15 }}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>Full Transcript</div>
              <div style={{ color: t.t1, fontSize: 14, lineHeight: 1.85, background: t.inp, borderRadius: 10, padding: "14px 16px", border: `1px solid ${t.inpB}`, maxHeight: 360, overflowY: "auto" }}>{viewItem.transcript}</div>
            </Card>
            {viewItem.summary && (
              <Card t={t} glow={t.C}>
                <div style={{ fontWeight: 800, color: t.t1, marginBottom: 10 }}>AI Summary</div>
                <pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{viewItem.summary}</pre>
              </Card>
            )}
          </div>
        ) : history.length === 0 ? (
          <Card t={t} style={{ textAlign: "center", padding: 48 }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🎙️</div>
            <div style={{ color: t.t1, fontWeight: 700, fontSize: 16, marginBottom: 6 }}>No transcripts saved yet</div>
            <div style={{ color: t.t2, fontSize: 14 }}>Record a class and click "Save Transcript" — it will appear here.</div>
          </Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {history.map(item => (
              <Card t={t} key={item.id} onClick={() => setViewItem(item)} style={{ cursor: "pointer" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 6 }}>{item.subject} Class</div>
                    <div style={{ display: "flex", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <Badge t={t} color={t.B}>{item.subject}</Badge>
                      <span style={{ color: t.t2, fontSize: 12 }}>{item.wordCount} words</span>
                      <span style={{ color: t.t2, fontSize: 12 }}>{fmt(item.duration || 0)}</span>
                      {item.summary && <Badge t={t} color={t.C}>Has Summary</Badge>}
                    </div>
                    <div style={{ color: t.t3, fontSize: 11 }}>{new Date(item.date).toLocaleString()}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <Btn t={t} variant="ghost" onClick={e => { e.stopPropagation(); downloadTranscript(item); }} style={{ fontSize: 12, padding: "6px 12px" }}>Download</Btn>
                    <span style={{ color: t.B, fontSize: 13, fontWeight: 700, alignSelf: "center" }}>View →</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </>}

      <style>{`@keyframes audiobar0{from{height:4px}to{height:30px}} @keyframes audiobar1{from{height:8px}to{height:22px}} @keyframes audiobar2{from{height:10px}to{height:34px}} @keyframes audiobar3{from{height:4px}to{height:26px}}`}</style>
    </div>
  );
}

function Notes({ t, user }) {
  const [topic, setTopic] = useState(""); const [subject, setSubject] = useState("Physics");
  const [source, setSource] = useState("topic"); const [extra, setExtra] = useState("");
  const [opts, setOpts] = useState({ tables: true, definitions: true, examPoints: true, conceptMap: true });
  const [loading, setLoading] = useState(false); const [notes, setNotes] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [history, setHistory] = useState([]);
  const [histView, setHistView] = useState(null);
  const [tab, setTab] = useState("generate");

  const gen = async () => {
    if (!topic.trim()) return; setLoading(true); setNotes("");
    const oStr = Object.entries(opts).filter(([, v]) => v).map(([k]) => ({ tables: "Include tables where helpful", definitions: "Include a definitions section", examPoints: "Include exam key points", conceptMap: "Include a concept summary at the start" }[k])).join(". ");
    const ctx = source === "text" && extra ? `\n\nAdditional content:\n${extra}` : "";
    const r = await ai(
      `You are a school notes writer for ${gradeCtx(user.grade)}. ${oStr}. CONTENT RULES: Write ONLY at Grade ${user.grade} level. No content beyond the grade syllabus. FORMATTING RULES: No markdown symbols (#, *, **, _, backticks, |). Section headings in PLAIN CAPITALS followed by colon. Plain numbered lists: 1. 2. 3. Plain bullets: - item. Blank line between sections. Clean plain text only.`,
      [{ role: "user", content: `Subject: ${subject}\nTopic: ${topic}${ctx}\n\nGenerate complete structured notes at Grade ${user.grade} level.` }], 2000
    );
    const cleaned = cleanMD(r);
    setNotes(cleaned);
    setHistory(h => [{ id: uid(), topic, subject, notes: cleaned, grade: user.grade, createdAt: new Date().toISOString() }, ...h.slice(0, 19)]);
    setLoading(false);
  };

  const download = (t2 = topic, n = notes) => {
    const hdr = `EdHub AI - Study Notes\n${"=".repeat(38)}\nTopic:   ${t2}\nSubject: ${subject}\nGrade:   ${user.grade}\nSchool:  ${user.school}\nDate:    ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}\n${"=".repeat(38)}\n\n`;
    const blob = new Blob([hdr + n], { type: "text/plain" }); const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${t2.replace(/[^a-z0-9]/gi, "_")}_Notes_Grade${user.grade}.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const saveNB = async (t2 = topic, n = notes) => {
    const key = `notebook-${user.id}-g${user.grade}`; const ex = (await sg(key)) || [];
    await ss(key, [{ id: uid(), title: `${t2} — Notes`, content: n, type: "note", subject, grade: user.grade, createdAt: new Date().toISOString() }, ...ex]);
    setSavedMsg("Saved!"); setTimeout(() => setSavedMsg(""), 2500);
  };

  const activeNotes = histView ? histView.notes : notes;
  const activeTopic = histView ? histView.topic : topic;

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ fontSize: 26, fontWeight: 900, color: t.t1, margin: 0 }}>AI Note Generator</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {["generate", "history"].map(tb => (
            <button key={tb} onClick={() => { setTab(tb); setHistView(null); }} style={{ padding: "8px 18px", borderRadius: 24, border: `1px solid ${tab === tb ? t.B : t.border}`, background: tab === tb ? t.B + "18" : t.inp, color: tab === tb ? t.B : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, transition: "all 0.15s" }}>
              {tb === "generate" ? "Generate" : `History (${history.length})`}
            </button>
          ))}
        </div>
      </div>

      {tab === "generate" && <>
        <Card t={t} style={{ marginBottom: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 13 }}>
            <Field t={t} label="Subject"><select value={subject} onChange={e => setSubject(e.target.value)} style={iS(t)}>{["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English", "Robotics"].map(s => <option key={s}>{s}</option>)}</select></Field>
            <Field t={t} label="Topic / Chapter"><input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Newton's Laws of Motion" style={iS(t)} /></Field>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 13 }}>
            {[["topic", "From Topic"], ["text", "Add Content"]].map(([v, l]) => <button key={v} onClick={() => setSource(v)} style={{ flex: 1, padding: "9px", borderRadius: 10, border: `1px solid ${source === v ? t.B : t.border}`, background: source === v ? t.B + "18" : t.inp, color: source === v ? t.B : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>{l}</button>)}
          </div>
          {source === "text" && <Field t={t} label="Paste content / transcript" style={{ marginBottom: 13 }}><textarea value={extra} onChange={e => setExtra(e.target.value)} rows={4} placeholder="Paste text here..." style={{ ...iS(t), resize: "vertical" }} /></Field>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8, marginBottom: 16 }}>
            {Object.entries({ tables: "Include Tables", definitions: "Key Definitions", examPoints: "Exam Points", conceptMap: "Concept Summary" }).map(([k, l]) => <label key={k} style={{ display: "flex", alignItems: "center", gap: 8, color: t.t2, fontSize: 13, cursor: "pointer" }}><input type="checkbox" checked={opts[k]} onChange={e => setOpts(o => ({ ...o, [k]: e.target.checked }))} style={{ accentColor: t.B, width: 14, height: 14 }} />{l}</label>)}
          </div>
          <Btn t={t} onClick={gen} disabled={loading || !topic.trim()} full style={{ padding: "13px", fontSize: 15 }}>{loading ? <><Spinner color="#0F172A" /> &nbsp;Generating...</> : "Generate AI Notes"}</Btn>
        </Card>
        {notes && <Card t={t} glow={t.C}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div><div style={{ fontWeight: 800, color: t.t1, fontSize: 16 }}>{topic}</div><div style={{ color: t.t2, fontSize: 13, marginTop: 2 }}>{subject} · Grade {user.grade}</div></div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn t={t} variant="green" onClick={() => download()} style={{ fontSize: 13, padding: "8px 14px" }}>Download</Btn>
              <Btn t={t} variant="ghost" onClick={() => saveNB()} style={{ fontSize: 13, padding: "8px 14px" }}>{savedMsg || "Save to Notebook"}</Btn>
            </div>
          </div>
          <div style={{ background: t.inp, borderRadius: 10, padding: "16px 18px", maxHeight: 420, overflowY: "auto", border: `1px solid ${t.inpB}` }}>
            <pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{notes}</pre>
          </div>
        </Card>}
      </>}

      {tab === "history" && <>
        {histView ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <Btn t={t} variant="ghost" onClick={() => setHistView(null)} style={{ padding: "8px 14px", fontSize: 13 }}>← History</Btn>
              <div style={{ fontWeight: 800, color: t.t1, fontSize: 17 }}>{histView.topic}</div>
            </div>
            <Card t={t} glow={t.A}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div><div style={{ fontWeight: 800, color: t.t1, fontSize: 16 }}>{histView.topic}</div><div style={{ color: t.t2, fontSize: 13, marginTop: 2 }}>{histView.subject} · Grade {histView.grade} · {new Date(histView.createdAt).toLocaleString()}</div></div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn t={t} variant="green" onClick={() => download(histView.topic, histView.notes)} style={{ fontSize: 13, padding: "8px 14px" }}>Download</Btn>
                  <Btn t={t} variant="ghost" onClick={() => saveNB(histView.topic, histView.notes)} style={{ fontSize: 13, padding: "8px 14px" }}>{savedMsg || "Save to Notebook"}</Btn>
                </div>
              </div>
              <div style={{ background: t.inp, borderRadius: 10, padding: "16px 18px", maxHeight: 500, overflowY: "auto", border: `1px solid ${t.inpB}` }}>
                <pre style={{ color: t.t2, fontSize: 13, lineHeight: 1.85, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{histView.notes}</pre>
              </div>
            </Card>
          </div>
        ) : history.length === 0 ? (
          <Card t={t} style={{ textAlign: "center", padding: 48 }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>📝</div>
            <div style={{ color: t.t1, fontWeight: 700, fontSize: 15, marginBottom: 5 }}>No notes generated yet</div>
            <div style={{ color: t.t2, fontSize: 13 }}>Generated notes will appear here automatically.</div>
          </Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {history.map(item => (
              <Card t={t} key={item.id} onClick={() => setHistView(item)} style={{ cursor: "pointer" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 4 }}>{item.topic}</div>
                    <div style={{ display: "flex", gap: 8 }}><Badge t={t} color={t.B}>{item.subject}</Badge><Badge t={t} color={t.A}>Grade {item.grade}</Badge></div>
                    <div style={{ color: t.t3, fontSize: 11, marginTop: 6 }}>{new Date(item.createdAt).toLocaleString()}</div>
                  </div>
                  <span style={{ color: t.B, fontSize: 13, fontWeight: 700, flexShrink: 0 }}>View →</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </>}
    </div>
  );
}

/* NEW Videos component */
function Videos({ t, user }) {
  const [topic,    setTopic]    = useState("");
  const [subject,  setSubject]  = useState("Physics");
  const [dur,      setDur]      = useState("5");
  const [loading,  setLoading]  = useState(false);
  const [scenes,   setScenes]   = useState(null);
  const [curr,     setCurr]     = useState(0);
  const [playing,  setPlaying]  = useState(false);
  const [svgCache, setSvgCache] = useState({});  // scene index → svg string
  const [svgLoading, setSvgLoading] = useState(false);
  const [history,  setHistory]  = useState([]);
  const [histView, setHistView] = useState(null);
  const [tab,      setTab]      = useState("generate");
  const playRef  = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const voicesRef = useRef([]);

  useEffect(() => {
    const load = () => { voicesRef.current = window.speechSynthesis?.getVoices() || []; };
    load();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = load;
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
      synthRef.current?.cancel();
      clearTimeout(playRef.current);
    };
  }, []);

  // Generate scene metadata
  const gen = async () => {
    if (!topic.trim()) return;
    setLoading(true); setScenes(null); setSvgCache({}); setHistView(null);
    const count = dur === "3" ? 5 : dur === "7" ? 8 : 11;
    const raw = await ai(
      `You are an educational video script writer for ${gradeCtx(user.grade)}.
Return ONLY a valid JSON array. Each scene has:
{"title":"Scene Title","narration":"2-4 clear sentences explaining this scene","visualDesc":"Very specific description of what to draw — mention shapes, arrows, labels, colors, layout","keyPoint":"One key takeaway"}
Make narrations clear, informative, and grade-appropriate.`,
      [{ role:"user", content:`Subject: ${subject}, Topic: ${topic}, Scenes: ${count}` }], 2200
    );
    try {
      const parsed = JSON.parse(raw.replace(/```json|```/g,"").trim());
      setScenes(parsed); setCurr(0); setSvgCache({});
      setHistory(h => [{ id:uid(), topic, subject, grade:user.grade, scenes:parsed, svgs:{}, createdAt:new Date().toISOString() }, ...h.slice(0,14)]);
      // Generate SVG for first scene immediately
      genSceneSVG(parsed, 0, {});
    } catch {
      setScenes([{ title:topic, narration:raw.slice(0,400), visualDesc:"Overview", keyPoint:topic }]);
    }
    setLoading(false);
  };

  // Generate illustrated SVG for a specific scene
  const genSceneSVG = async (sceneList, idx, cache) => {
    if (cache[idx] || svgCache[idx]) return;
    setSvgLoading(true);
    const sc = sceneList[idx];
    const bg    = t.dark ? "#0d1117" : "#f8faff";
    const textC = t.dark ? "#e0e8ff" : "#111827";

    const svgPrompt = `You are an educational illustrator. Draw an SVG diagram for a school lesson scene.

Scene: ${sc.title}
Subject: ${subject}, Grade: ${user.grade}
What to draw: ${sc.visualDesc}
Key concept: ${sc.keyPoint}

Output ONLY raw SVG — no markdown, no backticks, no explanation.
Start with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480">
End with </svg>

- Background: <rect width="800" height="480" fill="${bg}"/>
- Title at top: <text x="400" y="28" text-anchor="middle" font-size="16" font-weight="bold" fill="${textC}" font-family="Arial">${sc.title}</text>
- Draw the actual educational content with shapes, colors, arrows, labels
- Label all parts with <text fill="${textC}" font-family="Arial" font-size="12">
- Colors: #3B82F6 #10B981 #F59E0B #EF4444 #8B5CF6 #06B6D4 #F97316
- Keep under 150 lines of SVG.`;

    const svgRaw = await gemini(svgPrompt, 2500);
    if (svgRaw.error) {
      setSvgCache(prev => ({ ...prev, [idx]: "error" }));
      setSvgLoading(false); return;
    }
    const stripped = svgRaw.text.replace(/```[\w]*\n?/g, "").replace(/```/g, "").trim();
    const svgMatch = stripped.match(/<svg[\s\S]*<\/svg>/i);
    let svgStr;
    if (svgMatch) {
      svgStr = svgMatch[0];
    } else if (stripped.includes("<svg") && !stripped.includes("</svg>")) {
      svgStr = stripped.slice(stripped.indexOf("<svg")) + "\n</svg>";
    } else {
      svgStr = "error";
    }
    setSvgCache(prev => ({ ...prev, [idx]: svgStr }));
    setSvgLoading(false);
  };

  // Pre-load adjacent scenes
  useEffect(() => {
    if (!scenes) return;
    const sc = histView ? histView.scenes : scenes;
    const cache = svgCache;
    [curr, curr+1, curr+2].forEach(i => {
      if (i < sc.length) genSceneSVG(sc, i, cache);
    });
  }, [curr, scenes]);

  const speakScene = (sc, onDone) => {
    synthRef.current?.cancel();
    const pref = ["Google UK English Female","Microsoft Aria Online","Google US English","Samantha","Karen"];
    const v = pref.map(n => voicesRef.current.find(x => x.name === n)).find(Boolean);
    const u = new SpeechSynthesisUtterance(sc.narration);
    if (v) u.voice = v;
    u.rate = 0.93; u.pitch = 1.0;
    u.onend = onDone;
    u.onerror = onDone;
    synthRef.current?.speak(u);
  };

  const playAll = () => {
    const sc = histView ? histView.scenes : scenes;
    setPlaying(true);
    const adv = (i) => {
      if (i >= sc.length) { setPlaying(false); return; }
      setCurr(i);
      speakScene(sc[i], () => { playRef.current = setTimeout(() => adv(i+1), 600); });
    };
    adv(curr);
  };
  const stopPlay = () => { setPlaying(false); synthRef.current?.cancel(); clearTimeout(playRef.current); };

  const activeScenes = histView ? histView.scenes : scenes;

  const SceneView = ({ sc, idx }) => {
    const svg = svgCache[idx];
    return (
      <div>
        {/* Main visual */}
        <div style={{ borderRadius:14, overflow:"hidden", border:`1px solid ${t.border}`, marginBottom:14, background:t.dark?"#0d0d14":"#f8f9ff", minHeight:320, position:"relative", display:"flex", alignItems:"center", justifyContent:"center" }}>
          {svg && svg !== "error" ? (
            <div dangerouslySetInnerHTML={{ __html: svg }} style={{ width:"100%", lineHeight:0 }} />
          ) : svg === "error" ? (
            <div style={{ padding:40, textAlign:"center", color:t.t3, fontSize:13 }}>
              <div style={{ fontSize:32, marginBottom:10 }}>🎨</div>
              <div>Illustration could not be generated for this scene.</div>
            </div>
          ) : (
            <div style={{ padding:40, textAlign:"center" }}>
              <Spinner color={t.accent} size={28} />
              <div style={{ color:t.t2, fontSize:13, marginTop:12 }}>Generating illustration…</div>
            </div>
          )}
          {/* Scene badge */}
          <div style={{ position:"absolute", top:12, left:12 }}>
            <Badge t={t} color={t.D}>Scene {idx+1} / {sc.length}</Badge>
          </div>
          {playing && <div style={{ position:"absolute", top:12, right:12 }}><Badge t={t} color={t.E}>▶ Playing</Badge></div>}
        </div>

        {/* Title + key point */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, marginBottom:10, flexWrap:"wrap" }}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:17 }}>{sc[idx]?.title}</div>
          <div style={{ padding:"4px 12px", background:t.D+"18", border:`1px solid ${t.D}30`, borderRadius:8, color:t.D, fontSize:12, fontWeight:600, flexShrink:0 }}>💡 {sc[idx]?.keyPoint}</div>
        </div>

        {/* Narration */}
        <div style={{ background:t.inp, borderRadius:10, padding:"12px 16px", marginBottom:14, border:`1px solid ${t.border}` }}>
          <div style={{ color:t.t3, fontSize:10.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:5 }}>Narration</div>
          <div style={{ color:t.t1, fontSize:13.5, lineHeight:1.75 }}>{sc[idx]?.narration}</div>
        </div>

        {/* Controls */}
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
          <Btn t={t} variant={playing?"danger":"green"} onClick={playing?stopPlay:playAll} style={{ padding:"10px 22px" }}>{playing?"■ Stop":"▶ Play All"}</Btn>
          <Btn t={t} variant="ghost" onClick={()=>{stopPlay();setCurr(c=>Math.max(0,c-1));}} disabled={idx===0}>← Prev</Btn>
          <Btn t={t} variant="ghost" onClick={()=>{stopPlay();setCurr(c=>Math.min(sc.length-1,c+1));}} disabled={idx===sc.length-1}>Next →</Btn>
          <button onClick={()=>speakScene(sc[idx],()=>{})} style={{ padding:"9px 14px", borderRadius:8, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:12.5 }}>🔊 Read aloud</button>
        </div>
      </div>
    );
  };

  return (
    <div style={{ animation:"fadeUp 0.3s ease" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20, flexWrap:"wrap", gap:10 }}>
        <div>
          <h2 style={{ fontSize:22, fontWeight:700, color:t.t1, margin:"0 0 4px", letterSpacing:"-0.025em" }}>AI Explainer Video</h2>
          <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>Illustrated scenes with narration — real diagrams, drawings & visuals per scene.</p>
        </div>
        <div style={{ display:"flex", gap:6 }}>
          {["generate","history"].map(tb=>(
            <button key={tb} onClick={()=>{setTab(tb);setHistView(null);stopPlay();}}
              style={{ padding:"7px 16px", borderRadius:20, border:`1px solid ${tab===tb?t.D:t.border}`, background:tab===tb?t.D+"18":t.inp, color:tab===tb?t.D:t.t2, cursor:"pointer", fontFamily:"inherit", fontWeight:600, fontSize:12.5 }}>
              {tb==="generate"?"Generate":`History (${history.length})`}
            </button>
          ))}
        </div>
      </div>

      {tab==="generate" && (
        <>
          <Card t={t} style={{ marginBottom:14 }}>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:13, marginBottom:13 }}>
              <Field t={t} label="Subject">
                <select value={subject} onChange={e=>setSubject(e.target.value)} style={iS(t)}>
                  {["Mathematics","Physics","Chemistry","Biology","Computer Science","History","Geography","Economics","Robotics"].map(s=><option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field t={t} label="Duration">
                <select value={dur} onChange={e=>setDur(e.target.value)} style={iS(t)}>
                  <option value="3">~3 min (5 scenes)</option>
                  <option value="7">~7 min (8 scenes)</option>
                  <option value="12">~12 min (11 scenes)</option>
                </select>
              </Field>
              <Field t={t} label="Topic">
                <input value={topic} onChange={e=>setTopic(e.target.value)} onKeyDown={e=>e.key==="Enter"&&gen()} placeholder="e.g. Photosynthesis…" style={iS(t)} />
              </Field>
            </div>
            <Btn t={t} onClick={gen} disabled={loading||!topic.trim()} full style={{ padding:"13px", fontSize:15 }}>
              {loading ? <><Spinner color="#fff"/>&nbsp;Generating scenes…</> : "✦ Generate Illustrated Video"}
            </Btn>
          </Card>

          {activeScenes && (
            <div>
              <Card t={t} style={{ marginBottom:14 }}>
                <SceneView sc={activeScenes} idx={curr} />
              </Card>
              {/* Scene strip */}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))", gap:8 }}>
                {activeScenes.map((s,i)=>(
                  <div key={i} onClick={()=>{stopPlay();setCurr(i);}}
                    style={{ padding:"10px 12px", borderRadius:10, background:i===curr?t.D+"22":t.inp, border:`1px solid ${i===curr?t.D:t.border}`, cursor:"pointer", transition:"all 0.15s", position:"relative" }}>
                    <div style={{ color:i===curr?t.D:t.t2, fontSize:10, fontWeight:700, marginBottom:3 }}>Scene {i+1}</div>
                    <div style={{ color:t.t1, fontSize:11.5, fontWeight:600, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{s.title}</div>
                    {svgCache[i] && svgCache[i]!=="error" && <div style={{ position:"absolute", top:8, right:8, width:6, height:6, borderRadius:"50%", background:t.C }} title="Illustrated" />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab==="history" && (
        histView ? (
          <div>
            <button onClick={()=>setHistView(null)} style={{ marginBottom:14, color:t.accent, background:"none", border:"none", cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:600 }}>← Back to history</button>
            <Card t={t} style={{ marginBottom:14 }}><SceneView sc={histView.scenes} idx={curr} /></Card>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))", gap:8 }}>
              {histView.scenes.map((s,i)=>(
                <div key={i} onClick={()=>{stopPlay();setCurr(i);}} style={{ padding:"10px 12px", borderRadius:10, background:i===curr?t.D+"22":t.inp, border:`1px solid ${i===curr?t.D:t.border}`, cursor:"pointer" }}>
                  <div style={{ color:i===curr?t.D:t.t2, fontSize:10, fontWeight:700, marginBottom:3 }}>Scene {i+1}</div>
                  <div style={{ color:t.t1, fontSize:11.5, fontWeight:600, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{s.title}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {!history.length && <Card t={t}><p style={{ color:t.t2, fontSize:13.5, margin:0 }}>No videos generated yet.</p></Card>}
            {history.map(item=>(
              <Card t={t} key={item.id} onClick={()=>{setHistView(item);setCurr(0);stopPlay();}} style={{ cursor:"pointer" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                  <div>
                    <div style={{ fontWeight:700, color:t.t1, fontSize:15, marginBottom:4 }}>{item.topic}</div>
                    <div style={{ display:"flex", gap:8, marginBottom:4 }}><Badge t={t} color={t.D}>{item.subject}</Badge><Badge t={t} color={t.B}>Grade {item.grade}</Badge><span style={{ color:t.t2, fontSize:12 }}>{item.scenes.length} scenes</span></div>
                    <div style={{ color:t.t3, fontSize:11 }}>{new Date(item.createdAt).toLocaleString()}</div>
                  </div>
                  <span style={{ color:t.D, fontSize:13, fontWeight:700, flexShrink:0 }}>Watch →</span>
                </div>
              </Card>
            ))}
          </div>
        )
      )}
    </div>
  );
}


function Mistakes({ t, user }) {
  const [question, setQuestion] = useState(""); const [answer, setAnswer] = useState(""); const [subject, setSubject] = useState("Physics");
  const [loading, setLoading] = useState(false); const [result, setResult] = useState(null);
  const sevColor = s => s === "high" ? t.E : s === "medium" ? t.A : t.C;
  const analyze = async () => {
    if (!answer.trim()) return; setLoading(true); setResult(null);
    const r = await ai(`You are a compassionate educational AI for ${gradeCtx(user.grade)}. Analyze the answer. Return ONLY valid JSON. Format: {"score":0-100,"overall":"verdict","correct":["what they got right"],"mistakes":[{"type":"Conceptual Error|Logic Gap|Step Error|Factual Error","description":"explanation","severity":"high|medium|low"}],"corrections":["fixes"],"encouragement":"one motivating sentence","improvedAnswer":"model answer"}`, [{ role: "user", content: `Subject: ${subject}\nQuestion: ${question || "Not provided"}\nAnswer: ${answer}` }], 1200);
    try { setResult(JSON.parse(r.replace(/```json|```/g, "").trim())); } catch { setResult({ score: 50, overall: "Analysis complete", correct: [], mistakes: [{ type: "Note", description: r.slice(0, 400), severity: "medium" }], corrections: [], encouragement: "Keep practicing!", improvedAnswer: "" }); }
    setLoading(false);
  };
  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <PageTitle t={t} sub={`AI finds errors in your answers with kind, Grade ${user.grade} guidance.`}>Mistake Detection</PageTitle>
      <Card t={t} style={{ marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 13 }}>
          <Field t={t} label="Subject"><select value={subject} onChange={e => setSubject(e.target.value)} style={iS(t)}>{["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "History", "Geography", "English"].map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field t={t} label="Question (optional)"><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="What was the question?" style={iS(t)} /></Field>
        </div>
        <Field t={t} label="Your Answer" style={{ marginBottom: 13 }}><textarea value={answer} onChange={e => setAnswer(e.target.value)} rows={5} placeholder="Paste or type your answer here..." style={{ ...iS(t), resize: "vertical" }} /></Field>
        <Btn t={t} onClick={analyze} disabled={loading || !answer.trim()} full style={{ padding: "13px", fontSize: 15 }}>{loading ? <><Spinner color="#0F172A" /> &nbsp;Analyzing...</> : "Detect Mistakes"}</Btn>
      </Card>
      {result && <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12 }}>
          <Card t={t}><div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 5 }}>Verdict</div><div style={{ color: t.t1, fontWeight: 800, fontSize: 20 }}>{result.overall}</div></Card>
          <Card t={t} style={{ textAlign: "center", minWidth: 90 }}><div style={{ color: t.t2, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>Score</div><div style={{ fontSize: 40, fontWeight: 900, color: result.score > 75 ? t.C : result.score > 50 ? t.A : t.E }}>{result.score}%</div></Card>
        </div>
        {result.correct?.length > 0 && <Card t={t} glow={t.C}><div style={{ fontWeight: 700, color: t.C, marginBottom: 8 }}>What You Got Right</div>{result.correct.map((c, i) => <div key={i} style={{ color: t.t2, fontSize: 14, marginBottom: 5, display: "flex", gap: 8 }}><span style={{ color: t.C }}>✓</span>{c}</div>)}</Card>}
        {result.mistakes?.map((m, i) => <Card t={t} key={i} glow={sevColor(m.severity)}><div style={{ display: "flex", gap: 10 }}><div style={{ padding: "3px 10px", background: sevColor(m.severity) + "20", color: sevColor(m.severity), borderRadius: 6, fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{m.severity?.toUpperCase()}</div><div><div style={{ fontWeight: 700, color: t.t1, marginBottom: 4 }}>{m.type}</div><div style={{ color: t.t2, fontSize: 14, lineHeight: 1.7 }}>{m.description}</div></div></div></Card>)}
        {result.corrections?.length > 0 && <Card t={t} glow={t.B}><div style={{ fontWeight: 700, color: t.B, marginBottom: 8 }}>How to Fix It</div>{result.corrections.map((c, i) => <div key={i} style={{ color: t.t2, fontSize: 14, marginBottom: 7, display: "flex", gap: 8 }}><span style={{ color: t.B }}>→</span>{c}</div>)}</Card>}
        {result.improvedAnswer && <Card t={t} style={{ background: t.C + "0D", border: `1px solid ${t.C}30` }}><div style={{ fontWeight: 700, color: t.C, marginBottom: 7 }}>Model Answer</div><div style={{ color: t.t2, fontSize: 14, lineHeight: 1.75 }}>{result.improvedAnswer}</div></Card>}
        <Card t={t} style={{ background: t.D + "0D", border: `1px solid ${t.D}30` }}><div style={{ color: t.t1, fontWeight: 600, fontSize: 15, fontStyle: "italic" }}>{result.encouragement}</div></Card>
      </div>}
    </div>
  );
}


/* ── AUDIO OVERVIEW ──────────────────────────────────────────────────────────── */
function AudioOverview({ t, user }) {
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("Physics");
  const [source, setSource] = useState("topic");
  const [extra, setExtra] = useState("");
  const [style, setStyle] = useState("conversational");
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState("");
  const [segments, setSegments] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [currSeg, setCurrSeg] = useState(-1);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [speed, setSpeed] = useState(0.9);
  const [savedMsg, setSavedMsg] = useState("");
  const playRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  useEffect(() => {
    const load = () => {
      const v = window.speechSynthesis?.getVoices() || [];
      setVoices(v);
      // Auto-pick best English voice
      const preferred = ["Google UK English Female","Google US English","Microsoft Aria Online","Microsoft Jenny Online","Samantha","Karen","Victoria","Daniel","Alex"];
      for (const name of preferred) { const found = v.find(x => x.name === name); if (found) { setSelectedVoice(found.name); break; } }
    };
    load();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = load;
    return () => { if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null; stopAudio(); };
  }, []);

  const generate = async () => {
    if (!topic.trim() && !extra.trim()) return;
    setLoading(true); setNotes(""); setSegments([]); setCurrSeg(-1); stopAudio();
    const styleGuide = {
      conversational: "Write in a warm, friendly spoken-word style like a teacher explaining to a student face-to-face. Use natural speech patterns, simple transitions, and occasional phrases like 'Now, let's look at...' or 'Think of it this way...'.",
      lecture: "Write in a clear academic lecture style. Structured, authoritative, and thorough. Use proper transitions between concepts.",
      story: "Explain the topic as a story or narrative. Make concepts feel connected and memorable. Use real-world analogies and examples.",
    }[style];
    const ctx = source === "text" && extra ? `\n\nContent to explain:\n${extra.slice(0, 5000)}` : "";
    const res = await ai(
      `You are creating an Audio Overview — a spoken explanation meant to be listened to, not read. For ${gradeCtx(user.grade)}.
${styleGuide}
RULES:
- Write ONLY plain spoken text. No bullet points, no headings, no symbols, no markdown.
- Divide the overview into clear spoken paragraphs, each covering one idea.
- Each paragraph should be 3-5 natural sentences — good for listening.
- Use "BREAK" on its own line between paragraphs so they can be split for playback.
- Do NOT include section titles or labels. Just the spoken words.
- Total length: about 400-600 words.`,
      [{ role: "user", content: `Subject: ${subject}\nTopic: ${topic || "the provided content"}${ctx}\n\nGenerate a complete audio overview.` }], 1800
    );
    const cleaned = res.replace(/\*\*|\*|__|_|#{1,6}\s*/g, "").trim();
    setNotes(cleaned);
    const parts = cleaned.split(/\n?BREAK\n?/).map(s => s.trim()).filter(Boolean);
    setSegments(parts);
    setLoading(false);
  };

  const stopAudio = () => {
    synthRef.current?.cancel();
    clearTimeout(playRef.current);
    setPlaying(false);
    setCurrSeg(-1);
  };

  const playFrom = (startIdx) => {
    if (!segments.length) return;
    setPlaying(true);
    const adv = (i) => {
      if (i >= segments.length) { setPlaying(false); setCurrSeg(-1); return; }
      setCurrSeg(i);
      const u = new SpeechSynthesisUtterance(segments[i]);
      const voice = voices.find(v => v.name === selectedVoice);
      if (voice) u.voice = voice;
      u.rate = speed; u.pitch = 1.0; u.volume = 1;
      u.onend = () => { playRef.current = setTimeout(() => adv(i + 1), 400); };
      u.onerror = () => { playRef.current = setTimeout(() => adv(i + 1), 400); };
      synthRef.current?.cancel();
      synthRef.current?.speak(u);
    };
    adv(startIdx);
  };

  const pauseAudio = () => {
    synthRef.current?.pause();
    setPlaying(false);
  };

  const resumeAudio = () => {
    synthRef.current?.resume();
    setPlaying(true);
  };

  const saveNB = async () => {
    const key = `notebook-${user.id}-g${user.grade}`; const ex = (await sg(key)) || [];
    await ss(key, [{ id: uid(), title: `${topic} — Audio Overview`, content: notes, type: "note", subject, grade: user.grade, createdAt: new Date().toISOString() }, ...ex]);
    setSavedMsg("Saved!"); setTimeout(() => setSavedMsg(""), 2500);
  };

  const downloadAudio = () => {
    const blob = new Blob([notes], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `${(topic || subject).replace(/[^a-z0-9]/gi, "_")}_AudioOverview.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const englishVoices = voices.filter(v => v.lang?.startsWith("en"));
  const progress = segments.length > 0 && currSeg >= 0 ? Math.round(((currSeg + 1) / segments.length) * 100) : 0;

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <PageTitle t={t} sub="Generate a spoken explanation of any topic and listen to it like a podcast.">Audio Overview</PageTitle>

      <Card t={t} style={{ marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 13 }}>
          <Field t={t} label="Subject">
            <select value={subject} onChange={e => setSubject(e.target.value)} style={iS(t)}>
              {["Mathematics","Physics","Chemistry","Biology","Computer Science","History","Geography","English","Robotics"].map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field t={t} label="Topic / Chapter">
            <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. The Water Cycle" style={iS(t)} />
          </Field>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 13 }}>
          {[["topic","From Topic"],["text","Add Content"]].map(([v,l]) =>
            <button key={v} onClick={() => setSource(v)} style={{ flex: 1, padding: "9px", borderRadius: 10, border: `1px solid ${source === v ? t.C : t.border}`, background: source === v ? t.C + "18" : t.inp, color: source === v ? t.C : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>{l}</button>
          )}
        </div>

        {source === "text" && (
          <Field t={t} label="Paste text, transcript, or notes" style={{ marginBottom: 13 }}>
            <textarea value={extra} onChange={e => setExtra(e.target.value)} rows={4} placeholder="Paste content here..." style={{ ...iS(t), resize: "vertical" }} />
          </Field>
        )}

        <Field t={t} label="Narration Style" style={{ marginBottom: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            {[["conversational","Conversational","Friendly teacher tone"],["lecture","Lecture","Structured academic"],["story","Story","Narrative & analogies"]].map(([v,l,d]) =>
              <button key={v} onClick={() => setStyle(v)} style={{ padding: "10px 8px", borderRadius: 10, border: `2px solid ${style === v ? t.C : t.border}`, background: style === v ? t.C + "15" : t.inp, color: style === v ? t.C : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 12, textAlign: "center", transition: "all 0.15s" }}>
                <div>{l}</div><div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, opacity: 0.8 }}>{d}</div>
              </button>
            )}
          </div>
        </Field>

        <Btn t={t} variant="green" onClick={generate} disabled={loading || (!topic.trim() && !extra.trim())} full style={{ padding: "13px", fontSize: 15 }}>
          {loading ? <><Spinner color="#0F172A" /> &nbsp;Generating Audio Overview...</> : "Generate Audio Overview"}
        </Btn>
      </Card>

      {segments.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Player Card */}
          <Card t={t} glow={t.C} style={{ padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
              <div>
                <div style={{ fontWeight: 900, color: t.t1, fontSize: 18 }}>{topic || subject}</div>
                <div style={{ color: t.t2, fontSize: 13, marginTop: 3 }}>{subject} · Grade {user.grade} · {segments.length} segments</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn t={t} variant="ghost" onClick={saveNB} style={{ fontSize: 12, padding: "7px 13px" }}>{savedMsg || "Save"}</Btn>
                <Btn t={t} variant="ghost" onClick={downloadAudio} style={{ fontSize: 12, padding: "7px 13px" }}>Download</Btn>
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: 6, borderRadius: 3, background: t.bg2, overflow: "hidden", marginBottom: 16 }}>
              <div style={{ height: "100%", width: progress + "%", borderRadius: 3, background: `linear-gradient(90deg,${t.C},#34D399)`, transition: "width 0.4s ease" }} />
            </div>

            {/* Segment counter */}
            <div style={{ color: t.t2, fontSize: 13, textAlign: "center", marginBottom: 16 }}>
              {currSeg >= 0 ? `Playing segment ${currSeg + 1} of ${segments.length}` : playing ? "Playing..." : "Ready to play"}
            </div>

            {/* Controls */}
            <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
              <button onClick={() => playFrom(0)} disabled={playing} style={{ width: 48, height: 48, borderRadius: "50%", border: "none", background: t.inp, color: t.t2, cursor: playing ? "not-allowed" : "pointer", fontSize: 16, opacity: playing ? 0.4 : 1 }}>⏮</button>
              {playing
                ? <button onClick={pauseAudio} style={{ width: 56, height: 56, borderRadius: "50%", border: "none", background: `linear-gradient(135deg,${t.C},#34D399)`, color: "#0F172A", cursor: "pointer", fontSize: 20, fontWeight: 900 }}>⏸</button>
                : <button onClick={() => playFrom(currSeg >= 0 ? currSeg : 0)} style={{ width: 56, height: 56, borderRadius: "50%", border: "none", background: `linear-gradient(135deg,${t.C},#34D399)`, color: "#0F172A", cursor: "pointer", fontSize: 20, fontWeight: 900 }}>▶</button>
              }
              <button onClick={stopAudio} style={{ width: 48, height: 48, borderRadius: "50%", border: "none", background: t.inp, color: t.t2, cursor: "pointer", fontSize: 16 }}>⏹</button>
            </div>

            {/* Voice & Speed controls */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
              <Field t={t} label="Voice">
                <select value={selectedVoice} onChange={e => setSelectedVoice(e.target.value)} style={iS(t)}>
                  {englishVoices.length > 0
                    ? englishVoices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)
                    : <option>Default Voice</option>}
                </select>
              </Field>
              <Field t={t} label={`Speed: ${speed}x`}>
                <input type="range" min="0.6" max="1.4" step="0.1" value={speed} onChange={e => setSpeed(parseFloat(e.target.value))}
                  style={{ width: 120, accentColor: t.C, cursor: "pointer" }} />
              </Field>
            </div>
          </Card>

          {/* Segment list */}
          <Card t={t}>
            <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 14 }}>Transcript — {segments.length} segments</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {segments.map((seg, i) => (
                <div key={i} onClick={() => { stopAudio(); playFrom(i); }}
                  style={{ padding: "12px 16px", borderRadius: 10, background: currSeg === i ? t.C + "18" : t.inp, border: `1px solid ${currSeg === i ? t.C : t.border}`, cursor: "pointer", transition: "all 0.15s" }}>
                  <div style={{ color: currSeg === i ? t.C : t.t2, fontSize: 11, fontWeight: 700, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.8 }}>
                    {currSeg === i ? "▶ Playing" : `Segment ${i + 1}`}
                  </div>
                  <div style={{ color: t.t1, fontSize: 13, lineHeight: 1.7 }}>{seg}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}


/* ── 3D DIAGRAM BUILDER HELPERS ──────────────────────────────────────────────── */


function VoiceDoubt({ t, user }) {
  const [msgs, setMsgs] = useState([{
    role: "buddy",
    text: `Hi ${user.name.split(" ")[0]}! I'm your EdHub AI tutor. Ask me anything about your studies — I'll explain everything step by step at Grade ${user.grade} level. 🎓`
  }]);
  const [typed,   setTyped]   = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, loading]);

  const send = async (text) => {
    const q = text.trim();
    if (!q) return;
    const newMsgs = [...msgs, { role:"user", text:q }];
    setMsgs(newMsgs); setTyped(""); setLoading(true);
    const history = newMsgs.slice(-10).map(m => ({ role: m.role==="user"?"user":"assistant", content: m.text }));
    const res = await ai(
      `You are EdHub AI, a warm and patient tutor for a ${gradeCtx(user.grade)}. Explain concepts clearly and step by step. Be encouraging. Keep responses concise (under 200 words unless a detailed explanation is genuinely needed).`,
      history, 800
    );
    setMsgs(m => [...m, { role:"buddy", text:cleanMD(res) }]);
    setLoading(false);
  };

  const chips = ["Explain simply", "Give me an example", "Why is this important?", "Quiz me on this", "Summarise what we discussed"];

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"calc(100vh - 140px)", animation:"fadeUp 0.2s ease" }}>
      <div style={{ marginBottom:16 }}>
        <h2 style={{ fontSize:22, fontWeight:700, color:t.t1, margin:"0 0 4px", letterSpacing:"-0.025em" }}>Doubt Solver</h2>
        <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>Ask any question — Grade {user.grade} level explanations, step by step.</p>
      </div>

      <div style={{ flex:1, overflowY:"auto", marginBottom:12, display:"flex", flexDirection:"column", gap:10 }}>
        {msgs.map((m,i) => (
          <div key={i} style={{ display:"flex", justifyContent:m.role==="user"?"flex-end":"flex-start", gap:8, alignItems:"flex-end" }}>
            {m.role==="buddy" && (
              <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${t.B},${t.D})`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, color:"#fff", fontSize:11, flexShrink:0 }}>AI</div>
            )}
            <div style={{ maxWidth:"78%", background:m.role==="user"?`linear-gradient(135deg,${t.B},${t.B}BB)`:t.card, border:`1px solid ${m.role==="user"?"transparent":t.border}`, borderRadius:m.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px", padding:"11px 15px", color:m.role==="user"?"#fff":t.t1, fontSize:13.5, lineHeight:1.75, whiteSpace:"pre-wrap" }}>
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display:"flex", gap:8, alignItems:"flex-end" }}>
            <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${t.B},${t.D})`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, color:"#fff", fontSize:11, flexShrink:0 }}>AI</div>
            <div style={{ padding:"12px 16px", background:t.card, borderRadius:"18px 18px 18px 4px", border:`1px solid ${t.border}`, display:"flex", gap:5 }}>
              {[0,1,2].map(i => <div key={i} style={{ width:7, height:7, borderRadius:"50%", background:t.B, animation:`dotPulse ${0.5+i*0.15}s ease-in-out infinite alternate` }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <Card t={t} style={{ padding:12 }}>
        <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:10 }}>
          <input value={typed} onChange={e => setTyped(e.target.value)}
            onKeyDown={e => e.key==="Enter" && !e.shiftKey && send(typed)}
            placeholder="Type your question here…"
            style={{ ...iS(t), flex:1 }} />
          <Btn t={t} variant="blue" onClick={() => send(typed)} disabled={loading || !typed.trim()} style={{ padding:"11px 20px" }}>Send</Btn>
        </div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {chips.map(s => (
            <button key={s} onClick={() => send(s)}
              style={{ background:t.inp, color:t.t2, border:`1px solid ${t.border}`, borderRadius:16, padding:"4px 11px", fontSize:11.5, cursor:"pointer", fontFamily:"inherit", fontWeight:500 }}>{s}</button>
          ))}
        </div>
      </Card>
    </div>
  );
}


/* ── ROBOTICS & AI HUB ──────────────────────────────────────────────────────── */
function Robotics({ t, user, onUpdateUser }) {
  const [tab, setTab] = useState("chat");
  const [msgs, setMsgs] = useState([]);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [skillLevel, setSkillLevel] = useState(user?.roboticsSkill || "beginner");
  const chatEndRef = useRef(null);

  /* ── Voice Overview state ── */
  const [voTopic, setVoTopic]       = useState("");
  const [voStyle, setVoStyle]       = useState("conversational");
  const [voLoading, setVoLoading]   = useState(false);
  const [voSegments, setVoSegments] = useState([]);
  const [voScript, setVoScript]     = useState("");
  const [voPlaying, setVoPlaying]   = useState(false);
  const [voCurrSeg, setVoCurrSeg]   = useState(-1);
  const [voVoices, setVoVoices]     = useState([]);
  const [voSelVoice, setVoSelVoice] = useState("");
  const [voSpeed, setVoSpeed]       = useState(0.9);
  const voPlayRef  = useRef(null);
  const voSynthRef = useRef(window.speechSynthesis);

  useEffect(() => {
    const load = () => {
      const v = window.speechSynthesis?.getVoices() || [];
      setVoVoices(v);
      const preferred = ["Google UK English Female","Google US English","Microsoft Aria Online","Microsoft Jenny Online","Samantha","Karen","Victoria","Daniel","Alex"];
      for (const name of preferred) { const found = v.find(x => x.name === name); if (found) { setVoSelVoice(found.name); break; } }
    };
    load();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = load;
    return () => { if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null; voStop(); };
  }, []);

  const voGenerate = async () => {
    if (!voTopic.trim()) return;
    setVoLoading(true); setVoScript(""); setVoSegments([]); setVoCurrSeg(-1); voStop();
    const styleGuide = {
      conversational: "Friendly teacher tone — use natural speech patterns, simple transitions, real-world analogies.",
      lecture: "Clear, structured academic style — authoritative and thorough with proper transitions.",
      story: "Explain as a story — connect concepts through narrative, use relatable examples.",
    }[voStyle];
    const res = await ai(
      `You are creating a Code Lab Voice Overview — a spoken explanation of a programming or robotics concept for a ${skillLevel} level student in Grade ${user?.grade || "8"}.
${styleGuide}
RULES:
- Write ONLY plain spoken text. No bullet points, headings, symbols, or markdown.
- Divide into clear spoken paragraphs, each covering one idea (3-5 natural sentences each).
- Put "BREAK" on its own line between paragraphs for playback splitting.
- Do NOT include section titles or labels. Just the spoken words.
- Total length: 300-500 words. Keep it focused and practical.`,
      [{ role: "user", content: `Skill Level: ${skillLevel}\nTopic: ${voTopic}\n\nGenerate a voice overview for the Code Lab.` }], 1400
    );
    const cleaned = res.replace(/\*\*|\*|__|_|#{1,6}\s*/g, "").trim();
    setVoScript(cleaned);
    const parts = cleaned.split(/\n?BREAK\n?/).map(s => s.trim()).filter(Boolean);
    setVoSegments(parts);
    setVoLoading(false);
  };

  const voStop = () => {
    voSynthRef.current?.cancel();
    clearTimeout(voPlayRef.current);
    setVoPlaying(false);
    setVoCurrSeg(-1);
  };

  const voPlayFrom = (startIdx) => {
    if (!voSegments.length) return;
    setVoPlaying(true);
    const adv = (i) => {
      if (i >= voSegments.length) { setVoPlaying(false); setVoCurrSeg(-1); return; }
      setVoCurrSeg(i);
      const u = new SpeechSynthesisUtterance(voSegments[i]);
      const voice = voVoices.find(v => v.name === voSelVoice);
      if (voice) u.voice = voice;
      u.rate = voSpeed; u.pitch = 1.0; u.volume = 1;
      u.onend = () => { voPlayRef.current = setTimeout(() => adv(i + 1), 400); };
      u.onerror = () => { voPlayRef.current = setTimeout(() => adv(i + 1), 400); };
      voSynthRef.current?.cancel();
      voSynthRef.current?.speak(u);
    };
    adv(startIdx);
  };

  const voPause  = () => { voSynthRef.current?.pause();  setVoPlaying(false); };
  const voResume = () => { voSynthRef.current?.resume(); setVoPlaying(true);  };

  const voDownload = () => {
    const blob = new Blob([voScript], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `${voTopic.replace(/[^a-z0-9]/gi, "_")}_CodeLab_VoiceOverview.txt`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const voEnVoices = voVoices.filter(v => v.lang?.startsWith("en"));
  const voProgress = voSegments.length > 0 && voCurrSeg >= 0 ? Math.round(((voCurrSeg + 1) / voSegments.length) * 100) : 0;

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, loading]);

  useEffect(() => {
    setMsgs([{ role: "buddy", text: { beginner: "Welcome! I'll start from zero — what is Arduino, how to connect LEDs, and we'll build from there. What would you like to start with?", intermediate: "Great! You know the basics. I'll help you with sensors, motor drivers, and real projects. What are you working on?", expert: "Perfect! I'll stay technical and precise — advanced sensors, code logic, multi-module systems. What do you need?" }[skillLevel] }]);
  }, [skillLevel]);

  const changeSkill = async (lvl) => {
    setSkillLevel(lvl);
    const updated = { ...user, roboticsSkill: lvl };
    onUpdateUser && onUpdateUser(updated);
  };

  const send = async (msg) => {
    setMsgs(m => [...m, { role: "user", text: msg }]); setTyped(""); setLoading(true);
    const history = [...msgs, { role: "user", text: msg }].map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
    const r = await ai(`You are a friendly Robotics & Arduino AI mentor for a ${skillLevel} level student in Grade ${user?.grade || "8"}. Keep answers clear, practical, and appropriately technical for their level. For code, use Arduino C++. Be encouraging and use simple analogies for beginners.`, history, 900);
    setMsgs(m => [...m, { role: "buddy", text: cleanMD(r) }]); setLoading(false);
  };

  const sensors = [
    { name: "HC-SR04 Ultrasonic", desc: "Measures distance using sound waves. Great for obstacle avoidance robots.", range: "2cm – 400cm", pins: "VCC, GND, TRIG, ECHO" },
    { name: "DHT11 Temp & Humidity", desc: "Reads temperature and humidity from the environment.", range: "0–50°C, 20–90% RH", pins: "VCC, DATA, GND" },
    { name: "IR Sensor", desc: "Detects infrared light — used for line following and object detection.", range: "2cm – 30cm", pins: "VCC, GND, OUT" },
    { name: "MPU-6050 Gyro", desc: "6-axis motion sensor — detects tilt, rotation and acceleration.", range: "±250°/s to ±2000°/s", pins: "VCC, GND, SDA, SCL" },
    { name: "MQ-2 Gas Sensor", desc: "Detects smoke, LPG, CO and other gases in the air.", range: "300–10000ppm", pins: "VCC, GND, AOUT, DOUT" },
    { name: "Servo Motor SG90", desc: "Small servo for precise angular movement in robots and arms.", range: "0° – 180°", pins: "VCC (red), GND (brown), Signal (orange)" },
  ];
  const projects = [
    { name: "Line Following Robot", desc: "Build a robot that follows a black line on white surface using IR sensors.", level: "Beginner", time: "2–3 hrs" },
    { name: "Obstacle Avoidance Car", desc: "A robot that detects and avoids objects using ultrasonic sensor.", level: "Beginner", time: "3–4 hrs" },
    { name: "Weather Station", desc: "Display live temperature, humidity and pressure on an LCD screen.", level: "Intermediate", time: "3 hrs" },
    { name: "Robotic Arm", desc: "Control a 4-DOF arm using servo motors and a joystick.", level: "Intermediate", time: "5–6 hrs" },
    { name: "Bluetooth RC Car", desc: "Control a car wirelessly using Bluetooth and a smartphone app.", level: "Intermediate", time: "4 hrs" },
    { name: "Gesture Controlled Robot", desc: "Use an MPU-6050 glove to control robot movement with hand gestures.", level: "Advanced", time: "6–8 hrs" },
  ];
  const codes = [
    { title: "Blink LED", code: `void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}` },
    { title: "Ultrasonic Distance", code: `#define TRIG 9\n#define ECHO 10\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\nvoid loop() {\n  digitalWrite(TRIG, LOW); delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH); delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  long dur = pulseIn(ECHO, HIGH);\n  Serial.println(dur * 0.034 / 2);\n  delay(500);\n}` },
    { title: "Servo Sweep", code: `#include <Servo.h>\nServo s;\nvoid setup() { s.attach(9); }\nvoid loop() {\n  for(int i=0;i<=180;i++) { s.write(i); delay(15); }\n  for(int i=180;i>=0;i--) { s.write(i); delay(15); }\n}` },
  ];

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 26, fontWeight: 900, color: t.t1, margin: 0, marginBottom: 6 }}>Robotics & AI Hub</h2>
          <div style={{ display: "flex", gap: 8 }}><Badge t={t} color={t.O}>{skillLevel.charAt(0).toUpperCase() + skillLevel.slice(1)}</Badge><Badge t={t} color={t.B}>Grade {user?.grade}</Badge></div>
        </div>
        <Card t={t} style={{ padding: "10px 14px" }}>
          <div style={{ fontSize: 11, color: t.t2, fontWeight: 700, marginBottom: 7, textTransform: "uppercase", letterSpacing: 0.8 }}>Skill Level</div>
          <div style={{ display: "flex", gap: 6 }}>
            {["beginner", "intermediate", "expert"].map(l => (
              <button key={l} onClick={() => changeSkill(l)} style={{ padding: "5px 12px", borderRadius: 20, border: `1px solid ${skillLevel === l ? t.O : t.border}`, background: skillLevel === l ? t.O + "18" : t.inp, color: skillLevel === l ? t.O : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 11, textTransform: "capitalize" }}>{l}</button>
            ))}
          </div>
        </Card>
      </div>

      <Tabs t={t} color={t.O} tabs={[{ id: "chat", label: "🤖 AI Mentor" }, { id: "sensors", label: "📡 Sensor Guide" }, { id: "projects", label: "🔧 Projects" }, { id: "code", label: "💻 Code Examples" }, { id: "voice", label: "🔊 Voice Overview" }, { id: "troubleshoot", label: "🛠 Troubleshoot" }]} active={tab} onSelect={setTab} />

      {tab === "chat" && (
        <Card t={t}>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 12 }}>
            {["How does PWM work?", "Explain I2C protocol", "What is a motor driver?", "How to debounce a button?"].map(q => (
              <button key={q} onClick={() => send(q)} style={{ padding: "5px 12px", borderRadius: 20, border: `1px solid ${t.border}`, background: t.inp, color: t.t2, cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 600 }}>{q}</button>
            ))}
          </div>
          <div style={{ minHeight: 300, maxHeight: 420, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
            {msgs.map((m, i) => <ChatBubble key={i} t={t} msg={m} accentColor={t.O} />)}
            {loading && <div style={{ display: "flex", gap: 8 }}><div style={{ width: 32, height: 32, borderRadius: "50%", background: `linear-gradient(135deg,${t.O},#FCD34D)`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#0F172A", fontSize: 11 }}>AI</div><div style={{ padding: "12px 16px", background: t.card, borderRadius: 18, border: `1px solid ${t.border}`, display: "flex", gap: 5 }}>{[0,1,2].map(i => <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: t.O, animation: `dotPulse ${0.6+i*0.2}s ease-in-out infinite alternate` }} />)}</div></div>}
            <div ref={chatEndRef} />
          </div>
          <Card t={t} style={{ padding: 12 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => e.key === "Enter" && typed.trim() && send(typed)} placeholder="Ask about Arduino, sensors, circuits, projects..." style={{ ...iS(t), flex: 1 }} />
              <Btn t={t} onClick={() => typed.trim() && send(typed)} disabled={loading} style={{ background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", padding: "11px 20px" }}>Send</Btn>
            </div>
          </Card>
        </Card>
      )}

      {tab === "sensors" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>{sensors.map(s => <Card t={t} key={s.name} onClick={() => { send(`Explain how to use ${s.name} with Arduino — wiring and code`); setTab("chat"); }} style={{ cursor: "pointer" }}><div style={{ fontWeight: 800, color: t.t1, fontSize: 14, marginBottom: 5 }}>{s.name}</div><div style={{ color: t.t2, fontSize: 13, lineHeight: 1.6, marginBottom: 8 }}>{s.desc}</div><div style={{ fontSize: 12 }}><span style={{ color: t.B, fontWeight: 700 }}>Range: </span><span style={{ color: t.t2 }}>{s.range}</span></div><div style={{ fontSize: 12, marginBottom: 10 }}><span style={{ color: t.A, fontWeight: 700 }}>Pins: </span><span style={{ color: t.t2 }}>{s.pins}</span></div><span style={{ color: t.O, fontSize: 12, fontWeight: 700 }}>Ask AI →</span></Card>)}</div>}

      {tab === "projects" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>{projects.map(p => <Card t={t} key={p.name} onClick={() => { send(`Step-by-step instructions to build: ${p.name}`); setTab("chat"); }} style={{ cursor: "pointer" }}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}><div style={{ fontWeight: 800, color: t.t1, fontSize: 14 }}>{p.name}</div><Badge t={t} color={p.level === "Beginner" ? t.C : p.level === "Intermediate" ? t.A : t.E}>{p.level}</Badge></div><div style={{ color: t.t2, fontSize: 13, lineHeight: 1.6, marginBottom: 8 }}>{p.desc}</div><div style={{ color: t.B, fontSize: 12, fontWeight: 700 }}>Time: {p.time}</div></Card>)}</div>}

      {tab === "code" && <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>{codes.map(ex => <Card t={t} key={ex.title}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}><div style={{ fontWeight: 800, color: t.t1, fontSize: 14 }}>{ex.title}</div><Btn t={t} variant="ghost" onClick={() => { send(`Explain this code:\n${ex.code}`); setTab("chat"); }} style={{ fontSize: 12, padding: "6px 12px" }}>Explain</Btn></div><pre style={{ background: t.bg, border: `1px solid ${t.border}`, borderRadius: 10, padding: "14px 16px", color: t.B, fontSize: 12, overflowX: "auto", margin: 0, lineHeight: 1.7, fontFamily: "'Fira Code',monospace" }}>{ex.code}</pre></Card>)}<Card t={t}><div style={{ fontWeight: 700, color: t.t1, marginBottom: 8 }}>Request Custom Code</div><div style={{ display: "flex", gap: 8 }}><input placeholder="Describe what the code should do..." style={{ ...iS(t), flex: 1 }} onKeyDown={e => e.key === "Enter" && e.target.value.trim() && (send("Write Arduino code for: " + e.target.value), setTab("chat"), (e.target.value = ""))} /><Btn t={t} style={{ background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", padding: "11px 18px" }} onClick={e => { const inp = e.target.closest("div").querySelector("input"); if (inp?.value.trim()) { send("Write Arduino code for: " + inp.value); setTab("chat"); inp.value = ""; } }}>Generate</Btn></div></Card></div>}

      {tab === "voice" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Input Card */}
          <Card t={t}>
            <div style={{ fontWeight: 900, color: t.t1, fontSize: 16, marginBottom: 4 }}>🔊 Code Lab Voice Overview</div>
            <div style={{ color: t.t2, fontSize: 13, marginBottom: 16 }}>Get a spoken explanation of any coding or robotics concept — tailored to your skill level.</div>

            <Field t={t} label="Topic" style={{ marginBottom: 13 }}>
              <input value={voTopic} onChange={e => setVoTopic(e.target.value)}
                onKeyDown={e => e.key === "Enter" && voTopic.trim() && voGenerate()}
                placeholder="e.g. How PWM works, I2C protocol, PID controllers, Servo control…"
                style={iS(t)} />
            </Field>

            {/* Quick topic chips */}
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 14 }}>
              {["How PWM works", "I2C vs SPI", "PID controller basics", "Interrupts in Arduino", "H-bridge motor driver", "Bluetooth serial comms"].map(q => (
                <button key={q} onClick={() => setVoTopic(q)}
                  style={{ padding: "5px 11px", borderRadius: 20, border: `1px solid ${voTopic === q ? t.O : t.border}`, background: voTopic === q ? t.O + "18" : t.inp, color: voTopic === q ? t.O : t.t2, cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 600, transition: "all 0.15s" }}>{q}
                </button>
              ))}
            </div>

            <Field t={t} label="Narration Style" style={{ marginBottom: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {[["conversational","Conversational","Friendly teacher tone"],["lecture","Lecture","Structured academic"],["story","Story","Narrative & analogies"]].map(([v,l,d]) => (
                  <button key={v} onClick={() => setVoStyle(v)}
                    style={{ padding: "10px 8px", borderRadius: 10, border: `2px solid ${voStyle === v ? t.O : t.border}`, background: voStyle === v ? t.O + "15" : t.inp, color: voStyle === v ? t.O : t.t2, cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 12, textAlign: "center", transition: "all 0.15s" }}>
                    <div>{l}</div><div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, opacity: 0.8 }}>{d}</div>
                  </button>
                ))}
              </div>
            </Field>

            <Btn t={t} onClick={voGenerate} disabled={voLoading || !voTopic.trim()} full
              style={{ background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", padding: "13px", fontSize: 15 }}>
              {voLoading ? <><Spinner color="#0F172A" />&nbsp;Generating Voice Overview…</> : "Generate Voice Overview"}
            </Btn>
          </Card>

          {/* Player */}
          {voSegments.length > 0 && (
            <>
              <Card t={t} glow={t.O} style={{ padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                  <div>
                    <div style={{ fontWeight: 900, color: t.t1, fontSize: 17 }}>{voTopic}</div>
                    <div style={{ color: t.t2, fontSize: 13, marginTop: 3 }}>Code Lab · {skillLevel} · {voSegments.length} segments</div>
                  </div>
                  <Btn t={t} variant="ghost" onClick={voDownload} style={{ fontSize: 12, padding: "7px 13px" }}>Download</Btn>
                </div>

                {/* Progress bar */}
                <div style={{ height: 6, borderRadius: 3, background: t.bg2, overflow: "hidden", marginBottom: 14 }}>
                  <div style={{ height: "100%", width: voProgress + "%", borderRadius: 3, background: `linear-gradient(90deg,${t.O},#FCD34D)`, transition: "width 0.4s ease" }} />
                </div>

                <div style={{ color: t.t2, fontSize: 13, textAlign: "center", marginBottom: 16 }}>
                  {voCurrSeg >= 0 ? `Playing segment ${voCurrSeg + 1} of ${voSegments.length}` : voPlaying ? "Playing…" : "Ready to play"}
                </div>

                {/* Controls */}
                <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
                  <button onClick={() => voPlayFrom(0)} disabled={voPlaying}
                    style={{ width: 48, height: 48, borderRadius: "50%", border: "none", background: t.inp, color: t.t2, cursor: voPlaying ? "not-allowed" : "pointer", fontSize: 16, opacity: voPlaying ? 0.4 : 1 }}>⏮</button>
                  {voPlaying
                    ? <button onClick={voPause} style={{ width: 56, height: 56, borderRadius: "50%", border: "none", background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", cursor: "pointer", fontSize: 20, fontWeight: 900 }}>⏸</button>
                    : <button onClick={() => voPlayFrom(voCurrSeg >= 0 ? voCurrSeg : 0)} style={{ width: 56, height: 56, borderRadius: "50%", border: "none", background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", cursor: "pointer", fontSize: 20, fontWeight: 900 }}>▶</button>
                  }
                  <button onClick={voStop}
                    style={{ width: 48, height: 48, borderRadius: "50%", border: "none", background: t.inp, color: t.t2, cursor: "pointer", fontSize: 16 }}>⏹</button>
                </div>

                {/* Voice & Speed */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
                  <Field t={t} label="Voice">
                    <select value={voSelVoice} onChange={e => setVoSelVoice(e.target.value)} style={iS(t)}>
                      {voEnVoices.length > 0
                        ? voEnVoices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)
                        : <option>Default Voice</option>}
                    </select>
                  </Field>
                  <Field t={t} label={`Speed: ${voSpeed}x`}>
                    <input type="range" min="0.6" max="1.4" step="0.1" value={voSpeed}
                      onChange={e => setVoSpeed(parseFloat(e.target.value))}
                      style={{ width: 120, accentColor: t.O, cursor: "pointer" }} />
                  </Field>
                </div>
              </Card>

              {/* Segment transcript */}
              <Card t={t}>
                <div style={{ fontWeight: 700, color: t.t1, fontSize: 14, marginBottom: 14 }}>Transcript — {voSegments.length} segments</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {voSegments.map((seg, i) => (
                    <div key={i} onClick={() => { voStop(); voPlayFrom(i); }}
                      style={{ padding: "12px 16px", borderRadius: 10, background: voCurrSeg === i ? t.O + "18" : t.inp, border: `1px solid ${voCurrSeg === i ? t.O : t.border}`, cursor: "pointer", transition: "all 0.15s" }}>
                      <div style={{ color: voCurrSeg === i ? t.O : t.t2, fontSize: 11, fontWeight: 700, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.8 }}>
                        {voCurrSeg === i ? "▶ Playing" : `Segment ${i + 1}`}
                      </div>
                      <div style={{ color: t.t1, fontSize: 13, lineHeight: 1.7 }}>{seg}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {tab === "troubleshoot" && <div style={{ display: "flex", flexDirection: "column", gap: 12 }}><Card t={t}><div style={{ fontWeight: 800, color: t.t1, fontSize: 15, marginBottom: 8 }}>Describe Your Problem</div><textarea rows={4} placeholder="e.g. My servo keeps jittering and won't hold position..." style={{ ...iS(t), resize: "vertical", marginBottom: 12 }} /><Btn t={t} style={{ background: `linear-gradient(135deg,${t.O},#FCD34D)`, color: "#0F172A", padding: "11px 24px" }} onClick={e => { const ta = e.target.closest("div")?.querySelector("textarea"); if (ta?.value.trim()) { send("I have this robotics problem: " + ta.value); setTab("chat"); } }}>Diagnose Problem</Btn></Card><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>{[["Motor not spinning","Check power & driver wiring"],["Sensor reads 0","Check VCC & signal connections"],["Code won't upload","Check COM port & board selection"],["Servo jittering","Add capacitor across power pins"],["Bluetooth not pairing","Default password: 1234 or 0000"],["Arduino keeps resetting","Power supply may be insufficient"]].map(([ti,hi]) => <div key={ti} onClick={() => { send(`Help me fix: ${ti}`); setTab("chat"); }} style={{ padding: "12px 14px", borderRadius: 10, background: t.inp, border: `1px solid ${t.border}`, cursor: "pointer" }}><div style={{ color: t.E, fontWeight: 700, fontSize: 13, marginBottom: 3 }}>{ti}</div><div style={{ color: t.t2, fontSize: 12 }}>{hi}</div></div>)}</div></div>}
    </div>
  );
}

/* ── 2D DIAGRAM GENERATOR ───────────────────────────────────────────────────── */
/* NEW DiagramGenerator with direct AI SVG generation */

function DiagramGenerator({ t, user }) {
  const [topic,       setTopic]       = useState("");
  const [subject,     setSubject]     = useState("Biology");
  const [diagramType, setDiagramType] = useState("auto");
  const [loading,     setLoading]     = useState(false);
  const [diagram,     setDiagram]     = useState(null);
  const [error,       setError]       = useState("");

  const QUICK = [
    ["Human Heart","Biology"],["Cell Structure","Biology"],["Photosynthesis","Biology"],
    ["Digestive System","Biology"],["Human Eye","Biology"],["Neuron","Biology"],
    ["Water Cycle","Geography"],["Solar System","Physics"],["Atom Structure","Physics"],
    ["Newton's Laws","Physics"],["DNA Structure","Biology"],["Mitosis","Biology"],
    ["Food Chain","Biology"],["OSI Model","Computer Science"],["Binary Tree","Computer Science"],
    ["Rock Cycle","Geography"],["Periodic Trends","Chemistry"],["Electric Circuit","Physics"],
  ];
  const TYPES = [
    { id:"auto",       label:"Auto — Best for topic" },
    { id:"labeled",    label:"Labeled Diagram" },
    { id:"cycle",      label:"Cycle / Process" },
    { id:"hierarchy",  label:"Hierarchy / Tree" },
    { id:"flowchart",  label:"Flowchart" },
    { id:"comparison", label:"Comparison Table" },
    { id:"mindmap",    label:"Mind Map" },
  ];

  const SCHEMAS = {
    labeled:   `{"type":"labeled","title":"Human Heart","description":"Cross-section of the human heart","parts":[{"id":"1","name":"Left Ventricle","detail":"Pumps oxygenated blood to the body","angle":200,"color":"#EF4444"},{"id":"2","name":"Right Atrium","detail":"Receives deoxygenated blood","angle":340,"color":"#3B82F6"}]}
Parts: 6-12 items. angle=0-360 spread EVENLY (e.g. 4 parts: 45,135,225,315). No two angles within 25° of each other.`,
    cycle:     `{"type":"cycle","title":"Water Cycle","description":"Continuous movement of water","steps":[{"id":1,"label":"Evaporation","detail":"Sun heats water into vapour","color":"#F59E0B"},{"id":2,"label":"Condensation","detail":"Vapour cools into clouds","color":"#3B82F6"}]}
Steps: 4-8, clockwise order.`,
    hierarchy: `{"type":"hierarchy","title":"Animal Kingdom","description":"Classification of animals","root":{"label":"Animals","color":"#8B5CF6","children":[{"label":"Vertebrates","color":"#3B82F6","detail":"Have backbone","children":[{"label":"Mammals","color":"#10B981","detail":"Warm-blooded"},{"label":"Birds","color":"#F59E0B","detail":"Have feathers"}]},{"label":"Invertebrates","color":"#EF4444","detail":"No backbone","children":[{"label":"Insects","color":"#F97316","detail":"6 legs"}]}]}}
Max 4 levels, max 4 children per node.`,
    flowchart: `{"type":"flowchart","title":"Photosynthesis","description":"Steps of photosynthesis","nodes":[{"id":"n1","label":"Sunlight Absorbed","shape":"oval","color":"#F59E0B"},{"id":"n2","label":"Light Reactions","shape":"rect","color":"#10B981"},{"id":"n3","label":"Enough ATP?","shape":"diamond","color":"#8B5CF6"},{"id":"n4","label":"Calvin Cycle","shape":"rect","color":"#3B82F6"}],"edges":[{"from":"n1","to":"n2","label":""},{"from":"n2","to":"n3","label":""},{"from":"n3","to":"n4","label":"Yes"}]}
4-9 nodes. Shapes: oval=start/end, rect=process, diamond=decision. Edges reference only real node ids.`,
    comparison:`{"type":"comparison","title":"Mitosis vs Meiosis","description":"Cell division comparison","colA":"Mitosis","colB":"Meiosis","colorA":"#3B82F6","colorB":"#10B981","rows":[{"aspect":"Purpose","a":"Growth & repair","b":"Sexual reproduction"},{"aspect":"Divisions","a":"1","b":"2"},{"aspect":"Cells produced","a":"2","b":"4"}]}
6-9 rows. Keep cell text short (max 6 words each).`,
    mindmap:   `{"type":"mindmap","title":"Newton's Laws","description":"Classical mechanics","center":"Newton's Laws","color":"#8B5CF6","branches":[{"label":"First Law","color":"#3B82F6","detail":"Inertia — object stays at rest or motion","leaves":["No net force","Inertia"]},{"label":"Second Law","color":"#10B981","detail":"F = ma","leaves":["Force","Mass","Acceleration"]}]}
3-6 branches, 1-4 leaves each.`,
  };

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true); setDiagram(null); setError("");

    const autoGuide = `Choose the BEST type for "${topic}":
- labeled → any organ, structure, object with named parts (heart, cell, eye, atom)
- cycle → repeating processes (water cycle, carbon cycle, rock cycle)  
- hierarchy → classification, taxonomy, organisation charts
- flowchart → step-by-step processes with decisions
- comparison → comparing two things side by side
- mindmap → concepts and their subtopics`;

    const pick  = diagramType === "auto" ? "auto" : diagramType;
    const schema = SCHEMAS[pick === "auto" ? "labeled" : pick] || SCHEMAS.labeled;

    const prompt = `You generate structured diagram data for educational diagrams. Return ONLY valid JSON, no explanation, no markdown.

Topic: ${topic}
Subject: ${subject}, Grade: ${user.grade}
${pick === "auto" ? autoGuide : `Type: ${pick}`}

Follow this EXACT schema:
${schema}

Requirements:
- Be scientifically accurate for Grade ${user.grade}
- Labels: max 4 words. Details: max 10 words.  
- Include ALL key parts of "${topic}"
- Return ONLY the JSON object.`;

    const raw = await gemini(prompt, 1800);
    if (raw.error) {
      setError(raw.error === "no-key"
        ? "Gemini API key not configured. Add VITE_GEMINI_KEY to your .env file."
        : `Gemini error: ${raw.error}`);
      setLoading(false); return;
    }
    try {
      const clean = raw.text.replace(/```json|```/g,"").trim();
      const s = clean.indexOf("{"), e2 = clean.lastIndexOf("}");
      if (s === -1) throw new Error("no json");
      const d = JSON.parse(clean.slice(s, e2+1));
      setDiagram(d);
    } catch {
      setError("Could not parse diagram. Please try again.");
    }
    setLoading(false);
  };

  // ═══════════════════════════════════════════════════════════
  // RENDERERS — all layout is computed by code, never by AI
  // ═══════════════════════════════════════════════════════════
  const W = 860, H = 540;
  const dk    = t.dark;
  const BG    = dk ? "#0d1117" : "#f7f9ff";
  const CARD  = dk ? "#161c2a" : "#ffffff";
  const T1    = dk ? "#dde8ff" : "#111827";
  const T2    = dk ? "#7a96c4" : "#6b7280";
  const BORD  = dk ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.09)";
  const ff    = "Arial, sans-serif";

  /* Wraps text into lines of maxChars */
  const wrap = (txt, maxChars) => {
    if (!txt) return [""];
    const words = String(txt).split(" ");
    const lines = []; let cur = "";
    for (const w of words) {
      if ((cur+" "+w).trim().length > maxChars) { if(cur) lines.push(cur); cur=w; }
      else cur = (cur+" "+w).trim();
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [String(txt)];
  };

  /* Renders multi-line <text> centred at (x,y) */
  const ML = ({ text, x, y, fs=11, fw="normal", fill=T1, anchor="middle", lh=14, max=16 }) => {
    const lines = wrap(String(text||""), max);
    const top   = y - ((lines.length-1)*lh)/2;
    return (<>
      {lines.map((l,i)=>(
        <text key={i} x={x} y={top+i*lh} textAnchor={anchor} fontSize={fs} fontWeight={fw}
          fill={fill} fontFamily={ff}>{l}</text>
      ))}
    </>);
  };

  // ── LABELED ──────────────────────────────────────────────
  const renderLabeled = (d) => {
    const parts  = (d.parts||[]).slice(0,12);
    const cx=W/2, cy=H/2+8, R=100;

    return (<g>
      {/* Central shape */}
      <ellipse cx={cx} cy={cy} rx={R} ry={R*0.85} fill={dk?"#1a2540":"#EEF2FF"} stroke="#4F6EF7" strokeWidth={2.5}/>
      <ML text={d.title} x={cx} y={cy} fs={12} fw="700" fill={T1} max={14} lh={15}/>

      {parts.map((p,i)=>{
        const rad  = (p.angle*Math.PI)/180;
        // point on ellipse edge
        const ex   = cx + R*Math.cos(rad);
        const ey   = cy + R*0.85*Math.sin(rad);
        // label anchor — far enough out to avoid overlap
        const dist = 195;
        const lx   = cx + dist*Math.cos(rad);
        const ly   = cy + dist*0.85*Math.sin(rad);
        // elbow point halfway
        const kx   = cx + (R+50)*Math.cos(rad);
        const ky   = cy + (R+50)*0.85*Math.sin(rad);
        const c    = p.color||"#4F6EF7";
        const isR  = lx>=cx;
        const bW=128, bH=40;
        const bx   = isR ? lx : lx-bW;
        const by   = ly-bH/2;

        return (<g key={i}>
          <polyline points={`${ex},${ey} ${kx},${ky} ${lx},${ly}`}
            fill="none" stroke={c} strokeWidth={1.4} strokeDasharray="5,3" opacity={0.7}/>
          <circle cx={ex} cy={ey} r={3.5} fill={c}/>
          {/* label box */}
          <rect x={bx} y={by} width={bW} height={bH} rx={7}
            fill={CARD} stroke={c} strokeWidth={1.5}/>
          <text x={bx+bW/2} y={by+13} textAnchor="middle" fontSize={10.5} fontWeight="700"
            fill={c} fontFamily={ff}>{String(p.name).slice(0,20)}</text>
          <text x={bx+bW/2} y={by+27} textAnchor="middle" fontSize={9} fill={T2} fontFamily={ff}>
            {String(p.detail||"").slice(0,30)}
          </text>
          {/* number badge */}
          <circle cx={isR?bx:bx+bW} cy={by} r={8} fill={c}/>
          <text x={isR?bx:bx+bW} y={by+4} textAnchor="middle" fontSize={8.5} fontWeight="700"
            fill="#fff" fontFamily={ff}>{p.id}</text>
        </g>);
      })}
    </g>);
  };

  // ── CYCLE ─────────────────────────────────────────────────
  const renderCycle = (d) => {
    const steps=(d.steps||[]).slice(0,8);
    const n=steps.length;
    const cx=W/2, cy=H/2+12, R=170, nr=52;

    return (<g>
      {/* Dashed orbit ring */}
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={BORD} strokeWidth={1.5} strokeDasharray="6,4"/>

      {steps.map((s,i)=>{
        const a = (i/n)*2*Math.PI - Math.PI/2;
        const nx2 = cx+R*Math.cos(a), ny2 = cy+R*Math.sin(a);
        const c   = s.color||`hsl(${Math.round(i*360/n)},65%,55%)`;
        // arrow from this node to next
        const a2   = ((i+1)%n)/n*2*Math.PI - Math.PI/2;
        const midA = a + (a2-a)*0.5;
        const arcR = R+38;
        const p1x  = cx+(R+nr)*Math.cos(a), p1y = cy+(R+nr)*Math.sin(a);
        const p2x  = cx+(R+nr)*Math.cos(a2),p2y = cy+(R+nr)*Math.sin(a2);
        const mx2  = cx+arcR*Math.cos(midA), my2 = cy+arcR*Math.sin(midA);
        const nc   = steps[(i+1)%n].color||`hsl(${Math.round(((i+1)%n)*360/n)},65%,55%)`;

        return (<g key={i}>
          <defs>
            <marker id={`ca${i}`} markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
              <polygon points="0 0,7 3.5,0 7" fill={nc} opacity={0.85}/>
            </marker>
          </defs>
          <path d={`M${p1x},${p1y} Q${mx2},${my2} ${p2x},${p2y}`}
            fill="none" stroke={nc} strokeWidth={2} opacity={0.75} markerEnd={`url(#ca${i})`}/>
          {/* Node */}
          <circle cx={nx2} cy={ny2} r={nr} fill={c+(dk?"28":"1a")} stroke={c} strokeWidth={2.5}/>
          {/* Number ring */}
          <circle cx={nx2} cy={ny2-nr+11} r={10} fill={c}/>
          <text x={nx2} y={ny2-nr+15} textAnchor="middle" fontSize={9.5} fontWeight="800"
            fill="#fff" fontFamily={ff}>{i+1}</text>
          <ML text={s.label} x={nx2} y={ny2+4} fs={11} fw="700" fill={T1} max={11} lh={13}/>
          {s.detail && <ML text={s.detail} x={nx2} y={ny2+30} fs={8.5} fill={T2} max={15} lh={11}/>}
        </g>);
      })}

      {/* Centre */}
      <circle cx={cx} cy={cy} r={42} fill={dk?"#1a2540":"#EEF2FF"} stroke={BORD} strokeWidth={1.5}/>
      <ML text={d.title} x={cx} y={cy} fs={10} fw="700" fill={T2} max={11} lh={13}/>
    </g>);
  };

  // ── HIERARCHY ─────────────────────────────────────────────
  const renderHierarchy = (d) => {
    if (!d.root) return null;
    const nW=118, nH=36, vGap=58, hGap=16;

    /* Recursive: returns {tree with x,y,subtreeW} */
    const layout = (node, depth) => {
      const kids = (node.children||[]).map(c=>layout(c, depth+1));
      let subtreeW = kids.reduce((s,k)=>s+k.subtreeW+hGap,0) - hGap;
      subtreeW = Math.max(subtreeW, nW);
      return { ...node, depth, subtreeW, kids };
    };
    const assign = (node, x) => {
      let kx = x - node.subtreeW/2;
      node.x = x;
      node.y = 52 + node.depth*(nH+vGap);
      node.kids.forEach(k=>{ assign(k, kx+k.subtreeW/2); kx+=k.subtreeW+hGap; });
    };
    const tree = layout(d.root, 0);
    assign(tree, W/2);

    const drawNode = (node) => {
      const c = node.color||"#8B5CF6";
      const items = [];
      // edges to children
      (node.kids||[]).forEach(k=>{
        items.push(<line key={`l${k.x}${k.y}`}
          x1={node.x} y1={node.y+nH/2} x2={k.x} y2={k.y-nH/2}
          stroke={c} strokeWidth={1.6} opacity={0.45}/>);
        items.push(...drawNode(k));
      });
      // node box
      items.push(
        <rect key={`r${node.x}${node.y}`} x={node.x-nW/2} y={node.y-nH/2} width={nW} height={nH} rx={8}
          fill={c+(dk?"28":"18")} stroke={c} strokeWidth={2}/>,
        <ML key={`t${node.x}${node.y}`} text={node.label} x={node.x} y={node.y+2} fs={10.5} fw="700" fill={T1} max={14} lh={13}/>
      );
      if (node.detail) items.push(
        <text key={`d${node.x}${node.y}`} x={node.x} y={node.y+nH/2+10} textAnchor="middle"
          fontSize={8.5} fill={T2} fontFamily={ff} fontStyle="italic">
          {String(node.detail).slice(0,26)}</text>
      );
      return items;
    };

    return (<g>{drawNode(tree)}</g>);
  };

  // ── FLOWCHART ─────────────────────────────────────────────
  const renderFlowchart = (d) => {
    const nodes=(d.nodes||[]).slice(0,9);
    const edges=d.edges||[];
    const nW=140, nH=38, vGap=62;
    /* Layout: single column, centred */
    const pos={};
    nodes.forEach((n,i)=>{
      pos[n.id]={ x:W/2, y:72+i*(nH+vGap) };
    });

    return (<g>
      {/* Edges */}
      {edges.map((e,i)=>{
        const f=pos[e.from], to=pos[e.to]; if(!f||!to) return null;
        const c = nodes.find(n=>n.id===e.from)?.color||"#6b7280";
        // straight line, from bottom of from-node to top of to-node
        const x1=f.x, y1=f.y+nH/2+2, x2=to.x, y2=to.y-nH/2-2;
        const my=(y1+y2)/2;
        return (<g key={i}>
          <defs>
            <marker id={`fa${i}`} markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto">
              <polygon points="0 0,8 4,0 8" fill={c} opacity={0.85}/>
            </marker>
          </defs>
          <path d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`}
            fill="none" stroke={c} strokeWidth={1.8} opacity={0.7} markerEnd={`url(#fa${i})`}/>
          {e.label&&<text x={x2+14} y={my} fontSize={9.5} fill={T2} fontFamily={ff}
            fontStyle="italic">{e.label}</text>}
        </g>);
      })}
      {/* Nodes */}
      {nodes.map(n=>{
        const p=pos[n.id]; if(!p) return null;
        const c=n.color||"#3B82F6";
        const {x,y}=p;
        if(n.shape==="diamond"){
          const hw=nW*0.56,hh=nH*0.78;
          return(<g key={n.id}>
            <polygon points={`${x},${y-hh} ${x+hw},${y} ${x},${y+hh} ${x-hw},${y}`}
              fill={c+(dk?"28":"18")} stroke={c} strokeWidth={2}/>
            <ML text={n.label} x={x} y={y+2} fs={10} fw="700" fill={T1} max={16} lh={12}/>
          </g>);
        }
        if(n.shape==="oval"){
          return(<g key={n.id}>
            <ellipse cx={x} cy={y} rx={nW*0.5} ry={nH*0.55}
              fill={c+(dk?"28":"18")} stroke={c} strokeWidth={2}/>
            <ML text={n.label} x={x} y={y+2} fs={10} fw="700" fill={T1} max={16} lh={12}/>
          </g>);
        }
        return(<g key={n.id}>
          <rect x={x-nW/2} y={y-nH/2} width={nW} height={nH} rx={8}
            fill={c+(dk?"28":"18")} stroke={c} strokeWidth={2}/>
          <ML text={n.label} x={x} y={y+2} fs={10} fw="700" fill={T1} max={18} lh={12}/>
        </g>);
      })}
    </g>);
  };

  // ── COMPARISON ─────────────────────────────────────────────
  const renderComparison = (d) => {
    const rows=(d.rows||[]).slice(0,9);
    const cA=d.colorA||"#3B82F6", cB=d.colorB||"#10B981";
    const topY=56, rH=Math.min(46,(H-topY-20)/Math.max(rows.length,1));
    const aspW=140, colW=(W-aspW-60)/2;
    const xAsp=30, xA=xAsp+aspW+10, xB=xA+colW+10;

    return (<g>
      {/* Header row */}
      <rect x={xA} y={topY} width={colW} height={34} rx={7} fill={cA+(dk?"33":"22")} stroke={cA} strokeWidth={2}/>
      <text x={xA+colW/2} y={topY+22} textAnchor="middle" fontSize={13} fontWeight="800"
        fill={cA} fontFamily={ff}>{d.colA||"A"}</text>
      <rect x={xB} y={topY} width={colW} height={34} rx={7} fill={cB+(dk?"33":"22")} stroke={cB} strokeWidth={2}/>
      <text x={xB+colW/2} y={topY+22} textAnchor="middle" fontSize={13} fontWeight="800"
        fill={cB} fontFamily={ff}>{d.colB||"B"}</text>
      <text x={xAsp+aspW/2} y={topY+22} textAnchor="middle" fontSize={11} fontWeight="600"
        fill={T2} fontFamily={ff}>Aspect</text>

      {rows.map((r,i)=>{
        const ry=topY+34+i*rH;
        const even=i%2===0;
        const rowBg=even?(dk?"rgba(255,255,255,0.025)":"rgba(0,0,60,0.025)"):"transparent";
        return (<g key={i}>
          <rect x={xAsp} y={ry} width={W-xAsp-20} height={rH} fill={rowBg}/>
          <line x1={xAsp} y1={ry} x2={W-20} y2={ry} stroke={BORD} strokeWidth={0.8}/>
          <line x1={xA-5} y1={ry} x2={xA-5} y2={ry+rH} stroke={BORD} strokeWidth={0.8}/>
          <line x1={xB-5} y1={ry} x2={xB-5} y2={ry+rH} stroke={BORD} strokeWidth={0.8}/>
          <ML text={r.aspect} x={xAsp+aspW/2} y={ry+rH/2} fs={10} fw="600" fill={T2}
            anchor="middle" max={16} lh={12}/>
          <ML text={r.a} x={xA+colW/2} y={ry+rH/2} fs={10} fill={T1}
            anchor="middle" max={20} lh={12}/>
          <ML text={r.b} x={xB+colW/2} y={ry+rH/2} fs={10} fill={T1}
            anchor="middle" max={20} lh={12}/>
        </g>);
      })}
      <line x1={xAsp} y1={topY+34+rows.length*rH} x2={W-20} y2={topY+34+rows.length*rH}
        stroke={BORD} strokeWidth={0.8}/>
    </g>);
  };

  // ── MIND MAP ───────────────────────────────────────────────
  const renderMindmap = (d) => {
    const branches=(d.branches||[]).slice(0,6);
    const n=branches.length;
    const cx=W/2, cy=H/2;
    const R1=148, R2=265;
    const cc=d.color||"#8B5CF6";

    return (<g>
      {branches.map((b,i)=>{
        const a  = (i/n)*2*Math.PI - Math.PI/2;
        const bx = cx+R1*Math.cos(a), by=cy+R1*Math.sin(a);
        const c  = b.color||`hsl(${Math.round(i*360/n)},62%,55%)`;
        const leaves=(b.leaves||[]).slice(0,4);
        const lCount=leaves.length;

        return (<g key={i}>
          {/* Center → branch */}
          <line x1={cx+68*Math.cos(a)} y1={cy+32*Math.sin(a)} x2={bx-58*Math.cos(a)} y2={by-26*Math.sin(a)}
            stroke={c} strokeWidth={2.5} opacity={0.7}/>
          {/* Branch bubble */}
          <ellipse cx={bx} cy={by} rx={58} ry={26} fill={c+(dk?"2a":"18")} stroke={c} strokeWidth={2}/>
          <ML text={b.label} x={bx} y={by+2} fs={11} fw="700" fill={T1} max={10} lh={13}/>

          {/* Leaves */}
          {leaves.map((leaf,li)=>{
            const spread=Math.min(0.7, lCount*0.2);
            const la = lCount===1 ? a : a - spread/2 + (li/(lCount-1))*spread;
            const lx = cx+R2*Math.cos(la), ly=cy+R2*Math.sin(la);
            return (<g key={li}>
              <line x1={bx+58*Math.cos(la)} y1={by+26*Math.sin(la)} x2={lx-42*Math.cos(la)} y2={ly-16*Math.sin(la)}
                stroke={c} strokeWidth={1.3} strokeDasharray="4,3" opacity={0.55}/>
              <rect x={lx-42} y={ly-14} width={84} height={28} rx={14}
                fill={CARD} stroke={c} strokeWidth={1.3}/>
              <ML text={leaf} x={lx} y={ly+2} fs={9.5} fill={T1} max={12} lh={11}/>
            </g>);
          })}
        </g>);
      })}

      {/* Centre node */}
      <ellipse cx={cx} cy={cy} rx={68} ry={32} fill={cc+(dk?"33":"22")} stroke={cc} strokeWidth={3}/>
      <ML text={d.center||d.title} x={cx} y={cy+2} fs={12} fw="800" fill={T1} max={12} lh={14}/>
    </g>);
  };

  const renderDiagram = () => {
    if (!diagram) return null;
    switch(diagram.type){
      case "labeled":    return renderLabeled(diagram);
      case "cycle":      return renderCycle(diagram);
      case "hierarchy":  return renderHierarchy(diagram);
      case "flowchart":  return renderFlowchart(diagram);
      case "comparison": return renderComparison(diagram);
      case "mindmap":    return renderMindmap(diagram);
      default:           return renderLabeled(diagram);
    }
  };

  const downloadSVG = () => {
    const el = document.getElementById("dg-svg");
    if (!el) return;
    const blob = new Blob([el.outerHTML], {type:"image/svg+xml"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${topic.replace(/[^a-z0-9]/gi,"_")}_diagram.svg`;
    a.click();
  };

  return (
    <div style={{ animation:"fadeUp 0.2s ease" }}>
      <div style={{ marginBottom:18 }}>
        <h2 style={{ fontSize:22, fontWeight:700, color:t.t1, margin:"0 0 4px", letterSpacing:"-0.025em" }}>Diagram Generator</h2>
        <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>AI-generated educational diagrams — labels, layout and spacing are always correct.</p>
      </div>

      <Card t={t} style={{ marginBottom:14 }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:13, marginBottom:13 }}>
          <Field t={t} label="Subject">
            <select value={subject} onChange={e=>setSubject(e.target.value)} style={iS(t)}>
              {["Biology","Physics","Chemistry","Geography","Mathematics","Computer Science","History","Economics"].map(s=><option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field t={t} label="Diagram Type">
            <select value={diagramType} onChange={e=>setDiagramType(e.target.value)} style={iS(t)}>
              {TYPES.map(tp=><option key={tp.id} value={tp.id}>{tp.label}</option>)}
            </select>
          </Field>
        </div>
        <Field t={t} label="Topic" style={{ marginBottom:13 }}>
          <input value={topic} onChange={e=>setTopic(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&generate()}
            placeholder="e.g. Human Heart, Water Cycle, Newton's Laws…" style={iS(t)}/>
        </Field>
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:14 }}>
          {QUICK.map(([q,sub])=>(
            <button key={q} onClick={()=>{setTopic(q);setSubject(sub);}}
              style={{ padding:"4px 11px", borderRadius:20, border:`1px solid ${topic===q?t.accent:t.border}`,
                background:topic===q?t.accent+"18":t.inp, color:topic===q?t.accent:t.t2,
                cursor:"pointer", fontSize:12, fontFamily:"inherit", fontWeight:topic===q?600:400, transition:"all 0.12s" }}>{q}</button>
          ))}
        </div>
        <Btn t={t} onClick={generate} disabled={loading||!topic.trim()} full style={{ padding:"13px", fontSize:15 }}>
          {loading ? <><Spinner color="#fff"/>&nbsp;Generating…</> : "✦ Generate Diagram"}
        </Btn>
      </Card>

      {error && <Card t={t} style={{ marginBottom:12 }}><div style={{ color:t.E, fontWeight:600 }}>{error}</div></Card>}

      {diagram && (
        <Card t={t}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
            <div>
              <div style={{ fontWeight:700, color:t.t1, fontSize:15 }}>{diagram.title}</div>
              <div style={{ color:t.t2, fontSize:12, marginTop:2 }}>{subject} · Grade {user.grade} · {String(diagram.type||"").toUpperCase()}</div>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <Btn t={t} variant="ghost" onClick={downloadSVG} style={{ fontSize:12, padding:"7px 14px" }}>↓ SVG</Btn>
              <Btn t={t} variant="ghost" onClick={generate} style={{ fontSize:12, padding:"7px 14px" }}>↺ Redo</Btn>
            </div>
          </div>
          <div style={{ border:`1px solid ${t.border}`, borderRadius:12, overflow:"hidden", background:BG }}>
            <svg id="dg-svg" viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", display:"block" }}
              xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="dg-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="1" fill={dk?"rgba(255,255,255,0.035)":"rgba(0,0,0,0.045)"}/>
                </pattern>
              </defs>
              <rect width={W} height={H} fill={BG}/>
              <rect width={W} height={H} fill="url(#dg-dots)"/>
              {/* Title bar */}
              <rect x={0} y={0} width={W} height={42} fill={dk?"rgba(0,0,0,0.3)":"rgba(255,255,255,0.75)"}/>
              <text x={W/2} y={27} textAnchor="middle" fontSize={14} fontWeight="800"
                fill={T1} fontFamily={ff}>{diagram.title}</text>
              <text x={W-12} y={27} textAnchor="end" fontSize={10} fill={T2} fontFamily={ff}>
                {subject} · Grade {user.grade}
              </text>
              <line x1={0} y1={42} x2={W} y2={42} stroke={BORD} strokeWidth={1}/>
              {/* Content */}
              {renderDiagram()}
              {/* Description footer */}
              {diagram.description&&(
                <text x={W/2} y={H-10} textAnchor="middle" fontSize={9.5} fill={T2}
                  fontFamily={ff} fontStyle="italic">{String(diagram.description).slice(0,100)}</text>
              )}
            </svg>
          </div>
        </Card>
      )}
    </div>
  );
}


/* ── TEACHER HUB ────────────────────────────────────────────────────────────── */


function Dashboard({ t, user, setPage }) {
  const isTeacher = user.role === "teacher";
  const gradeN = parseInt(user.grade);
  const gradeLabel = gradeN <= 5 ? "Elementary" : gradeN <= 8 ? "Middle School" : gradeN <= 10 ? "High School" : "Senior Secondary";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dayName = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date().getDay()];

  const studentCards = [
    { id:"notes",       title:"AI Notes",         desc:"Exam-ready notes from any topic",              color:t.accent, icon:"📄" },
    { id:"doubt",       title:"Doubt Solver",      desc:"Speak or type — answers in seconds",           color:t.C,     icon:"💬" },
    { id:"competitive", title:"Exam Prep",         desc:"Mock tests, JEE · NEET · UPSC · CAT",         color:t.E,     icon:"🏆" },
    { id:"schoolexam",  title:"School Exams",      desc:"Custom mock tests & planner for your syllabus",color:t.D,     icon:"🎓" },
    { id:"pomodoro",    title:"Focus Timer",       desc:"Pomodoro sessions with smart breaks",          color:t.C,     icon:"⏱" },
    { id:"coding",      title:"Coding Lab",        desc:"Python, JS, React — AI-guided curriculum",    color:t.B,     icon:"⌨" },
    { id:"mistakes",    title:"Mistake Detector",  desc:"AI reviews your answers, finds errors",        color:t.A,     icon:"✓" },
    { id:"robotics",    title:"Robotics & AI",     desc:"Arduino, sensors, projects, and more",         color:t.O,     icon:"🤖" },
  ];
  const teacherCards = [
    { id:"teacher",    title:"Teacher Portal",    desc:"Class analytics and student insights",   color:t.accent, icon:"📊" },
    { id:"upload",     title:"Upload & Generate", desc:"Turn materials into notes and tests",    color:t.C,     icon:"⬆" },
    { id:"diagrams",   title:"Diagrams",          desc:"Auto-generate labeled diagrams",         color:t.D,     icon:"◎" },
    { id:"coding",     title:"Coding Lab",        desc:"Build and review code with AI",          color:t.A,     icon:"⌨" },
  ];
  const cards = isTeacher ? teacherCards : studentCards;

  const quickActions = isTeacher
    ? [{ label:"Create a test", page:"upload" },{ label:"Class analytics", page:"teacher" },{ label:"Make a diagram", page:"diagrams" }]
    : [{ label:"Solve a doubt", page:"doubt" },{ label:"Mock test", page:"competitive" },{ label:"School exam", page:"schoolexam" },{ label:"AI notes", page:"notes" }];

  const recentItems = isTeacher
    ? [{ icon:"📊", text:"View class analytics", page:"teacher" },{ icon:"📁", text:"Upload new material", page:"upload" }]
    : [{ icon:"📄", text:"Generate notes for a topic", page:"notes" },{ icon:"🏆", text:"Take a practice test", page:"competitive" },{ icon:"💬", text:"Ask a doubt", page:"doubt" }];

  return (
    <div style={{ animation:"fadeUp 0.2s ease", maxWidth:1040, margin:"0 auto" }}>

      {/* Hero header */}
      <div style={{ paddingBottom:32, marginBottom:36, borderBottom:`1px solid ${t.border}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:16 }}>
          <div>
            <p style={{ color:t.t2, fontSize:12, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.07em", margin:"0 0 8px" }}>{dayName} · {greeting}</p>
            <h1 style={{ fontSize:30, fontWeight:800, color:t.t1, margin:"0 0 6px", letterSpacing:"-0.035em", lineHeight:1.15 }}>
              {user.name.split(" ")[0]}
            </h1>
            <p style={{ color:t.t2, fontSize:13.5, margin:0, lineHeight:1.5 }}>
              {user.school}
              {!isTeacher && <> &nbsp;·&nbsp; Grade {user.grade} &nbsp;·&nbsp; {gradeLabel}</>}
              {isTeacher && <> &nbsp;·&nbsp; Educator</>}
            </p>
          </div>
          {/* Quick action pills */}
          <div style={{ display:"flex", gap:7, flexWrap:"wrap", alignItems:"flex-start" }}>
            {quickActions.map(qa => (
              <button key={qa.label} onClick={() => setPage(qa.page)}
                style={{ padding:"7px 13px", borderRadius:20, border:`1px solid ${t.border}`, background:t.card, color:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:12.5, fontWeight:500, transition:"all 0.14s", whiteSpace:"nowrap", boxShadow:t.shadowSm }}
                onMouseEnter={e=>{ e.currentTarget.style.background=t.bg2; e.currentTarget.style.color=t.t1; e.currentTarget.style.borderColor=t.borderM; }}
                onMouseLeave={e=>{ e.currentTarget.style.background=t.card; e.currentTarget.style.color=t.t2; e.currentTarget.style.borderColor=t.border; }}
              >{qa.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Stats row */}
      {!isTeacher && (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:10, marginBottom:36 }}>
          {[
            { label:"Grade",    value:`Grade ${user.grade}`,    color:t.accent },
            { label:"Level",    value:gradeLabel.split(" ")[0], color:t.C },
            { label:"School",   value:user.school?.split(" ")[0]||"—", color:t.D },
            { label:"Platform", value:"EdHub AI",              color:t.A },
          ].map(s => (
            <div key={s.label} style={{ padding:"16px 18px", background:t.card, border:`1px solid ${t.border}`, borderRadius:12, boxShadow:t.shadow }}>
              <div style={{ fontSize:10.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:7 }}>{s.label}</div>
              <div style={{ fontSize:17, fontWeight:700, color:s.color, letterSpacing:"-0.02em", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Feature grid */}
      <div style={{ marginBottom:36 }}>
        <p style={{ fontSize:11, fontWeight:700, color:t.t3, letterSpacing:"0.08em", textTransform:"uppercase", margin:"0 0 14px" }}>
          {isTeacher ? "Teaching Tools" : "Learning Tools"}
        </p>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(230px,1fr))", gap:10 }}>
          {cards.map(card => (
            <div key={card.id} onClick={() => setPage(card.id)}
              style={{ padding:"20px", borderRadius:12, background:t.card, border:`1px solid ${t.border}`, cursor:"pointer", transition:"all 0.16s", boxShadow:t.shadow }}
              onMouseEnter={e=>{ e.currentTarget.style.borderColor=card.color+"50"; e.currentTarget.style.boxShadow=`${t.shadowL}, 0 0 0 1px ${card.color}20`; e.currentTarget.style.transform="translateY(-2px)"; }}
              onMouseLeave={e=>{ e.currentTarget.style.borderColor=t.border; e.currentTarget.style.boxShadow=t.shadow; e.currentTarget.style.transform=""; }}
            >
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                <div style={{ width:34, height:34, borderRadius:9, background:card.color+"10", border:`1px solid ${card.color}1C`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>{card.icon}</div>
                <span style={{ fontWeight:650, color:t.t1, fontSize:14, letterSpacing:"-0.015em" }}>{card.title}</span>
              </div>
              <p style={{ color:t.t2, fontSize:12.5, lineHeight:1.6, margin:"0 0 14px" }}>{card.desc}</p>
              <div style={{ display:"flex", alignItems:"center", gap:4, color:card.color, fontSize:12, fontWeight:600 }}>
                Open
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick start section */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
        <div style={{ padding:"20px 22px", background:t.card, border:`1px solid ${t.border}`, borderRadius:12, boxShadow:t.shadow }}>
          <p style={{ fontSize:11, fontWeight:700, color:t.t3, letterSpacing:"0.07em", textTransform:"uppercase", margin:"0 0 14px" }}>Quick Start</p>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {recentItems.map((item,i) => (
              <button key={i} onClick={() => setPage(item.page)}
                style={{ display:"flex", alignItems:"center", gap:11, padding:"10px 12px", borderRadius:9, border:`1px solid ${t.border}`, background:t.inp, color:t.t1, cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:500, textAlign:"left", transition:"all 0.13s" }}
                onMouseEnter={e=>{ e.currentTarget.style.background=t.bg2; e.currentTarget.style.borderColor=t.borderM; }}
                onMouseLeave={e=>{ e.currentTarget.style.background=t.inp; e.currentTarget.style.borderColor=t.border; }}
              >
                <span style={{ fontSize:15 }}>{item.icon}</span>
                <span style={{ color:t.t1, fontWeight:500 }}>{item.text}</span>
                <svg style={{ marginLeft:"auto", flexShrink:0 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={t.t3} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            ))}
          </div>
        </div>

        <div style={{ padding:"20px 22px", background:`linear-gradient(135deg,${t.accent}0C 0%,${t.D}08 100%)`, border:`1px solid ${t.accent}20`, borderRadius:12 }}>
          <p style={{ fontSize:11, fontWeight:700, color:t.accent, letterSpacing:"0.07em", textTransform:"uppercase", margin:"0 0 10px" }}>Platform</p>
          <p style={{ fontSize:17, fontWeight:700, color:t.t1, margin:"0 0 8px", letterSpacing:"-0.02em", lineHeight:1.3 }}>EdHub AI</p>
          <p style={{ color:t.t2, fontSize:12.5, lineHeight:1.65, margin:"0 0 18px" }}>
            AI-powered notes, doubt solving, mock tests, and a full coding curriculum — all in one platform.
          </p>
          <button onClick={() => setPage(isTeacher ? "teacher" : "notes")} style={{ padding:"8px 16px", borderRadius:8, border:"none", background:t.accent, color:"#fff", fontFamily:"inherit", fontWeight:600, fontSize:13, cursor:"pointer" }}>
            {isTeacher ? "Open Portal →" : "Start Learning →"}
          </button>
        </div>
      </div>
    </div>
  );
}


/* ── CLASSROOM CAPTURE ──────────────────────────────────────────────────────── */


function Teacher({ t, user }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [insight, setInsight] = useState("");

  const getInsight = async () => {
    if (!question.trim()) return;
    setLoading(true);
    const res = await claude(
      `You are an AI assistant for teachers at the grade ${user.grade} level. Provide actionable teaching insights, lesson plan suggestions, and student understanding analytics. Be specific and practical. Format your response with clear sections.`,
      [{ role: "user", content: question }], 1000
    );
    setInsight(res); setLoading(false);
  };

  const topics = [
    { subject: "Physics", topic: "Newton's Laws", clarity: 84, students: 34, mistakes: "Confusing velocity with speed, misapplying F=ma" },
    { subject: "Chemistry", topic: "Periodic Table", clarity: 61, students: 29, mistakes: "Wrong electron configuration, confusing groups/periods" },
    { subject: "Biology", topic: "Cell Division", clarity: 73, students: 31, mistakes: "Confusing mitosis/meiosis stages, missing chromosomal steps" },
    { subject: "Math", topic: "Trigonometry", clarity: 52, students: 28, mistakes: "Wrong SOH-CAH-TOA application, forgetting reference angles" },
  ];

  return (
    <div style={{ animation: "fadeUp 0.3s ease" }}>
      <h2 style={{ fontSize: 26, fontWeight: 900, color: t.t1, marginBottom: 6 }}>Teacher Hub</h2>
      <p style={{ color: t.t2, marginBottom: 24, fontSize: 14 }}>AI-powered class analytics, teaching insights, and student understanding data.</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 14, marginBottom: 24 }}>
        {[["127", "Total Students", t.B], ["12", "Classes This Week", t.A], ["71%", "Avg Clarity Score", t.C], ["89", "Doubts Resolved", t.D]].map(([v, l, c]) => (
          <Card t={t} key={l} glow={c} style={{ padding: 18 }}>
            <div style={{ fontSize: 32, fontWeight: 900, color: c, marginBottom: 4 }}>{v}</div>
            <div style={{ color: t.t2, fontSize: 13 }}>{l}</div>
          </Card>
        ))}
      </div>

      <Card t={t} style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 800, color: t.t1, fontSize: 16, marginBottom: 16 }}>Topic Clarity Analytics</div>
        {topics.map(a => (
          <div key={a.topic} style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <div><span style={{ color: t.t1, fontSize: 14, fontWeight: 700 }}>{a.topic}</span><span style={{ color: t.t2, fontSize: 13 }}> — {a.subject}</span></div>
              <span style={{ fontWeight: 800, color: a.clarity > 75 ? t.C : a.clarity > 60 ? t.A : t.E }}>{a.clarity}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: t.bg2, overflow: "hidden" }}>
              <div style={{ height: "100%", width: a.clarity + "%", borderRadius: 4, background: a.clarity > 75 ? `linear-gradient(90deg,${t.C},#34D399)` : a.clarity > 60 ? `linear-gradient(90deg,${t.A},#FBBF24)` : `linear-gradient(90deg,${t.E},#FB7185)`, transition: "width 1s ease" }} />
            </div>
            <div style={{ color: t.t2, fontSize: 12, marginTop: 5 }}>{a.students} students · Common mistakes: {a.mistakes}</div>
          </div>
        ))}
      </Card>

      <Card t={t}>
        <div style={{ fontWeight: 800, color: t.t1, fontSize: 16, marginBottom: 8 }}>AI Teaching Assistant</div>
        <div style={{ color: t.t2, fontSize: 13, marginBottom: 14 }}>Ask for lesson planning help, teaching strategies, or analysis of student performance data.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {["How to re-explain Newton's Laws to struggling students?", "Suggest activities for low clarity topics", "Generate a quiz for Grade " + user.grade + " Physics"].map(q => (
            <button key={q} onClick={() => setQuestion(q)} style={{ background: t.inp, color: t.t2, border: `1px solid ${t.border}`, borderRadius: 16, padding: "6px 14px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>{q}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && getInsight()} placeholder="Ask for teaching insights, quiz ideas, or lesson plans..." style={{ ...iS(t), flex: 1 }} />
          <Btn t={t} onClick={getInsight} disabled={loading || !question.trim()} style={{ padding: "11px 20px" }}>{loading ? <Spinner /> : "Ask AI"}</Btn>
        </div>
        {insight && <div style={{ marginTop: 16, background: t.inp, borderRadius: 10, padding: "16px 18px", border: `1px solid ${t.inpB}` }}><pre style={{ color: t.t2, fontSize: 14, lineHeight: 1.8, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{insight}</pre></div>}
      </Card>
    </div>
  );
}


/* ── CODING LAB ─────────────────────────────────────────────────────────────── */

const CODING_TOPICS = {
  python: {
    beginner:     ["Variables & Data Types","If/Else Conditions","Loops (for & while)","Functions","Lists & Tuples","Dictionaries","String Methods","File I/O Basics"],
    intermediate: ["Classes & OOP","Modules & Packages","List Comprehensions","Lambda & Map/Filter","Exception Handling","Decorators","Generators","Regular Expressions"],
    advanced:     ["Async/Await","Context Managers","Metaclasses","Descriptors","Memory Management","Design Patterns","Performance Optimization","Type Hints & Protocols"],
  },
  javascript: {
    beginner:     ["Variables & let/const","Functions & Scope","Arrays & Methods","Objects & JSON","DOM Manipulation","Events & Listeners","Template Literals","Arrow Functions"],
    intermediate: ["Promises & Async/Await","Closures","Prototype Chain","ES6 Modules","Fetch API","Error Handling","Higher-Order Functions","Destructuring"],
    advanced:     ["Event Loop & Concurrency","Web Workers","Proxy & Reflect","Generator Functions","Memory Leaks","Service Workers","Design Patterns","Performance APIs"],
  },
  react: {
    beginner:     ["JSX & Components","Props & Children","useState Hook","useEffect Hook","Conditional Rendering","List Rendering","Handling Events","Forms in React"],
    intermediate: ["useRef & useMemo","useContext & Providers","Custom Hooks","React Router Basics","State Lifting","Component Composition","Error Boundaries","Code Splitting"],
    advanced:     ["useReducer & Flux","Performance Optimization","Concurrent Features","React Server Components","Testing with Jest","State Machines (XState)","Micro-Frontends","Advanced Patterns"],
  },
  cpp: {
    beginner:     ["Variables & Data Types","Input/Output (cin/cout)","If/Else & Switch","Loops (for/while/do)","Functions","Arrays & Strings","Pointers Basics","Structs"],
    intermediate: ["Classes & OOP","Inheritance & Polymorphism","Templates","STL Containers","Operator Overloading","Exception Handling","File I/O","Namespaces"],
    advanced:     ["Move Semantics & RAII","Smart Pointers","Multithreading","Template Metaprogramming","Memory Management","Design Patterns","Compiler Optimizations","SFINAE & Concepts"],
  },
  java: {
    beginner:     ["Variables & Data Types","Control Flow","Methods","Arrays","Classes & Objects","Constructors","String Methods","Scanner Input"],
    intermediate: ["Inheritance & Polymorphism","Interfaces & Abstract Classes","Collections Framework","Exception Handling","Generics","Streams API","File I/O","Lambda Expressions"],
    advanced:     ["Multithreading & Concurrency","Design Patterns","JVM Internals","Reflection API","Spring Boot Basics","Testing with JUnit","Memory Management","Functional Interfaces"],
  },
};

const AIML_TOPICS = {
  beginner: [
    { id:"what-is-ai",   title:"What is AI?",              desc:"Understand artificial intelligence from scratch." },
    { id:"what-is-ml",   title:"What is Machine Learning?", desc:"How machines learn from data." },
    { id:"types-ml",     title:"Types of ML",              desc:"Supervised, Unsupervised & Reinforcement." },
    { id:"ml-examples",  title:"Simple ML Examples",       desc:"Real-world applications you already use." },
  ],
  intermediate: [
    { id:"linear-reg",     title:"Linear Regression",      desc:"Predict numbers with a line of best fit." },
    { id:"classification", title:"Classification",         desc:"Teach AI to sort things into categories." },
    { id:"neural-nets",    title:"Neural Networks Basics",  desc:"How layers of neurons learn patterns." },
    { id:"data-prep",      title:"Data Preprocessing",     desc:"Cleaning and preparing data for ML." },
  ],
  advanced: [
    { id:"train-workflow", title:"Model Training Workflow", desc:"End-to-end ML pipeline explained." },
    { id:"loss-fn",        title:"Loss Functions",          desc:"How models measure their own mistakes." },
    { id:"backprop",       title:"Backpropagation",         desc:"The maths behind how neural nets learn." },
    { id:"overfit",        title:"Overfitting & Underfitting", desc:"Why models fail and how to fix them." },
    { id:"eval",           title:"Model Evaluation",        desc:"Accuracy, precision, recall, F1 explained." },
  ],
};

const STEP_LABELS = ["Introduction","Example Code","Code Explained","Guided Practice","Mini Challenge"];

const LANG_LABELS = { python:"Python 🐍", javascript:"JavaScript ⚡", react:"React ⚛️", cpp:"C++ 💻", java:"Java ☕" };
const LANG_COLORS = { python:"#3B82F6", javascript:"#F59E0B", react:"#22D3EE", cpp:"#8B5CF6", java:"#F97316" };

const DEFAULT_CODE = {
  python:"# Write your Python code here\nname = 'EdHub'\nprint(f'Hello, {name}! 🐍')\nfor i in range(1, 6):\n    print(f'Count: {i}')\n",
  javascript:"// Write your JavaScript code here\nconst name = 'EdHub';\nconsole.log(`Hello, ${name}! ⚡`);\n\nconst nums = [1,2,3,4,5];\nconst doubled = nums.map(n => n * 2);\nconsole.log('Doubled:', doubled);\n",
  react:"function Counter() {\n  const [count, setCount] = React.useState(0);\n  return (\n    <div style={{textAlign:'center',padding:30,fontFamily:'sans-serif'}}>\n      <h2 style={{color:'#22D3EE'}}>⚛️ React Counter</h2>\n      <p style={{fontSize:48,color:'#EDF2FF',margin:'20px 0'}}>{count}</p>\n      <button onClick={() => setCount(c => c+1)} style={{margin:6,padding:'10px 24px',background:'#0EA5E9',color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontSize:16}}>+1</button>\n      <button onClick={() => setCount(c => c-1)} style={{margin:6,padding:'10px 24px',background:'#8B5CF6',color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontSize:16}}>-1</button>\n      <button onClick={() => setCount(0)} style={{margin:6,padding:'10px 24px',background:'#374151',color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontSize:16}}>Reset</button>\n    </div>\n  );\n}\nrender(<Counter />);\n",
  cpp:"#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    cout << \"Hello, EdHub! 💻\" << endl;\n    vector<int> nums = {1, 2, 3, 4, 5};\n    cout << \"Numbers: \";\n    for (int n : nums) cout << n << \" \";\n    cout << endl;\n    return 0;\n}\n",
  java:"import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, EdHub! ☕\");\n        List<Integer> nums = Arrays.asList(1, 2, 3, 4, 5);\n        System.out.println(\"Numbers: \" + nums);\n        int sum = nums.stream().mapToInt(Integer::intValue).sum();\n        System.out.println(\"Sum: \" + sum);\n    }\n}\n",
};

/* ── Syntax tokenizer ─────────────────────────────────────────────────────── */
const KW = {
  python:     ["False","None","True","and","as","assert","async","await","break","class","continue","def","del","elif","else","except","finally","for","from","global","if","import","in","is","lambda","nonlocal","not","or","pass","raise","return","try","while","with","yield","print","len","range","type","str","int","float","list","dict","tuple","set","bool","input","open","enumerate","zip","map","filter","sorted","reversed","sum","min","max","abs"],
  javascript: ["abstract","arguments","await","boolean","break","byte","case","catch","char","class","const","continue","debugger","default","delete","do","double","else","enum","eval","export","extends","false","final","finally","float","for","function","goto","if","implements","import","in","instanceof","int","interface","let","long","native","new","null","package","private","protected","public","return","short","static","super","switch","synchronized","this","throw","throws","transient","true","try","typeof","undefined","var","void","volatile","while","with","yield","async","of","from","console","document","window"],
  react:      ["const","let","var","function","return","if","else","for","while","class","extends","import","export","default","async","await","useState","useEffect","useRef","useMemo","useCallback","useContext","useReducer","null","true","false","undefined","new","this","typeof","React","ReactDOM","render"],
  cpp:        ["alignas","alignof","and","and_eq","asm","auto","bitand","bitor","bool","break","case","catch","char","char8_t","char16_t","char32_t","class","compl","concept","const","consteval","constexpr","constinit","const_cast","continue","co_await","co_return","co_yield","decltype","default","delete","do","double","dynamic_cast","else","enum","explicit","export","extern","false","float","for","friend","goto","if","inline","int","long","mutable","namespace","new","noexcept","not","not_eq","nullptr","operator","or","or_eq","private","protected","public","register","reinterpret_cast","requires","return","short","signed","sizeof","static","static_assert","static_cast","struct","switch","template","this","thread_local","throw","true","try","typedef","typeid","typename","union","unsigned","using","virtual","void","volatile","wchar_t","while","cout","cin","endl","string","vector","map","set","pair","include","iostream","string"],
  java:       ["abstract","assert","boolean","break","byte","case","catch","char","class","const","continue","default","do","double","else","enum","extends","final","finally","float","for","goto","if","implements","import","instanceof","int","interface","long","native","new","package","private","protected","public","return","short","static","strictfp","super","switch","synchronized","this","throw","throws","transient","try","var","void","volatile","while","null","true","false","String","System","out","println","print","Arrays","List","ArrayList","HashMap","Integer","Double","Math"],
};

const tokenize = (code, lang) => {
  const keywords = new Set(KW[lang] || KW.javascript);
  const result = [];
  let i = 0;
  while (i < code.length) {
    // Comment: // or #
    if ((code[i] === '/' && code[i+1] === '/') || (code[i] === '#' && lang === 'python')) {
      const end = code.indexOf('\n', i);
      const comment = end === -1 ? code.slice(i) : code.slice(i, end);
      result.push({ type: 'comment', value: comment });
      i += comment.length;
      continue;
    }
    // Block comment /* ... */
    if (code[i] === '/' && code[i+1] === '*') {
      const end = code.indexOf('*/', i+2);
      const comment = end === -1 ? code.slice(i) : code.slice(i, end+2);
      result.push({ type: 'comment', value: comment });
      i += comment.length;
      continue;
    }
    // String: " or ' or `
    if (code[i] === '"' || code[i] === "'" || code[i] === '`') {
      const q = code[i];
      let j = i+1;
      while (j < code.length) {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === q) { j++; break; }
        j++;
      }
      result.push({ type: 'string', value: code.slice(i, j) });
      i = j;
      continue;
    }
    // Number
    if (/[0-9]/.test(code[i]) && (i === 0 || !/[a-zA-Z_]/.test(code[i-1]))) {
      let j = i;
      while (j < code.length && /[0-9._x]/.test(code[j])) j++;
      result.push({ type: 'number', value: code.slice(i, j) });
      i = j;
      continue;
    }
    // Word (keyword or identifier)
    if (/[a-zA-Z_$]/.test(code[i])) {
      let j = i;
      while (j < code.length && /[a-zA-Z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      result.push({ type: keywords.has(word) ? 'keyword' : 'ident', value: word });
      i = j;
      continue;
    }
    // Operator / punctuation
    if (/[+\-*/%=<>!&|^~?:,;.()[\]{}@]/.test(code[i])) {
      result.push({ type: 'op', value: code[i] });
      i++;
      continue;
    }
    result.push({ type: 'plain', value: code[i] });
    i++;
  }
  return result;
};

const SYNTAX_COLORS = {
  dark:  { keyword: '#C084FC', string: '#86EFAC', number: '#FCD34D', comment: '#6B7280', ident: '#93C5FD', op: '#E2E8F0', plain: '#E2E8F0' },
  light: { keyword: '#7C3AED', string: '#16A34A', number: '#D97706', comment: '#9CA3AF', ident: '#1D4ED8', op: '#1E293B', plain: '#1E293B' },
};

function SyntaxHighlightedCode({ code, lang, dark }) {
  const tokens = tokenize(code, lang);
  const sc = SYNTAX_COLORS[dark ? 'dark' : 'light'];
  return (
    <code style={{ fontFamily: "'Courier New', Courier, monospace", fontSize: 13, lineHeight: 1.7 }}>
      {tokens.map((tok, i) => (
        <span key={i} style={{ color: sc[tok.type] }}>{tok.value}</span>
      ))}
    </code>
  );
}

function CodingLab({ t, user }) {
  const [mainTab,     setMainTab]     = useState("learn");
  const [lang,        setLang]        = useState("python");
  const [level,       setLevel]       = useState("beginner");
  const [topicIdx,    setTopicIdx]    = useState(0);
  const [step,        setStep]        = useState(0);
  const [lesson,      setLesson]      = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [code,        setCode]        = useState(DEFAULT_CODE.python);
  const [output,      setOutput]      = useState("");
  const [running,     setRunning]     = useState(false);
  const [aiOut,       setAiOut]       = useState("");
  const [aiLoading,   setAiLoading]   = useState(false);
  const [aiAction,    setAiAction]    = useState("");
  const [progress,    setProgress]    = useState({});
  const [xp,          setXp]          = useState(0);
  const [aimlLevel,   setAimlLevel]   = useState("beginner");
  const [aimlTopic,   setAimlTopic]   = useState(null);
  const [aimlContent, setAimlContent] = useState("");
  const [aimlLoading, setAimlLoading] = useState(false);
  const [showSol,     setShowSol]     = useState(false);
  const [attempted,   setAttempted]   = useState(false);
  const [outputTab,   setOutputTab]   = useState("output");
  const [highlight,   setHighlight]   = useState(true);
  const [copied,      setCopied]      = useState(false);
  const [snippets,    setSnippets]    = useState([]);
  const [showSnip,    setShowSnip]    = useState(false);
  // AI Tutor Chat
  const [chatOpen,    setChatOpen]    = useState(false);
  const [chat,        setChat]        = useState([{ role:"assistant", content:"👋 Hi! I'm your AI coding tutor. Ask me anything about programming, errors, or concepts!" }]);
  const [chatInput,   setChatInput]   = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef  = useRef(null);
  const iframeRef   = useRef(null);
  const editorRef   = useRef(null);
  const editorWrap  = useRef(null);

  const lc      = LANG_COLORS[lang] || t.B;
  const topics  = CODING_TOPICS[lang]?.[level] || [];
  const topic   = topics[topicIdx] || topics[0] || "";
  const progKey = k => `cl-${user?.id || "g"}-${k}`;
  const isDone  = (l, lv, ti, s) => !!progress[`${l}-${lv}-${ti}-${s}`];
  const topicXp = (l, lv, ti) => STEP_LABELS.reduce((acc, _, s) => acc + (isDone(l,lv,ti,s) ? (s===4?25:10) : 0), 0);

  useEffect(() => {
    sg(progKey("prog")).then(p => { if (p) setProgress(p); });
    sg(progKey("xp")).then(x  => { if (x) setXp(x); });
    sg(progKey("snip")).then(s => { if (s) setSnippets(s); });
  }, []);

  useEffect(() => {
    if (mainTab !== "learn") return;
    loadLesson();
  }, [lang, level, topicIdx, step, mainTab]);

  useEffect(() => {
    setCode(DEFAULT_CODE[lang] || "");
    setOutput(""); setAiOut("");
  }, [lang]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const markDone = async (l, lv, ti, s) => {
    const key = `${l}-${lv}-${ti}-${s}`;
    if (progress[key]) return;
    const np  = { ...progress, [key]: true };
    const pts = s === 4 ? 25 : 10;
    const nx  = xp + pts;
    setProgress(np); setXp(nx);
    await ss(progKey("prog"), np);
    await ss(progKey("xp"), nx);
  };

  const loadLesson = async () => {
    const cacheKey = progKey(`lesson-${lang}-${level}-${topicIdx}-${step}`);
    const cached   = await sg(cacheKey);
    if (cached) { setLesson(cached); return; }
    setLoading(true); setLesson(null);
    const instructions = [
      `Step 1 – Introduction: Explain "${topic}" in ${lang} clearly and conversationally for a ${level} student. 3-5 sentences, no code yet. Use a friendly mentor tone.`,
      `Step 2 – Example Code: Write a clean, well-commented ${lang} code example for "${topic}". Format in a code block. Add inline comments explaining key lines. Make it illustrative of the core concept.`,
      `Step 3 – Explain the Code: Take a typical code example for "${topic}" in ${lang} and explain it line-by-line. Number each explanation. Use beginner-friendly language.`,
      `Step 4 – Guided Practice: Give the student a small, achievable practice task for "${topic}" in ${lang}. Describe it clearly, provide 2 useful hints that guide thinking (not the answer), but do NOT give the solution.`,
      `Step 5 – Mini Challenge: Give one real-world mini challenge for "${topic}" in ${lang}. Show the problem statement, expected output example, and provide the complete solution clearly marked as "## Solution".`,
    ];
    const sys = `You are EdHub's expert ${lang} coding mentor. Teach like a friendly senior developer. Use markdown — ## for sections, \`\`\` for code blocks. Be encouraging, clear, and educational. Grade level: ${level}.`;
    const result = await ai(sys, [{ role:"user", content: instructions[step] }], 1200);
    setLesson(result);
    await ss(cacheKey, result);
    setLoading(false);
  };

  /* ── Code Runner ── */
  const runCode = () => {
    setRunning(true); setOutput(""); setAiOut(""); setOutputTab("output");
    try {
      if (lang === "javascript") {
        const logs = [];
        const fc = {
          log:   (...a) => logs.push(a.map(String).join(" ")),
          error: (...a) => logs.push("❌ " + a.join(" ")),
          warn:  (...a) => logs.push("⚠️ " + a.join(" ")),
          info:  (...a) => logs.push("ℹ️ " + a.join(" ")),
          table: (...a) => logs.push("[table] " + JSON.stringify(a[0], null, 2)),
        };
        try {
          // eslint-disable-next-line no-new-func
          new Function("console", code)(fc);
          setOutput(logs.join("\n") || "(No output — try adding console.log)");
        } catch (e) { setOutput("❌ RuntimeError: " + e.message); }
      } else if (lang === "react") {
        if (iframeRef.current) {
          const html = `<!DOCTYPE html><html><head>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.development.min.js"><\/script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.development.min.js"><\/script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.2/babel.min.js"><\/script>
            <style>*{box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;background:#070E25;color:#EDF2FF;padding:20px;margin:0}</style>
            </head><body><div id="root"></div>
            <script type="text/babel">
            const { useState, useEffect, useRef, useMemo, useCallback } = React;
            function render(el){ ReactDOM.createRoot(document.getElementById('root')).render(el); }
            try { ${code} } catch(e){ document.getElementById('root').innerHTML='<pre style="color:#F43F5E;font-family:monospace;padding:12px">❌ '+e.message+'</pre>'; }
            <\/script></body></html>`;
          iframeRef.current.srcdoc = html;
          setOutput("__REACT_PREVIEW__");
        }
      } else {
        const simulate = async () => {
          const result = await ai(
            `You are a ${lang} interpreter. Execute this code and return ONLY the console output as it would appear. Show errors in format "❌ Error: message". Do not add any explanation.`,
            [{ role:"user", content:"```\n" + code + "\n```" }],
            500
          );
          setOutput(result);
          setRunning(false);
        };
        simulate();
        return;
      }
    } catch(e) { setOutput("❌ " + e.message); }
    setRunning(false);
  };

  /* ── AI Assistant ── */
  const runAI = async (action) => {
    setAiAction(action); setAiLoading(true); setAiOut(""); setOutputTab("ai");
    const prompts = {
      explain: `Explain this ${lang} code in detail, line by line, as a senior developer teaching a ${level}-level student. Use numbered points for each section:\n\`\`\`\n${code}\n\`\`\``,
      improve: `Review this ${lang} code and suggest improvements. Show: 1) Issues found, 2) Why each is a problem, 3) The improved code:\n\`\`\`\n${code}\n\`\`\``,
      debug:   `Find ALL bugs, errors, and logic issues in this ${lang} code. For each: explain the problem, show the fix, explain why:\n\`\`\`\n${code}\n\`\`\``,
      hints:   `Give 3 progressive hints for improving or completing this ${lang} code. Start subtle, get more specific. Don't give the full solution:\n\`\`\`\n${code}\n\`\`\``,
    };
    const result = await ai(`You are EdHub's expert ${lang} code mentor. Be encouraging, educational, use markdown with code blocks. Level: ${level}.`, [{ role:"user", content: prompts[action] }], 1400);
    setAiOut(result); setAiLoading(false);
  };

  /* ── Tutor Chat ── */
  const sendChat = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;
    const newChat = [...chat, { role:"user", content: msg }];
    setChat(newChat); setChatInput(""); setChatLoading(true);
    const contextMsg = `Current language: ${lang} (${level}). Current topic: "${topic}". Current code:\n\`\`\`\n${code.slice(0, 600)}\n\`\`\`\nStudent question: ${msg}`;
    const result = await ai(
      `You are EdHub's personal coding tutor for a ${level}-level ${lang} student. Answer questions clearly, give code examples when helpful, be encouraging. Keep responses focused and under 300 words unless a code example is needed.`,
      [{ role:"user", content: contextMsg }], 800
    );
    setChat(c => [...c, { role:"assistant", content: result }]);
    setChatLoading(false);
  };

  /* ── Save snippet ── */
  const saveSnippet = async () => {
    const snip = { id: Date.now(), lang, title: `${LANG_LABELS[lang]} — ${topic || "Custom"}`, code, ts: new Date().toLocaleString() };
    const ns = [snip, ...snippets].slice(0, 20);
    setSnippets(ns);
    await ss(progKey("snip"), ns);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  /* ── Copy code ── */
  const copyCode = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  /* ── AI/ML ── */
  const loadAiml = async (tp) => {
    setAimlTopic(tp); setAimlContent(""); setAimlLoading(true);
    const prompt = `Teach "${tp.title}" for AI/Machine Learning (level: ${aimlLevel}).\n\nInclude:\n1. Clear conversational explanation (2-3 paragraphs)\n2. A practical Python code example with detailed comments\n3. Real-world application example\n4. 3 key takeaways as bullet points\n5. One common misconception to avoid\n\nBe inspiring and educational.`;
    const result = await ai("You are EdHub's world-class AI/ML mentor. Use markdown with code blocks in Python. Be conversational and inspiring.", [{ role:"user", content: prompt }], 1600);
    setAimlContent(result); setAimlLoading(false);
  };

  /* ── Progress stats ── */
  const completionPct = () => {
    let total = 0;
    Object.values(CODING_TOPICS).forEach(lvls => Object.values(lvls).forEach(tps => { total += tps.length * 5; }));
    return Math.min(100, Math.round((Object.keys(progress).length / total) * 100));
  };

  const langProgress = (l) => {
    let done = 0, total = 0;
    Object.entries(CODING_TOPICS[l] || {}).forEach(([lv, tps]) => {
      total += tps.length * 5;
      tps.forEach((_, ti) => {
        for (let s = 0; s < 5; s++) if (progress[`${l}-${lv}-${ti}-${s}`]) done++;
      });
    });
    return total ? Math.round((done / total) * 100) : 0;
  };

  const recommendations = () => {
    const recs = [];
    Object.entries(CODING_TOPICS).forEach(([l, lvls]) => {
      Object.entries(lvls).forEach(([lv, tps]) => {
        tps.forEach((tp, ti) => {
          const done = STEP_LABELS.filter((_, s) => isDone(l, lv, ti, s)).length;
          if (done > 0 && done < 5) recs.push({ l, lv, ti, tp, done, pct: Math.round((done/5)*100) });
        });
      });
    });
    return recs.sort((a, b) => b.pct - a.pct).slice(0, 5);
  };

  const xpLevel = xp < 100 ? "Novice" : xp < 300 ? "Learner" : xp < 600 ? "Coder" : xp < 1000 ? "Developer" : "Engineer";
  const xpColor = xp < 100 ? t.t2 : xp < 300 ? t.B : xp < 600 ? t.C : xp < 1000 ? t.A : t.D;
  const lineCount = (code.match(/\n/g) || []).length + 1;

  /* ── Markdown renderer ── */
  const renderMD = (text) => {
    if (!text) return null;
    const parts = text.split(/(```[\s\S]*?```)/g);
    return parts.map((p, i) => {
      if (p.startsWith("```")) {
        const langHint = (p.match(/^```(\w+)/) || [])[1] || lang;
        const lines = p.replace(/^```\w*\n?/, "").replace(/```$/, "");
        return (
          <div key={i} style={{ position:"relative", margin:"14px 0" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", background: t.dark ? "#050A1A" : "#1E293B", borderRadius:"10px 10px 0 0", padding:"6px 12px", borderBottom:"1px solid rgba(255,255,255,0.08)" }}>
              <span style={{ color:"#6B7280", fontSize:11, fontWeight:700, textTransform:"uppercase" }}>{langHint}</span>
              <button onClick={() => { navigator.clipboard?.writeText(lines); }} style={{ background:"transparent", border:"none", color:"#6B7280", cursor:"pointer", fontSize:11, fontFamily:"inherit", padding:"2px 6px" }}>copy</button>
            </div>
            <pre style={{ background: t.dark ? "#0A0F23" : "#1E293B", borderRadius:"0 0 10px 10px", padding:"14px 18px", overflowX:"auto", margin:0, border:`1px solid ${lc}33` }}>
              {highlight
                ? <SyntaxHighlightedCode code={lines} lang={langHint} dark={t.dark} />
                : <code style={{ color:"#E2E8F0", fontFamily:"'Courier New',monospace", fontSize:13, lineHeight:1.7 }}>{lines}</code>
              }
            </pre>
          </div>
        );
      }
      return (
        <div key={i} style={{ color:t.t1, fontSize:14, lineHeight:1.9, whiteSpace:"pre-wrap" }}>
          {p.split("\n").map((line, j) => {
            if (line.startsWith("## "))  return <h3 key={j} style={{ color:lc, fontWeight:800, fontSize:16, margin:"16px 0 6px" }}>{line.slice(3)}</h3>;
            if (line.startsWith("# "))   return <h2 key={j} style={{ color:t.t1, fontWeight:900, fontSize:20, margin:"18px 0 8px" }}>{line.slice(2)}</h2>;
            if (line.startsWith("### ")) return <h4 key={j} style={{ color:lc, fontWeight:700, fontSize:14, margin:"12px 0 4px" }}>{line.slice(4)}</h4>;
            if (/^\*\*(.+)\*\*$/.test(line)) return <strong key={j} style={{ color:lc, display:"block", marginBottom:4 }}>{line.slice(2,-2)}</strong>;
            if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* "))
              return <div key={j} style={{ display:"flex", gap:8, marginBottom:6 }}><span style={{ color:lc, flexShrink:0, marginTop:2 }}>▸</span><span>{line.replace(/^[-•*] /,"")}</span></div>;
            if (/^\d+\./.test(line))
              return <div key={j} style={{ display:"flex", gap:8, marginBottom:6 }}><span style={{ color:lc, fontWeight:700, flexShrink:0, minWidth:22 }}>{line.match(/^\d+/)[0]}.</span><span>{line.replace(/^\d+\.\s*/,"")}</span></div>;
            if (line.trim() === "") return <div key={j} style={{ height:6 }} />;
            // inline code `...`
            const parts2 = line.split(/(`[^`]+`)/g);
            return <div key={j}>{parts2.map((chunk, ci) =>
              chunk.startsWith("`") && chunk.endsWith("`")
                ? <code key={ci} style={{ background: t.dark?"#0D1526":"#E2E8F0", color: t.dark?"#93C5FD":"#1D4ED8", borderRadius:4, padding:"1px 5px", fontFamily:"monospace", fontSize:12 }}>{chunk.slice(1,-1)}</code>
                : <span key={ci}>{chunk}</span>
            )}</div>;
          })}
        </div>
      );
    });
  };

  const renderChatMsg = (msg, i) => {
    const isAI = msg.role === "assistant";
    return (
      <div key={i} style={{ display:"flex", gap:10, marginBottom:14, flexDirection: isAI?"row":"row-reverse" }}>
        <div style={{ width:28, height:28, borderRadius:"50%", background: isAI ? `linear-gradient(135deg,${t.B},${t.D})` : `linear-gradient(135deg,${t.A},${t.O})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, flexShrink:0 }}>
          {isAI ? "🤖" : "👤"}
        </div>
        <div style={{ maxWidth:"80%", background: isAI ? t.dark?"rgba(14,165,233,0.12)":"#EFF6FF" : t.dark?"rgba(245,158,11,0.12)":"#FFFBEB", border:`1px solid ${isAI?t.B:t.A}22`, borderRadius: isAI?"4px 14px 14px 14px":"14px 4px 14px 14px", padding:"10px 14px" }}>
          <div style={{ fontSize:13, color:t.t1, lineHeight:1.7, whiteSpace:"pre-wrap" }}>{msg.content}</div>
        </div>
      </div>
    );
  };

  /* ────────────────── RENDER ────────────────── */
  return (
    <div style={{ animation:"fadeUp 0.3s ease", position:"relative" }}>
      <PageTitle t={t} sub="AI-powered coding mentor — learn, practice, and master programming">
        💻 Coding Lab
      </PageTitle>

      {/* XP Progress Bar */}
      <div style={{ background: t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"14px 20px", marginBottom:18, boxShadow: t.shadow }}>
        <div style={{ display:"flex", alignItems:"center", gap:16, flexWrap:"wrap" }}>
          <div style={{ flex:1, minWidth:200 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ color:xpColor, fontWeight:800, fontSize:13 }}>⚡ {xp} XP — {xpLevel}</span>
              <span style={{ color:t.t2, fontSize:12 }}>{completionPct()}% Complete</span>
            </div>
            <div style={{ background:t.inp, borderRadius:99, height:7, overflow:"hidden" }}>
              <div style={{ width:Math.min(completionPct(),100)+"%", height:"100%", background:`linear-gradient(90deg,${lc},${t.D})`, borderRadius:99, transition:"width 0.5s" }} />
            </div>
          </div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
            {["learn","aiml","editor","progress"].map(tab => (
              <button key={tab} onClick={() => setMainTab(tab)} style={{ padding:"7px 16px", borderRadius:20, border:`1px solid ${mainTab===tab?lc:t.border}`, background: mainTab===tab?lc+"22":t.inp, color: mainTab===tab?lc:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit", transition:"all 0.15s" }}>
                {tab==="learn"?"📚 Learn":tab==="aiml"?"🤖 AI/ML":tab==="editor"?"⌨️ Editor":"📊 Progress"}
              </button>
            ))}
            {/* AI Tutor Chat Button */}
            <button onClick={() => setChatOpen(!chatOpen)} style={{ padding:"7px 16px", borderRadius:20, border:`1px solid ${chatOpen?t.C:t.border}`, background: chatOpen?t.C+"22":t.inp, color: chatOpen?t.C:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit", transition:"all 0.15s", display:"flex", alignItems:"center", gap:6 }}>
              💬 Tutor
              {chatLoading && <span style={{ width:7, height:7, borderRadius:"50%", background:t.C, animation:"dotPulse 0.6s alternate infinite" }} />}
            </button>
          </div>
        </div>
      </div>

      {/* ── LEARN TAB ── */}
      {mainTab === "learn" && (
        <div style={{ display:"grid", gridTemplateColumns:"minmax(220px,260px) 1fr", gap:16, alignItems:"start" }}>

          {/* Sidebar */}
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:16, boxShadow:t.shadow }}>
              <div style={{ marginBottom:14 }}>
                <label style={{ display:"block", color:t.t2, fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:0.8 }}>Language</label>
                <select value={lang} onChange={e => { setLang(e.target.value); setTopicIdx(0); setStep(0); setLesson(null); }} style={{ ...iS(t), fontSize:13 }}>
                  {Object.entries(LANG_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display:"block", color:t.t2, fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:0.8 }}>Level</label>
                <div style={{ display:"flex", gap:6 }}>
                  {["beginner","intermediate","advanced"].map(lv => (
                    <button key={lv} onClick={() => { setLevel(lv); setTopicIdx(0); setStep(0); setLesson(null); }} style={{ flex:1, padding:"6px 0", borderRadius:8, border:`1px solid ${level===lv?lc:t.border}`, background: level===lv?lc+"22":t.inp, color: level===lv?lc:t.t2, cursor:"pointer", fontSize:10, fontWeight:700, fontFamily:"inherit", textTransform:"capitalize", transition:"all 0.15s" }}>
                      {lv.slice(0,3).toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, overflow:"hidden", boxShadow:t.shadow }}>
              <div style={{ padding:"12px 16px", borderBottom:`1px solid ${t.border}`, color:lc, fontWeight:800, fontSize:12, textTransform:"uppercase", letterSpacing:0.8 }}>Topics</div>
              <div style={{ maxHeight:400, overflowY:"auto" }}>
                {topics.map((tp, i) => {
                  const tpXp  = topicXp(lang,level,i);
                  const tpDone = tpXp >= 55;
                  const tpPct = Math.round((STEP_LABELS.filter((_,s) => isDone(lang,level,i,s)).length / 5) * 100);
                  return (
                    <div key={i} onClick={() => { setTopicIdx(i); setStep(0); setLesson(null); setShowSol(false); setAttempted(false); }}
                      style={{ padding:"10px 16px", cursor:"pointer", background: topicIdx===i?lc+"18":"transparent", borderLeft:`3px solid ${topicIdx===i?lc:"transparent"}`, transition:"all 0.12s", borderBottom:`1px solid ${t.border}22` }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:6 }}>
                        <span style={{ fontSize:13, color: topicIdx===i?lc:t.t1, fontWeight: topicIdx===i?700:400, flex:1 }}>{tp}</span>
                        {tpDone ? <span style={{ color:t.C, fontSize:12 }}>✓</span> : tpPct>0 ? <span style={{ color:t.A, fontSize:10, fontWeight:700 }}>{tpPct}%</span> : null}
                      </div>
                      {tpPct > 0 && tpPct < 100 && (
                        <div style={{ marginTop:4, background:t.inp, borderRadius:99, height:3, overflow:"hidden" }}>
                          <div style={{ width:tpPct+"%", height:"100%", background:lc, borderRadius:99 }} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main lesson area */}
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {/* Step navigator */}
            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"14px 18px", boxShadow:t.shadow }}>
              <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:2 }}>
                {STEP_LABELS.map((sl, i) => {
                  const done = isDone(lang,level,topicIdx,i);
                  const active = step === i;
                  return (
                    <button key={i} onClick={() => { setStep(i); setLesson(null); setShowSol(false); setAttempted(false); }}
                      style={{ display:"flex", alignItems:"center", gap:6, padding:"8px 14px", borderRadius:20, border:`1px solid ${active?lc:done?t.C:t.border}`, background: active?lc+"22":done?t.C+"12":t.inp, color: active?lc:done?t.C:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, whiteSpace:"nowrap", fontFamily:"inherit", transition:"all 0.15s", flexShrink:0 }}>
                      {done
                        ? <span style={{ width:18, height:18, borderRadius:"50%", background:t.C+"33", display:"flex", alignItems:"center", justifyContent:"center", fontSize:10 }}>✓</span>
                        : <span style={{ background:lc+"44", color:lc, borderRadius:"50%", width:18, height:18, display:"flex", alignItems:"center", justifyContent:"center", fontSize:10 }}>{i+1}</span>
                      }
                      {sl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lesson content */}
            <div style={{ background:t.card, border:`1px solid ${lc}44`, borderRadius:14, padding:22, boxShadow:`0 0 40px ${lc}10`, minHeight:260 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16, gap:12, flexWrap:"wrap" }}>
                <div>
                  <div style={{ display:"flex", gap:8, marginBottom:6, flexWrap:"wrap" }}>
                    <span style={{ background:lc+"22", color:lc, border:`1px solid ${lc}44`, borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700 }}>{LANG_LABELS[lang]}</span>
                    <span style={{ background:t.t2+"22", color:t.t2, border:`1px solid ${t.t2}22`, borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700, textTransform:"capitalize" }}>{level}</span>
                    <span style={{ background:t.t2+"11", color:t.t2, border:`1px solid ${t.border}`, borderRadius:20, padding:"3px 10px", fontSize:11 }}>Step {step+1}/5</span>
                  </div>
                  <h3 style={{ color:t.t1, fontWeight:900, fontSize:20, margin:0 }}>{topic}</h3>
                  <p style={{ color:t.t2, fontSize:13, marginTop:4 }}>{STEP_LABELS[step]}</p>
                </div>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  {!isDone(lang,level,topicIdx,step) && lesson && (
                    <button onClick={() => markDone(lang,level,topicIdx,step)} style={{ padding:"7px 14px", borderRadius:20, border:`1px solid ${t.C}`, background:t.C+"22", color:t.C, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                      ✓ Done (+{step===4?25:10} XP)
                    </button>
                  )}
                  <button onClick={loadLesson} style={{ padding:"7px 14px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                    ↺ Regenerate
                  </button>
                </div>
              </div>

              {loading ? (
                <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:12, padding:"48px 20px" }}>
                  <div style={{ width:32, height:32, border:`3px solid ${lc}44`, borderTopColor:lc, borderRadius:"50%", animation:"spin 0.7s linear infinite" }} />
                  <span style={{ color:t.t2, fontSize:13 }}>AI mentor is preparing your lesson…</span>
                </div>
              ) : lesson ? (
                <div>{renderMD(lesson)}</div>
              ) : (
                <div style={{ color:t.t2, textAlign:"center", padding:"48px 0", fontSize:14 }}>Select a topic and step to begin.</div>
              )}

              {step === 4 && lesson && (
                <div style={{ marginTop:20, display:"flex", gap:10, flexWrap:"wrap" }}>
                  {!attempted && (
                    <button onClick={() => { setAttempted(true); setMainTab("editor"); }} style={{ padding:"9px 18px", borderRadius:20, border:`1px solid ${t.B}`, background:t.B+"22", color:t.B, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                      ⌨️ Try in Editor
                    </button>
                  )}
                  <button onClick={() => setShowSol(!showSol)} style={{ padding:"9px 18px", borderRadius:20, border:`1px solid ${showSol?t.border:t.O}`, background: showSol?t.inp:t.O+"22", color: showSol?t.t2:t.O, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                    {showSol ? "Hide Solution" : "💡 Reveal Solution"}
                  </button>
                </div>
              )}
            </div>

            {/* Prev/Next navigation */}
            <div style={{ display:"flex", justifyContent:"space-between", gap:10 }}>
              <button onClick={() => { if (topicIdx > 0) { setTopicIdx(t2 => t2-1); setStep(0); setLesson(null); }}} disabled={topicIdx===0} style={{ padding:"9px 18px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color: topicIdx===0?t.t3:t.t2, cursor: topicIdx===0?"not-allowed":"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                ← Previous Topic
              </button>
              <button onClick={() => setMainTab("editor")} style={{ padding:"9px 18px", borderRadius:20, border:`1px solid ${lc}`, background:lc+"15", color:lc, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                ⌨️ Open Editor
              </button>
              <button onClick={() => { if (topicIdx < topics.length-1) { setTopicIdx(t2 => t2+1); setStep(0); setLesson(null); }}} disabled={topicIdx===topics.length-1} style={{ padding:"9px 18px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color: topicIdx===topics.length-1?t.t3:t.t2, cursor: topicIdx===topics.length-1?"not-allowed":"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                Next Topic →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDITOR TAB ── */}
      {mainTab === "editor" && (
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Toolbar */}
          <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"12px 18px", boxShadow:t.shadow }}>
            <div style={{ display:"flex", gap:10, alignItems:"center", flexWrap:"wrap" }}>
              <select value={lang} onChange={e => setLang(e.target.value)} style={{ ...iS(t), width:"auto", fontSize:13, padding:"8px 12px" }}>
                {Object.entries(LANG_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button onClick={runCode} disabled={running} style={{ padding:"9px 20px", borderRadius:20, border:`1px solid ${t.C}`, background:t.C+"22", color:t.C, cursor: running?"not-allowed":"pointer", fontWeight:800, fontSize:13, fontFamily:"inherit", display:"flex", alignItems:"center", gap:8 }}>
                {running ? <span style={{ width:14, height:14, border:`2px solid ${t.C}44`, borderTopColor:t.C, borderRadius:"50%", animation:"spin 0.7s linear infinite", display:"inline-block" }} /> : "▶"} Run
              </button>
              <button onClick={() => { setCode(DEFAULT_CODE[lang] || ""); setOutput(""); setAiOut(""); }} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                ↺ Reset
              </button>
              <button onClick={copyCode} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color: copied?t.C:t.t2, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                {copied ? "✓ Copied" : "⎘ Copy"}
              </button>
              <button onClick={saveSnippet} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                💾 Save
              </button>
              {snippets.length > 0 && (
                <button onClick={() => setShowSnip(!showSnip)} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${showSnip?t.D:t.border}`, background: showSnip?t.D+"22":t.inp, color: showSnip?t.D:t.t2, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                  📂 Snippets ({snippets.length})
                </button>
              )}
              <div style={{ flex:1 }} />
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ color:t.t2, fontSize:12 }}>{lang==="react"||lang==="javascript"?"🟢 Live Preview":"🟡 AI Simulated"}</span>
                <button onClick={() => setHighlight(!highlight)} style={{ padding:"5px 10px", borderRadius:10, border:`1px solid ${t.border}`, background:t.inp, color: highlight?lc:t.t2, cursor:"pointer", fontSize:11, fontFamily:"inherit", fontWeight:700 }}>
                  {highlight?"✦ Highlight":"○ Plain"}
                </button>
              </div>
            </div>
          </div>

          {/* Snippets drawer */}
          {showSnip && snippets.length > 0 && (
            <div style={{ background:t.card, border:`1px solid ${t.D}44`, borderRadius:14, padding:16, boxShadow:t.shadow }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <span style={{ color:t.D, fontWeight:800, fontSize:13 }}>📂 Saved Snippets</span>
                <button onClick={() => { setSnippets([]); ss(progKey("snip"),[]); }} style={{ background:"transparent", border:"none", color:t.t2, cursor:"pointer", fontSize:12, fontFamily:"inherit" }}>Clear all</button>
              </div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                {snippets.map(s => (
                  <button key={s.id} onClick={() => { setLang(s.lang); setCode(s.code); setShowSnip(false); }} style={{ padding:"8px 14px", borderRadius:10, border:`1px solid ${t.border}`, background:t.inp, color:t.t1, cursor:"pointer", fontSize:12, fontFamily:"inherit", textAlign:"left" }}>
                    <div style={{ fontWeight:700 }}>{s.title}</div>
                    <div style={{ color:t.t2, fontSize:10, marginTop:2 }}>{s.ts}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Editor + Preview */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            {/* Code Editor */}
            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, overflow:"hidden", boxShadow:t.shadow }}>
              <div style={{ padding:"10px 16px", borderBottom:`1px solid ${t.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ color:lc, fontWeight:800, fontSize:12, textTransform:"uppercase" }}>{LANG_LABELS[lang]}</span>
                <span style={{ color:t.t2, fontSize:11 }}>{lineCount} {lineCount===1?"line":"lines"}</span>
              </div>
              <div style={{ position:"relative", display:"flex", overflow:"hidden" }} ref={editorWrap}>
                {/* Line numbers */}
                <div style={{ background: t.dark?"#050A1A":"#DDE4F0", padding:"14px 10px", textAlign:"right", userSelect:"none", minWidth:42, borderRight:`1px solid ${t.border}`, flexShrink:0 }}>
                  {Array.from({ length:lineCount }, (_,i) => (
                    <div key={i} style={{ color:t.t3, fontSize:12, lineHeight:"1.7", fontFamily:"'Courier New',monospace" }}>{i+1}</div>
                  ))}
                </div>
                {/* Textarea */}
                <textarea
                  ref={editorRef}
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Tab") {
                      e.preventDefault();
                      const s = e.target.selectionStart;
                      const end = e.target.selectionEnd;
                      setCode(c => c.substring(0,s) + "  " + c.substring(end));
                      setTimeout(() => { editorRef.current.selectionStart = editorRef.current.selectionEnd = s+2; }, 0);
                    }
                    if (e.key === "Enter") {
                      const s = e.target.selectionStart;
                      const lineStart = code.lastIndexOf("\n", s-1)+1;
                      const indent = code.slice(lineStart).match(/^(\s*)/)[1];
                      const lastChar = code.slice(0, s).trimEnd().slice(-1);
                      const extra = (lastChar === ":" || lastChar === "{") ? "  " : "";
                      e.preventDefault();
                      setCode(c => c.substring(0,s) + "\n" + indent + extra + c.substring(s));
                      setTimeout(() => { editorRef.current.selectionStart = editorRef.current.selectionEnd = s+1+indent.length+extra.length; }, 0);
                    }
                  }}
                  spellCheck={false}
                  style={{ flex:1, background: t.dark?"#070E25":"#F8FAFF", color: t.dark?"#E2E8F0":"#1E293B", border:"none", outline:"none", padding:"14px 16px", fontFamily:"'Courier New',Courier,monospace", fontSize:13, lineHeight:"1.7", resize:"none", minHeight:400, tabSize:2 }}
                />
              </div>
            </div>

            {/* Output / Preview */}
            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, overflow:"hidden", boxShadow:t.shadow, display:"flex", flexDirection:"column" }}>
              {/* Tab bar */}
              <div style={{ padding:"0 16px", borderBottom:`1px solid ${t.border}`, display:"flex", gap:0, alignItems:"stretch" }}>
                {[["output", lang==="react"?"⚛️ React Preview":"📟 Output"], ["ai","🤖 AI Analysis"]].map(([id,label]) => (
                  <button key={id} onClick={() => setOutputTab(id)} style={{ padding:"11px 14px", border:"none", borderBottom:`2px solid ${outputTab===id?lc:"transparent"}`, background:"transparent", color: outputTab===id?lc:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit", whiteSpace:"nowrap" }}>
                    {label}
                  </button>
                ))}
              </div>

              {outputTab === "output" && (
                lang === "react" ? (
                  <iframe ref={iframeRef} sandbox="allow-scripts" style={{ flex:1, width:"100%", minHeight:400, border:"none", background:"#070E25" }} title="React Preview" />
                ) : (
                  <pre style={{ flex:1, padding:"16px 18px", color: output.startsWith("❌")?"#F43F5E":t.C, background: t.dark?"#050A1A":"#EFF2FF", fontFamily:"'Courier New',monospace", fontSize:13, lineHeight:1.7, minHeight:400, margin:0, overflowY:"auto", whiteSpace:"pre-wrap", wordBreak:"break-word" }}>
                    {running ? "⏳ Running…" : output || "Click ▶ Run to see output"}
                  </pre>
                )
              )}

              {outputTab === "ai" && (
                <div style={{ flex:1, overflowY:"auto", padding:16 }}>
                  {aiLoading ? (
                    <div style={{ display:"flex", gap:10, alignItems:"center", color:t.t2, fontSize:13, padding:"24px 0" }}>
                      <div style={{ width:20, height:20, border:`2px solid ${lc}44`, borderTopColor:lc, borderRadius:"50%", animation:"spin 0.7s linear infinite" }} />
                      <span>AI is analysing your code…</span>
                    </div>
                  ) : aiOut ? (
                    <div>{renderMD(aiOut)}</div>
                  ) : (
                    <div style={{ color:t.t2, fontSize:13, padding:"24px 0", textAlign:"center" }}>
                      <div style={{ fontSize:32, marginBottom:8 }}>🤖</div>
                      Use the buttons below to get AI feedback on your code.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* AI Assistant Buttons */}
          <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:18, boxShadow:t.shadow }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:10 }}>
              <span style={{ color:t.t1, fontWeight:800, fontSize:15 }}>🤖 AI Code Assistant</span>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {[
                  ["explain","💬 Explain My Code","blue"],
                  ["improve","✨ Improve It","green"],
                  ["debug","🐛 Debug / Fix","danger"],
                  ["hints","💡 Give Hints","orange"],
                ].map(([a,label,v]) => (
                  <button key={a} disabled={aiLoading} onClick={() => runAI(a)} style={{
                    padding:"9px 16px", borderRadius:20, cursor: aiLoading?"not-allowed":"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit", transition:"all 0.15s",
                    border:`1px solid ${v==="blue"?t.B:v==="green"?t.C:v==="danger"?t.E:t.O}`,
                    background:`${v==="blue"?t.B:v==="green"?t.C:v==="danger"?t.E:t.O}22`,
                    color:v==="blue"?t.B:v==="green"?t.C:v==="danger"?t.E:t.O,
                    opacity: aiLoading&&aiAction!==a?0.5:1,
                    display:"flex", alignItems:"center", gap:6,
                  }}>
                    {aiLoading && aiAction===a ? <span style={{ width:12, height:12, border:"2px solid currentColor", borderTopColor:"transparent", borderRadius:"50%", animation:"spin 0.7s linear infinite", display:"inline-block" }} /> : null}
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── AI/ML TAB ── */}
      {mainTab === "aiml" && (
        <div style={{ display:"grid", gridTemplateColumns: aimlTopic?"1fr":"240px 1fr", gap:18, alignItems:"start" }}>
          {!aimlTopic && (
            <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, overflow:"hidden", boxShadow:t.shadow }}>
              <div style={{ padding:"12px 16px", borderBottom:`1px solid ${t.border}`, color:t.D, fontWeight:800, fontSize:12, textTransform:"uppercase" }}>Curriculum</div>
              {["beginner","intermediate","advanced"].map(lv => (
                <div key={lv}>
                  <div onClick={() => setAimlLevel(lv)} style={{ padding:"10px 16px", cursor:"pointer", background: aimlLevel===lv?t.D+"18":"transparent", color: aimlLevel===lv?t.D:t.t2, fontWeight:700, fontSize:12, textTransform:"uppercase", borderLeft:`3px solid ${aimlLevel===lv?t.D:"transparent"}` }}>
                    {lv}
                  </div>
                  {aimlLevel === lv && AIML_TOPICS[lv].map(tp => (
                    <div key={tp.id} onClick={() => loadAiml(tp)} style={{ padding:"9px 16px 9px 28px", cursor:"pointer", borderBottom:`1px solid ${t.border}22` }}>
                      <div style={{ color:t.t1, fontSize:13, fontWeight:600 }}>{tp.title}</div>
                      <div style={{ color:t.t2, fontSize:11, marginTop:2 }}>{tp.desc}</div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div>
            {!aimlTopic ? (
              <div style={{ background:t.card, border:`1px solid ${t.D}44`, borderRadius:14, padding:"48px 32px", textAlign:"center", boxShadow:`0 0 40px ${t.D}10` }}>
                <div style={{ fontSize:52, marginBottom:16 }}>🤖</div>
                <h3 style={{ color:t.t1, fontWeight:900, fontSize:24, marginBottom:8 }}>Learn AI & Machine Learning</h3>
                <p style={{ color:t.t2, fontSize:14, maxWidth:420, margin:"0 auto 24px" }}>From "What is AI?" to neural networks — taught by your personal AI mentor with Python code examples and real-world demos.</p>
                <div style={{ display:"flex", gap:10, justifyContent:"center", flexWrap:"wrap" }}>
                  {["beginner","intermediate","advanced"].map(lv => (
                    <button key={lv} onClick={() => { setAimlLevel(lv); loadAiml(AIML_TOPICS[lv][0]); }} style={{ padding:"12px 24px", borderRadius:20, border:`1px solid ${t.D}`, background:t.D+"18", color:t.D, cursor:"pointer", fontWeight:700, fontSize:13, fontFamily:"inherit" }}>
                      Start {lv.charAt(0).toUpperCase()+lv.slice(1)} →
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"14px 18px", boxShadow:t.shadow }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12 }}>
                    <div>
                      <span style={{ background:t.D+"22", color:t.D, border:`1px solid ${t.D}44`, borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700, textTransform:"capitalize" }}>{aimlLevel}</span>
                      <h3 style={{ color:t.t1, fontWeight:900, fontSize:20, margin:"8px 0 0" }}>{aimlTopic.title}</h3>
                    </div>
                    <button onClick={() => { setAimlTopic(null); setAimlContent(""); }} style={{ padding:"8px 16px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>← Back</button>
                  </div>
                </div>
                <div style={{ background:t.card, border:`1px solid ${t.D}44`, borderRadius:14, padding:22, boxShadow:`0 0 40px ${t.D}10`, minHeight:260 }}>
                  {aimlLoading ? (
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:12, padding:"48px 20px" }}>
                      <div style={{ width:32, height:32, border:`3px solid ${t.D}44`, borderTopColor:t.D, borderRadius:"50%", animation:"spin 0.7s linear infinite" }} />
                      <span style={{ color:t.t2, fontSize:13 }}>AI mentor is preparing your lesson…</span>
                    </div>
                  ) : aimlContent ? (
                    <div>{renderMD(aimlContent)}</div>
                  ) : null}
                </div>
                {aimlContent && (
                  <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                    {AIML_TOPICS[aimlLevel].filter(tp => tp.id !== aimlTopic.id).map(tp => (
                      <button key={tp.id} onClick={() => loadAiml(tp)} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontWeight:700, fontSize:12, fontFamily:"inherit" }}>
                        {tp.title} →
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── PROGRESS TAB ── */}
      {mainTab === "progress" && (
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          {/* Stats row */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:12 }}>
            {[
              { label:"Total XP", value:xp+"", icon:"⚡", color:xpColor },
              { label:"Level", value:xpLevel, icon:"🏆", color:t.A },
              { label:"Overall Progress", value:completionPct()+"%", icon:"📊", color:t.B },
              { label:"Topics Started", value: Object.keys(progress).length+"", icon:"📚", color:t.C },
            ].map(s => (
              <div key={s.label} style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:"18px 20px", boxShadow:t.shadow }}>
                <div style={{ fontSize:24, marginBottom:6 }}>{s.icon}</div>
                <div style={{ color:s.color, fontWeight:900, fontSize:22 }}>{s.value}</div>
                <div style={{ color:t.t2, fontSize:12, marginTop:4 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Per-language progress */}
          <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:20, boxShadow:t.shadow }}>
            <h3 style={{ color:t.t1, fontWeight:800, fontSize:16, marginBottom:18 }}>Progress by Language</h3>
            {Object.entries(LANG_LABELS).map(([l, label]) => {
              const pct = langProgress(l);
              const lcolor = LANG_COLORS[l];
              return (
                <div key={l} style={{ marginBottom:16 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                    <span style={{ color:t.t1, fontWeight:700, fontSize:14 }}>{label}</span>
                    <span style={{ color:lcolor, fontWeight:700, fontSize:13 }}>{pct}%</span>
                  </div>
                  <div style={{ background:t.inp, borderRadius:99, height:10, overflow:"hidden" }}>
                    <div style={{ width:pct+"%", height:"100%", background:`linear-gradient(90deg,${lcolor},${lcolor}99)`, borderRadius:99, transition:"width 0.6s" }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recommendations */}
          <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:20, boxShadow:t.shadow }}>
            <h3 style={{ color:t.t1, fontWeight:800, fontSize:16, marginBottom:4 }}>🎯 Resume Where You Left Off</h3>
            <p style={{ color:t.t2, fontSize:13, marginBottom:16 }}>Topics you've started but haven't finished yet.</p>
            {recommendations().length === 0 ? (
              <div style={{ color:t.t2, fontSize:13, textAlign:"center", padding:"20px 0" }}>
                {Object.keys(progress).length === 0
                  ? "You haven't started any topics yet. Head to the Learn tab to begin!"
                  : "🎉 All started topics are complete! Begin a new topic to see recommendations here."}
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {recommendations().map(r => {
                  const rcolor = LANG_COLORS[r.l];
                  return (
                    <div key={`${r.l}-${r.lv}-${r.ti}`} onClick={() => { setLang(r.l); setLevel(r.lv); setTopicIdx(r.ti); setStep(STEP_LABELS.findIndex((_,s) => !isDone(r.l,r.lv,r.ti,s))); setLesson(null); setMainTab("learn"); }}
                      style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 16px", borderRadius:12, border:`1px solid ${rcolor}33`, background:rcolor+"08", cursor:"pointer", transition:"all 0.15s" }}>
                      <div style={{ width:40, height:40, borderRadius:10, background:rcolor+"22", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>
                        {LANG_LABELS[r.l].split(" ")[1]}
                      </div>
                      <div style={{ flex:1 }}>
                        <div style={{ color:t.t1, fontWeight:700, fontSize:14 }}>{r.tp}</div>
                        <div style={{ color:t.t2, fontSize:12, marginTop:2 }}>
                          {LANG_LABELS[r.l].split(" ")[0]} · {r.lv} · {r.done}/5 steps done
                        </div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ color:rcolor, fontWeight:800, fontSize:14 }}>{r.pct}%</div>
                        <div style={{ background:t.inp, borderRadius:99, height:5, width:60, marginTop:4, overflow:"hidden" }}>
                          <div style={{ width:r.pct+"%", height:"100%", background:rcolor, borderRadius:99 }} />
                        </div>
                      </div>
                      <span style={{ color:rcolor, fontSize:16 }}>→</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* XP breakdown */}
          <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:14, padding:20, boxShadow:t.shadow }}>
            <h3 style={{ color:t.t1, fontWeight:800, fontSize:16, marginBottom:16 }}>⚡ XP Milestones</h3>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {[["Novice","0","gray"],["Learner","100",t.B],["Coder","300",t.C],["Developer","600",t.A],["Engineer","1000",t.D]].map(([lvl,minXp,col]) => {
                const reached = xp >= parseInt(minXp);
                return (
                  <div key={lvl} style={{ display:"flex", alignItems:"center", gap:12, opacity: reached?1:0.45 }}>
                    <div style={{ width:10, height:10, borderRadius:"50%", background: reached?col:t.t3, flexShrink:0 }} />
                    <span style={{ color: reached?col:t.t3, fontWeight:700, fontSize:13, minWidth:80 }}>{lvl}</span>
                    <span style={{ color:t.t2, fontSize:12 }}>{minXp} XP</span>
                    {reached && <span style={{ color:t.C, fontSize:11, fontWeight:700 }}>✓ Reached</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── AI TUTOR CHAT PANEL ── */}
      {chatOpen && (
        <div style={{ position:"fixed", bottom:80, right:20, width:340, maxHeight:520, background:t.card, border:`1px solid ${t.C}44`, borderRadius:18, boxShadow:`0 8px 48px rgba(0,0,0,0.4)`, zIndex:100, display:"flex", flexDirection:"column", overflow:"hidden" }}>
          <div style={{ padding:"14px 18px", borderBottom:`1px solid ${t.border}`, display:"flex", justifyContent:"space-between", alignItems:"center", background: t.dark?"rgba(16,185,129,0.08)":"#F0FDF4" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${t.C},${t.B})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>🤖</div>
              <div>
                <div style={{ color:t.t1, fontWeight:800, fontSize:14 }}>AI Coding Tutor</div>
                <div style={{ color:t.C, fontSize:11 }}>● Online · {lang}</div>
              </div>
            </div>
            <button onClick={() => setChatOpen(false)} style={{ background:"transparent", border:"none", color:t.t2, cursor:"pointer", fontSize:18, lineHeight:1, padding:4 }}>×</button>
          </div>
          <div style={{ flex:1, overflowY:"auto", padding:16, display:"flex", flexDirection:"column", gap:0 }}>
            {chat.map((msg, i) => renderChatMsg(msg, i))}
            {chatLoading && (
              <div style={{ display:"flex", gap:10, marginBottom:14 }}>
                <div style={{ width:28, height:28, borderRadius:"50%", background:`linear-gradient(135deg,${t.B},${t.D})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13 }}>🤖</div>
                <div style={{ background: t.dark?"rgba(14,165,233,0.12)":"#EFF6FF", border:`1px solid ${t.B}22`, borderRadius:"4px 14px 14px 14px", padding:"10px 14px", display:"flex", gap:6, alignItems:"center" }}>
                  {[0,1,2].map(d => <span key={d} style={{ width:7, height:7, borderRadius:"50%", background:t.B, display:"inline-block", animation:`dotPulse 0.6s ${d*0.2}s alternate infinite` }} />)}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div style={{ padding:"12px 14px", borderTop:`1px solid ${t.border}`, display:"flex", gap:8 }}>
            <input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendChat()}
              placeholder={`Ask about ${LANG_LABELS[lang].split(" ")[0]}…`}
              style={{ ...iS(t), fontSize:13, padding:"9px 14px", flex:1 }}
            />
            <button onClick={sendChat} disabled={chatLoading||!chatInput.trim()} style={{ padding:"9px 16px", borderRadius:20, border:`1px solid ${t.C}`, background:t.C+"22", color:t.C, cursor: chatLoading||!chatInput.trim()?"not-allowed":"pointer", fontWeight:800, fontSize:13, fontFamily:"inherit" }}>
              ↑
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


/* ── Nav icons map (emoji) ─────────────────────────────────────────────────── */
/* Outline SVG nav icons for bottom bar */
const NI = ({ children }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

/* ══════════════════════════════════════════════════════════════════════════════
   🏆  COMPETITIVE EXAM PREPARATION & PERFORMANCE INTELLIGENCE MODULE
   ══════════════════════════════════════════════════════════════════════════════ */

/* ── Exam Data Engine ─────────────────────────────────────────────────────── */
const EXAMS = {
  jee_main: {
    name:"JEE Main", short:"JEE M", color:"#0EA5E9", icon:"⚛️",
    desc:"B.Tech/B.Arch admission to NITs, IIITs and GFTIs",
    totalMarks:300, duration:180, negative:-1, perQ:4,
    subjects:{
      Physics:{
        chapters:[
          {name:"Mechanics",weight:22,priority:"🔴 High"},
          {name:"Thermodynamics",weight:10,priority:"🟡 Medium"},
          {name:"Waves & Sound",weight:8,priority:"🟡 Medium"},
          {name:"Electrostatics",weight:15,priority:"🔴 High"},
          {name:"Current Electricity",weight:10,priority:"🔴 High"},
          {name:"Magnetism",weight:10,priority:"🟡 Medium"},
          {name:"Optics",weight:10,priority:"🟡 Medium"},
          {name:"Modern Physics",weight:15,priority:"🔴 High"},
        ]
      },
      Chemistry:{
        chapters:[
          {name:"Atomic Structure",weight:10,priority:"🟡 Medium"},
          {name:"Chemical Bonding",weight:8,priority:"🟡 Medium"},
          {name:"Thermodynamics",weight:8,priority:"🟡 Medium"},
          {name:"Equilibrium",weight:8,priority:"🔴 High"},
          {name:"Organic Chemistry",weight:30,priority:"🔴 High"},
          {name:"Inorganic Chemistry",weight:24,priority:"🔴 High"},
          {name:"Electrochemistry",weight:12,priority:"🟡 Medium"},
        ]
      },
      Mathematics:{
        chapters:[
          {name:"Algebra (Sets/Complex/Quadratic)",weight:15,priority:"🔴 High"},
          {name:"Calculus (Diff + Integral)",weight:25,priority:"🔴 High"},
          {name:"Coordinate Geometry",weight:20,priority:"🔴 High"},
          {name:"Trigonometry",weight:10,priority:"🟡 Medium"},
          {name:"Vectors & 3D",weight:15,priority:"🔴 High"},
          {name:"Probability & Statistics",weight:10,priority:"🟡 Medium"},
          {name:"Matrices & Determinants",weight:5,priority:"🟢 Low"},
        ]
      }
    }
  },
  jee_adv: {
    name:"JEE Advanced", short:"JEE A", color:"#8B5CF6", icon:"🎯",
    desc:"IIT admission — India's toughest engineering entrance",
    totalMarks:360, duration:360, negative:-2, perQ:4,
    subjects:{
      Physics:{
        chapters:[
          {name:"Mechanics (Advanced)",weight:25,priority:"🔴 High"},
          {name:"Fluid Mechanics",weight:8,priority:"🔴 High"},
          {name:"Electromagnetism",weight:20,priority:"🔴 High"},
          {name:"Thermodynamics",weight:12,priority:"🟡 Medium"},
          {name:"Optics (Wave + Ray)",weight:15,priority:"🔴 High"},
          {name:"Modern Physics",weight:12,priority:"🔴 High"},
          {name:"Waves",weight:8,priority:"🟡 Medium"},
        ]
      },
      Chemistry:{
        chapters:[
          {name:"Physical Chemistry",weight:35,priority:"🔴 High"},
          {name:"Organic Chemistry",weight:35,priority:"🔴 High"},
          {name:"Inorganic Chemistry",weight:30,priority:"🔴 High"},
        ]
      },
      Mathematics:{
        chapters:[
          {name:"Calculus",weight:25,priority:"🔴 High"},
          {name:"Algebra",weight:20,priority:"🔴 High"},
          {name:"Coordinate Geometry",weight:15,priority:"🔴 High"},
          {name:"Probability",weight:10,priority:"🔴 High"},
          {name:"Vectors & 3D",weight:15,priority:"🔴 High"},
          {name:"Complex Numbers",weight:10,priority:"🟡 Medium"},
          {name:"Trigonometry",weight:5,priority:"🟢 Low"},
        ]
      }
    }
  },
  neet: {
    name:"NEET", short:"NEET", color:"#10B981", icon:"🧬",
    desc:"MBBS/BDS admission to medical colleges across India",
    totalMarks:720, duration:200, negative:-1, perQ:4,
    subjects:{
      Physics:{
        chapters:[
          {name:"Mechanics",weight:22,priority:"🔴 High"},
          {name:"Thermodynamics",weight:9,priority:"🟡 Medium"},
          {name:"Electrostatics & Current",weight:20,priority:"🔴 High"},
          {name:"Magnetism",weight:10,priority:"🟡 Medium"},
          {name:"Optics",weight:10,priority:"🔴 High"},
          {name:"Modern Physics",weight:12,priority:"🔴 High"},
          {name:"Waves",weight:8,priority:"🟡 Medium"},
          {name:"Semiconductors",weight:9,priority:"🟡 Medium"},
        ]
      },
      Chemistry:{
        chapters:[
          {name:"Physical Chemistry",weight:30,priority:"🔴 High"},
          {name:"Organic Chemistry",weight:40,priority:"🔴 High"},
          {name:"Inorganic Chemistry",weight:30,priority:"🔴 High"},
        ]
      },
      Biology:{
        chapters:[
          {name:"Cell Biology",weight:10,priority:"🔴 High"},
          {name:"Genetics & Evolution",weight:18,priority:"🔴 High"},
          {name:"Human Physiology",weight:20,priority:"🔴 High"},
          {name:"Plant Physiology",weight:10,priority:"🟡 Medium"},
          {name:"Reproduction",weight:10,priority:"🔴 High"},
          {name:"Ecology",weight:10,priority:"🟡 Medium"},
          {name:"Biotechnology",weight:10,priority:"🔴 High"},
          {name:"Structural Organisation",weight:7,priority:"🟢 Low"},
          {name:"Diversity in Living World",weight:5,priority:"🟢 Low"},
        ]
      }
    }
  },
  upsc: {
    name:"UPSC CSE", short:"UPSC", color:"#F59E0B", icon:"🏛️",
    desc:"Indian Administrative, Police & Foreign Service recruitment",
    totalMarks:2025, duration:0, negative:-0.66, perQ:2,
    subjects:{
      "GS Paper I":{
        chapters:[
          {name:"Indian History & Culture",weight:20,priority:"🔴 High"},
          {name:"World History",weight:8,priority:"🟡 Medium"},
          {name:"Indian Society",weight:12,priority:"🔴 High"},
          {name:"Physical Geography",weight:12,priority:"🔴 High"},
          {name:"Indian Geography",weight:12,priority:"🔴 High"},
          {name:"World Geography",weight:8,priority:"🟡 Medium"},
        ]
      },
      "GS Paper II":{
        chapters:[
          {name:"Indian Constitution & Polity",weight:30,priority:"🔴 High"},
          {name:"Governance & Public Policy",weight:15,priority:"🔴 High"},
          {name:"International Relations",weight:15,priority:"🔴 High"},
          {name:"Social Justice",weight:15,priority:"🟡 Medium"},
          {name:"India & Neighbours",weight:10,priority:"🔴 High"},
          {name:"Bilateral/Global Groupings",weight:10,priority:"🟡 Medium"},
        ]
      },
      "GS Paper III":{
        chapters:[
          {name:"Indian Economy",weight:25,priority:"🔴 High"},
          {name:"Agriculture",weight:10,priority:"🟡 Medium"},
          {name:"Science & Technology",weight:15,priority:"🔴 High"},
          {name:"Environment & Ecology",weight:15,priority:"🔴 High"},
          {name:"Internal Security",weight:10,priority:"🟡 Medium"},
          {name:"Disaster Management",weight:10,priority:"🟢 Low"},
          {name:"Infrastructure",weight:10,priority:"🟡 Medium"},
          {name:"Growth & Development",weight:5,priority:"🟡 Medium"},
        ]
      },
      "Current Affairs":{
        chapters:[
          {name:"National Events",weight:30,priority:"🔴 High"},
          {name:"International Events",weight:20,priority:"🔴 High"},
          {name:"Economy & Finance",weight:20,priority:"🔴 High"},
          {name:"Science & Tech News",weight:15,priority:"🟡 Medium"},
          {name:"Environment News",weight:15,priority:"🟡 Medium"},
        ]
      }
    }
  },
  cat: {
    name:"CAT", short:"CAT", color:"#F43F5E", icon:"📊",
    desc:"IIM MBA admission — India's top management entrance",
    totalMarks:198, duration:120, negative:-1, perQ:3,
    subjects:{
      "VARC":{
        chapters:[
          {name:"Reading Comprehension",weight:50,priority:"🔴 High"},
          {name:"Parajumbles",weight:15,priority:"🔴 High"},
          {name:"Para Summary",weight:10,priority:"🟡 Medium"},
          {name:"Odd Sentence Out",weight:10,priority:"🟡 Medium"},
          {name:"Verbal Ability",weight:15,priority:"🟡 Medium"},
        ]
      },
      "DILR":{
        chapters:[
          {name:"Data Interpretation (Tables/Charts)",weight:40,priority:"🔴 High"},
          {name:"Logical Reasoning (Arrangements)",weight:30,priority:"🔴 High"},
          {name:"Venn Diagrams & Sets",weight:15,priority:"🟡 Medium"},
          {name:"Games & Tournaments",weight:15,priority:"🟡 Medium"},
        ]
      },
      "QA":{
        chapters:[
          {name:"Arithmetic",weight:30,priority:"🔴 High"},
          {name:"Algebra",weight:20,priority:"🔴 High"},
          {name:"Geometry & Mensuration",weight:20,priority:"🔴 High"},
          {name:"Number Systems",weight:15,priority:"🟡 Medium"},
          {name:"Modern Maths",weight:10,priority:"🟡 Medium"},
          {name:"Permutation & Combination",weight:5,priority:"🟢 Low"},
        ]
      }
    }
  },

  /* ── GATE ── */
  gate_cs: {
    name:"GATE CS/IT", short:"GATE CS", color:"#06B6D4", icon:"💻",
    desc:"Graduate Aptitude Test — CS/IT for M.Tech & PSU jobs",
    totalMarks:100, duration:180, negative:-0.33, perQ:1,
    subjects:{
      "Core CS":{
        chapters:[
          {name:"Data Structures & Algorithms",weight:15,priority:"🔴 High"},
          {name:"Operating Systems",weight:12,priority:"🔴 High"},
          {name:"Database Management (DBMS)",weight:10,priority:"🔴 High"},
          {name:"Computer Networks",weight:10,priority:"🔴 High"},
          {name:"Theory of Computation",weight:8,priority:"🔴 High"},
          {name:"Compiler Design",weight:7,priority:"🟡 Medium"},
          {name:"Computer Organisation & Architecture",weight:8,priority:"🔴 High"},
        ]
      },
      "Mathematics":{
        chapters:[
          {name:"Discrete Mathematics",weight:15,priority:"🔴 High"},
          {name:"Linear Algebra",weight:6,priority:"🟡 Medium"},
          {name:"Calculus",weight:5,priority:"🟡 Medium"},
          {name:"Probability & Statistics",weight:5,priority:"🟡 Medium"},
        ]
      },
      "General Aptitude":{
        chapters:[
          {name:"Verbal Ability",weight:5,priority:"🟡 Medium"},
          {name:"Quantitative Aptitude",weight:5,priority:"🟡 Medium"},
          {name:"Analytical Reasoning",weight:5,priority:"🟡 Medium"},
        ]
      }
    }
  },
  gate_ee: {
    name:"GATE EE", short:"GATE EE", color:"#F59E0B", icon:"⚡",
    desc:"GATE Electrical Engineering for M.Tech & PSU recruitment",
    totalMarks:100, duration:180, negative:-0.33, perQ:1,
    subjects:{
      "Core EE":{
        chapters:[
          {name:"Electric Circuits",weight:14,priority:"🔴 High"},
          {name:"Electromagnetic Fields",weight:8,priority:"🔴 High"},
          {name:"Signals & Systems",weight:10,priority:"🔴 High"},
          {name:"Electrical Machines",weight:12,priority:"🔴 High"},
          {name:"Power Systems",weight:12,priority:"🔴 High"},
          {name:"Control Systems",weight:10,priority:"🔴 High"},
          {name:"Power Electronics",weight:8,priority:"🟡 Medium"},
          {name:"Analog & Digital Electronics",weight:8,priority:"🟡 Medium"},
        ]
      },
      "Mathematics":{
        chapters:[
          {name:"Engineering Mathematics",weight:13,priority:"🔴 High"},
          {name:"Probability & Statistics",weight:5,priority:"🟡 Medium"},
        ]
      },
      "General Aptitude":{
        chapters:[
          {name:"Verbal Ability",weight:5,priority:"🟡 Medium"},
          {name:"Quantitative Aptitude",weight:5,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── CUET ── */
  cuet: {
    name:"CUET UG", short:"CUET", color:"#10B981", icon:"🎓",
    desc:"Central University Entrance Test for UG admissions across India",
    totalMarks:800, duration:195, negative:-1, perQ:5,
    subjects:{
      "Language":{
        chapters:[
          {name:"Reading Comprehension",weight:30,priority:"🔴 High"},
          {name:"Verbal Ability & Vocabulary",weight:25,priority:"🔴 High"},
          {name:"Grammar & Usage",weight:20,priority:"🟡 Medium"},
          {name:"Literary Aptitude",weight:15,priority:"🟡 Medium"},
          {name:"Rearrangement & Sentence Correction",weight:10,priority:"🟡 Medium"},
        ]
      },
      "Domain Subject":{
        chapters:[
          {name:"Subject-specific Core Concepts",weight:40,priority:"🔴 High"},
          {name:"Application-based Questions",weight:30,priority:"🔴 High"},
          {name:"NCERT-based Factual Qs",weight:20,priority:"🔴 High"},
          {name:"Higher Order Thinking",weight:10,priority:"🟡 Medium"},
        ]
      },
      "General Test":{
        chapters:[
          {name:"Quantitative Reasoning",weight:25,priority:"🔴 High"},
          {name:"Logical & Analytical Reasoning",weight:25,priority:"🔴 High"},
          {name:"General Knowledge & Current Affairs",weight:25,priority:"🔴 High"},
          {name:"Numerical Ability",weight:15,priority:"🟡 Medium"},
          {name:"General Mental Ability",weight:10,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── NDA ── */
  nda: {
    name:"NDA", short:"NDA", color:"#64748B", icon:"🎖️",
    desc:"National Defence Academy — Army, Navy & Air Force entry",
    totalMarks:900, duration:300, negative:-0.33, perQ:2.5,
    subjects:{
      "Mathematics":{
        chapters:[
          {name:"Algebra",weight:20,priority:"🔴 High"},
          {name:"Matrices & Determinants",weight:8,priority:"🟡 Medium"},
          {name:"Trigonometry",weight:12,priority:"🔴 High"},
          {name:"Analytical Geometry (2D & 3D)",weight:12,priority:"🔴 High"},
          {name:"Differential Calculus",weight:12,priority:"🔴 High"},
          {name:"Integral Calculus & ODEs",weight:10,priority:"🔴 High"},
          {name:"Vector Algebra",weight:8,priority:"🟡 Medium"},
          {name:"Statistics & Probability",weight:8,priority:"🟡 Medium"},
          {name:"Logical Reasoning",weight:10,priority:"🟡 Medium"},
        ]
      },
      "General Ability":{
        chapters:[
          {name:"English (Grammar, Comprehension)",weight:20,priority:"🔴 High"},
          {name:"General Science (Physics)",weight:15,priority:"🔴 High"},
          {name:"General Science (Chemistry)",weight:10,priority:"🟡 Medium"},
          {name:"General Science (Biology)",weight:10,priority:"🟡 Medium"},
          {name:"History & Freedom Movement",weight:10,priority:"🟡 Medium"},
          {name:"Geography",weight:10,priority:"🟡 Medium"},
          {name:"Current Events & GK",weight:15,priority:"🔴 High"},
          {name:"Technology & Defence",weight:10,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── Olympiads — Class 1–5 ── */
  olympiad_primary: {
    name:"Junior Olympiads (Cl. 1–5)", short:"Jr. Olympiad", color:"#F97316", icon:"🌟",
    desc:"SOF, Silverzone, IMAS — Maths, Science, English for Classes 1–5",
    totalMarks:60, duration:60, negative:0, perQ:1,
    subjects:{
      "Mathematics":{
        chapters:[
          {name:"Numbers & Place Value",weight:20,priority:"🔴 High"},
          {name:"Addition & Subtraction",weight:15,priority:"🔴 High"},
          {name:"Multiplication & Division",weight:15,priority:"🔴 High"},
          {name:"Fractions & Decimals",weight:10,priority:"🟡 Medium"},
          {name:"Shapes & Geometry",weight:10,priority:"🟡 Medium"},
          {name:"Measurement (Length/Weight/Time)",weight:10,priority:"🟡 Medium"},
          {name:"Patterns & Sequences",weight:10,priority:"🟡 Medium"},
          {name:"Data Handling",weight:10,priority:"🟢 Low"},
        ]
      },
      "Science":{
        chapters:[
          {name:"Plants & Animals",weight:25,priority:"🔴 High"},
          {name:"Human Body & Health",weight:20,priority:"🔴 High"},
          {name:"Food, Water & Air",weight:15,priority:"🟡 Medium"},
          {name:"Earth & Space",weight:15,priority:"🟡 Medium"},
          {name:"Materials & Objects",weight:15,priority:"🟡 Medium"},
          {name:"Everyday Science",weight:10,priority:"🟢 Low"},
        ]
      },
      "English":{
        chapters:[
          {name:"Vocabulary & Spellings",weight:30,priority:"🔴 High"},
          {name:"Grammar Basics",weight:25,priority:"🔴 High"},
          {name:"Reading Comprehension",weight:25,priority:"🔴 High"},
          {name:"Punctuation & Sentence Structure",weight:20,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── Olympiads — Class 6–8 ── */
  olympiad_middle: {
    name:"Middle Olympiads (Cl. 6–8)", short:"Mid. Olympiad", color:"#8B5CF6", icon:"🏅",
    desc:"IMO, NSO, IEO, NSTSE — for Classes 6–8 across subjects",
    totalMarks:60, duration:60, negative:0, perQ:1,
    subjects:{
      "IMO — Mathematics":{
        chapters:[
          {name:"Number Theory & HCF/LCM",weight:12,priority:"🔴 High"},
          {name:"Algebra & Linear Equations",weight:14,priority:"🔴 High"},
          {name:"Ratio, Proportion & Percentage",weight:12,priority:"🔴 High"},
          {name:"Geometry (Lines, Angles, Triangles)",weight:12,priority:"🔴 High"},
          {name:"Mensuration (Area & Perimeter)",weight:10,priority:"🟡 Medium"},
          {name:"Statistics & Data Handling",weight:10,priority:"🟡 Medium"},
          {name:"Integers, Fractions & Decimals",weight:10,priority:"🟡 Medium"},
          {name:"Logical Reasoning",weight:10,priority:"🟡 Medium"},
          {name:"Everyday Mathematics",weight:10,priority:"🟢 Low"},
        ]
      },
      "NSO — Science":{
        chapters:[
          {name:"Cell Structure & Microorganisms",weight:12,priority:"🔴 High"},
          {name:"Motion, Force & Energy",weight:14,priority:"🔴 High"},
          {name:"Electricity & Magnetism",weight:12,priority:"🔴 High"},
          {name:"Chemical Reactions & Acids/Bases",weight:12,priority:"🔴 High"},
          {name:"Natural Resources & Environment",weight:10,priority:"🟡 Medium"},
          {name:"Human Body & Health",weight:10,priority:"🟡 Medium"},
          {name:"Light, Sound & Heat",weight:10,priority:"🟡 Medium"},
          {name:"Logical & Achievers Section",weight:10,priority:"🟡 Medium"},
          {name:"Higher Order Thinking",weight:10,priority:"🟢 Low"},
        ]
      },
      "IEO — English":{
        chapters:[
          {name:"Vocabulary & Word Power",weight:20,priority:"🔴 High"},
          {name:"Grammar (Tenses, Parts of Speech)",weight:25,priority:"🔴 High"},
          {name:"Reading Comprehension",weight:25,priority:"🔴 High"},
          {name:"Spellings & Collocations",weight:15,priority:"🟡 Medium"},
          {name:"Spoken & Written Expression",weight:15,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── Olympiads — Class 9–12 ── */
  olympiad_senior: {
    name:"Senior Olympiads (Cl. 9–12)", short:"Sr. Olympiad", color:"#EC4899", icon:"🥇",
    desc:"RMO, INMO, NSEP, NSEC, NSEJS, IOQM — Advanced level Olympiads",
    totalMarks:102, duration:180, negative:0, perQ:3,
    subjects:{
      "RMO / INMO — Mathematics":{
        chapters:[
          {name:"Number Theory (Divisibility, Primes)",weight:18,priority:"🔴 High"},
          {name:"Algebra (Polynomials, Inequalities)",weight:18,priority:"🔴 High"},
          {name:"Combinatorics & Counting",weight:16,priority:"🔴 High"},
          {name:"Geometry (Euclidean, Circles)",weight:18,priority:"🔴 High"},
          {name:"Functional Equations",weight:10,priority:"🟡 Medium"},
          {name:"Graph Theory Basics",weight:10,priority:"🟡 Medium"},
          {name:"Mathematical Induction & Proofs",weight:10,priority:"🟡 Medium"},
        ]
      },
      "NSEP — Physics":{
        chapters:[
          {name:"Mechanics (Advanced)",weight:22,priority:"🔴 High"},
          {name:"Electrostatics & Magnetism",weight:18,priority:"🔴 High"},
          {name:"Waves & Optics",weight:14,priority:"🔴 High"},
          {name:"Thermodynamics",weight:12,priority:"🔴 High"},
          {name:"Modern Physics",weight:12,priority:"🔴 High"},
          {name:"Circuit Analysis",weight:12,priority:"🟡 Medium"},
          {name:"Experimental Skills",weight:10,priority:"🟡 Medium"},
        ]
      },
      "NSEC — Chemistry":{
        chapters:[
          {name:"Physical Chemistry (Equilibrium, Kinetics)",weight:25,priority:"🔴 High"},
          {name:"Organic Chemistry (Reactions, Mechanisms)",weight:30,priority:"🔴 High"},
          {name:"Inorganic Chemistry (Periodic Trends)",weight:20,priority:"🔴 High"},
          {name:"Electrochemistry & Thermodynamics",weight:15,priority:"🟡 Medium"},
          {name:"Analytical Chemistry",weight:10,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── NTSE ── */
  ntse: {
    name:"NTSE", short:"NTSE", color:"#14B8A6", icon:"🔬",
    desc:"National Talent Search Exam — Class 10 scholarship by NCERT",
    totalMarks:200, duration:240, negative:0, perQ:1,
    subjects:{
      "MAT — Mental Ability":{
        chapters:[
          {name:"Verbal Reasoning (Series, Analogy)",weight:20,priority:"🔴 High"},
          {name:"Non-Verbal Reasoning (Figures)",weight:20,priority:"🔴 High"},
          {name:"Classification & Coding",weight:15,priority:"🔴 High"},
          {name:"Direction Sense & Blood Relations",weight:10,priority:"🟡 Medium"},
          {name:"Arithmetic Reasoning",weight:15,priority:"🟡 Medium"},
          {name:"Puzzle & Logical Deduction",weight:10,priority:"🟡 Medium"},
          {name:"Calendar, Clock & Venn Diagrams",weight:10,priority:"🟢 Low"},
        ]
      },
      "SAT — Science":{
        chapters:[
          {name:"Physics (Force, Motion, Light, Sound)",weight:25,priority:"🔴 High"},
          {name:"Chemistry (Atoms, Reactions, Carbon)",weight:20,priority:"🔴 High"},
          {name:"Biology (Life, Heredity, Ecology)",weight:20,priority:"🔴 High"},
          {name:"Mathematics (Algebra, Geometry)",weight:20,priority:"🔴 High"},
          {name:"Social Science (History, Civics, Geography)",weight:15,priority:"🟡 Medium"},
        ]
      }
    }
  },

  /* ── KVPY ── */
  kvpy: {
    name:"KVPY / INSPIRE", short:"KVPY", color:"#6366F1", icon:"🔭",
    desc:"Kishore Vaigyanik Protsahan Yojana — Science stream scholarship",
    totalMarks:100, duration:180, negative:-0.25, perQ:1,
    subjects:{
      "Physics":{
        chapters:[
          {name:"Mechanics & Waves",weight:25,priority:"🔴 High"},
          {name:"Electricity & Magnetism",weight:20,priority:"🔴 High"},
          {name:"Optics & Modern Physics",weight:20,priority:"🔴 High"},
          {name:"Thermodynamics",weight:15,priority:"🟡 Medium"},
          {name:"Experimental Physics",weight:20,priority:"🔴 High"},
        ]
      },
      "Chemistry":{
        chapters:[
          {name:"Physical Chemistry",weight:35,priority:"🔴 High"},
          {name:"Organic Chemistry",weight:35,priority:"🔴 High"},
          {name:"Inorganic Chemistry",weight:30,priority:"🔴 High"},
        ]
      },
      "Biology":{
        chapters:[
          {name:"Cell & Molecular Biology",weight:20,priority:"🔴 High"},
          {name:"Genetics & Evolution",weight:20,priority:"🔴 High"},
          {name:"Physiology (Plant & Animal)",weight:25,priority:"🔴 High"},
          {name:"Ecology & Biotechnology",weight:20,priority:"🟡 Medium"},
          {name:"Diversity of Life",weight:15,priority:"🟡 Medium"},
        ]
      },
      "Mathematics":{
        chapters:[
          {name:"Algebra & Number Theory",weight:25,priority:"🔴 High"},
          {name:"Calculus",weight:25,priority:"🔴 High"},
          {name:"Coordinate Geometry",weight:20,priority:"🔴 High"},
          {name:"Probability & Statistics",weight:15,priority:"🟡 Medium"},
          {name:"Combinatorics",weight:15,priority:"🟡 Medium"},
        ]
      }
    }
  },
};

/* ── SVG Mini-Chart Helpers ───────────────────────────────────────────────── */
function BarChart({ data, color, t, height=140 }) {
  if (!data || !data.length) return null;
  const max = Math.max(...data.map(d => d.value), 1);
  const w = 100 / data.length;
  return (
    <svg viewBox={`0 0 ${data.length*60} ${height+40}`} style={{ width:"100%", height: height+40 }}>
      {data.map((d, i) => {
        const bh = (d.value / max) * height;
        const x = i * 60 + 8;
        return (
          <g key={i}>
            <rect x={x} y={height - bh} width={44} height={bh} rx={6}
              fill={color + "CC"} />
            <text x={x+22} y={height+14} textAnchor="middle" fontSize={10} fill={t.t2}>{d.label}</text>
            <text x={x+22} y={height-bh-5} textAnchor="middle" fontSize={11} fontWeight="700" fill={color}>{d.value}%</text>
          </g>
        );
      })}
    </svg>
  );
}

function LineChart({ points, color, t, height=120 }) {
  if (!points || points.length < 2) return null;
  const max = Math.max(...points.map(p=>p.y), 1);
  const min = Math.min(...points.map(p=>p.y), 0);
  const range = max - min || 1;
  const W = 500, H = height;
  const xs = points.map((_,i) => (i/(points.length-1))*(W-60)+30);
  const ys = points.map(p => H - ((p.y - min)/range)*(H-30) - 10);
  const path = xs.map((x,i) => `${i===0?"M":"L"}${x},${ys[i]}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H+20}`} style={{ width:"100%", height: H+20 }}>
      <path d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p,i) => (
        <g key={i}>
          <circle cx={xs[i]} cy={ys[i]} r={4} fill={color} />
          <text x={xs[i]} y={H+16} textAnchor="middle" fontSize={10} fill={t.t2}>{p.x}</text>
          <text x={xs[i]} y={ys[i]-8} textAnchor="middle" fontSize={10} fontWeight="700" fill={color}>{p.y}%</text>
        </g>
      ))}
    </svg>
  );
}

function PieChart({ slices, t, size=120 }) {
  if (!slices || !slices.length) return null;
  const total = slices.reduce((s,d)=>s+d.value,0) || 1;
  let cumAngle = -Math.PI/2;
  const cx=size/2, cy=size/2, r=size/2-6;
  const paths = slices.map(d => {
    const start = cumAngle;
    const sweep = (d.value/total)*2*Math.PI;
    cumAngle += sweep;
    const x1=cx+r*Math.cos(start), y1=cy+r*Math.sin(start);
    const x2=cx+r*Math.cos(cumAngle), y2=cy+r*Math.sin(cumAngle);
    const large = sweep > Math.PI ? 1 : 0;
    return { path:`M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z`, color:d.color, label:d.label, pct:Math.round(d.value/total*100) };
  });
  return (
    <div style={{ display:"flex", alignItems:"center", gap:16, flexWrap:"wrap" }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width:size, height:size, flexShrink:0 }}>
        {paths.map((p,i) => <path key={i} d={p.path} fill={p.color} opacity={0.85} />)}
      </svg>
      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
        {paths.map((p,i) => (
          <div key={i} style={{ display:"flex", alignItems:"center", gap:7, fontSize:12 }}>
            <div style={{ width:10, height:10, borderRadius:2, background:p.color, flexShrink:0 }} />
            <span style={{ color:t.t2 }}>{p.label}</span>
            <span style={{ color:p.color, fontWeight:700 }}>{p.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Main Competitive Exam Component ─────────────────────────────────────── */
function CompetitiveExam({ t, user, competitiveMode }) {
  const [tab, setTab] = useState("hub");
  const [selExam, setSelExam] = useState("jee_main");
  const [selSubject, setSelSubject] = useState("");
  const examData = EXAMS[selExam];
  const subjectKeys = Object.keys(examData.subjects);

  // Exam groups for organised display
  const EXAM_GROUPS = [
    { label:"Engineering",  keys:["jee_main","jee_adv","gate_cs","gate_ee"], color:t.B },
    { label:"Medical",      keys:["neet","kvpy"],                            color:t.C },
    { label:"Management",   keys:["cat"],                                    color:t.E },
    { label:"Civil Services",keys:["upsc","nda"],                           color:t.A },
    { label:"UG Entrance",  keys:["cuet"],                                   color:t.O },
    { label:"Olympiads",    keys:["olympiad_primary","olympiad_middle","olympiad_senior","ntse"], color:t.D },
  ];

  const cm = competitiveMode;
  const perfKey = `exam-perf-${user?.id || "guest"}`;
  const [perf, setPerf] = useState({});
  useEffect(() => {
    sg(perfKey).then(d => { if (d) setPerf(d); });
  }, []);
  const savePerf = async (updated) => { setPerf(updated); await ss(perfKey, updated); };

  // Initialize subject when exam changes
  useEffect(() => { setSelSubject(subjectKeys[0]); }, [selExam]);

  return (
    <div style={{ animation:"fadeUp 0.3s ease" }}>
      {/* Header */}
      <div style={{ marginBottom:20 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:10 }}>
          <div>
            <h2 style={{ fontSize:22, fontWeight:700, color:t.t1, margin:0, marginBottom:4, letterSpacing:"-0.025em" }}>
              Competitive Exam Prep
            </h2>
            <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>
              Serious, data-driven preparation for India's top competitive exams and Olympiads.
            </p>
          </div>
          {cm && (
            <div style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 12px", borderRadius:8, background:"#DC354510", border:"1px solid #DC354530" }}>
              <div style={{ width:6, height:6, borderRadius:"50%", background:"#DC3545", animation:"dotPulse 1s ease-in-out infinite alternate" }} />
              <span style={{ color:"#DC3545", fontWeight:700, fontSize:11.5, letterSpacing:"0.04em" }}>EXAM MODE ACTIVE</span>
            </div>
          )}
        </div>

        {/* Grouped exam selector */}
        <div style={{ marginTop:16, display:"flex", flexDirection:"column", gap:10 }}>
          {EXAM_GROUPS.map(group => (
            <div key={group.label}>
              <div style={{ fontSize:10, fontWeight:700, color:t.t3, textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:7 }}>{group.label}</div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                {group.keys.map(key => {
                  const ex = EXAMS[key];
                  if (!ex) return null;
                  const active = selExam === key;
                  return (
                    <button key={key} onClick={() => setSelExam(key)}
                      style={{ padding:"6px 12px", borderRadius:8, border:`1px solid ${active ? ex.color : t.border}`, background: active ? ex.color+"14" : t.inp, color: active ? ex.color : t.t2, cursor:"pointer", fontFamily:"inherit", fontWeight: active ? 650 : 400, fontSize:12.5, transition:"all 0.13s", display:"flex", alignItems:"center", gap:5, whiteSpace:"nowrap", boxShadow: active ? `0 0 0 3px ${ex.color}18` : "none" }}>
                      <span style={{ fontSize:13 }}>{ex.icon}</span>
                      {ex.short}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Tabs t={t} color={examData.color}
        tabs={[
          {id:"hub",     label:"📚 Syllabus"},
          {id:"mock",    label:"📝 Mock Test"},
          {id:"analytics",label:"📊 Analytics"},
          {id:"planner", label:"📅 AI Planner"},
          {id:"weakness",label:"🎯 Weakness"},
          {id:"progress",label:"📈 Progress"},
          {id:"mentor",  label:"🤖 AI Mentor"},
        ]}
        active={tab} onSelect={setTab}
      />

      {tab==="hub" && <ExamHub t={t} exam={examData} examKey={selExam} selSubject={selSubject} setSelSubject={setSelSubject} />}
      {tab==="mock" && <MockTestEngine t={t} user={user} exam={examData} examKey={selExam} selSubject={selSubject} setSelSubject={setSelSubject} perf={perf} savePerf={savePerf} cm={cm} />}
      {tab==="analytics" && <AnalyticsEngine t={t} user={user} exam={examData} examKey={selExam} perf={perf} cm={cm} />}
      {tab==="planner" && <StudyPlanner t={t} user={user} exam={examData} examKey={selExam} perf={perf} cm={cm} />}
      {tab==="weakness" && <WeaknessEngine t={t} user={user} exam={examData} examKey={selExam} perf={perf} cm={cm} />}
      {tab==="progress" && <ProgressTracker t={t} user={user} exam={examData} examKey={selExam} perf={perf} savePerf={savePerf} cm={cm} />}
      {tab==="mentor" && <AIMentor t={t} user={user} exam={examData} examKey={selExam} cm={cm} />}
    </div>
  );
}

/* ── 1. Exam Hub (Syllabus) ───────────────────────────────────────────────── */
function ExamHub({ t, exam, examKey, selSubject, setSelSubject }) {
  const subjects = Object.keys(exam.subjects);
  const chapters = exam.subjects[selSubject]?.chapters || [];
  const totalWeight = chapters.reduce((s,c)=>s+c.weight,0);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* Exam overview */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:10 }}>
        {[
          ["Total Marks", exam.totalMarks],
          ["Duration", exam.duration ? exam.duration+" min" : "Mains (Written)"],
          ["Negative", exam.negative+" per wrong"],
          ["Per Question", "+"+exam.perQ+" marks"],
          ["Subjects", subjects.length],
        ].map(([k,v]) => (
          <Card t={t} key={k} style={{ padding:"14px 16px", textAlign:"center" }}>
            <div style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:0.7, marginBottom:6 }}>{k}</div>
            <div style={{ color:exam.color, fontWeight:900, fontSize:15 }}>{v}</div>
          </Card>
        ))}
      </div>

      <div style={{ color:t.t2, fontSize:13 }}>{exam.desc}</div>

      {/* Subject tabs */}
      <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
        {subjects.map(s => (
          <button key={s} onClick={() => setSelSubject(s)}
            style={{ padding:"7px 16px", borderRadius:20, border:`1px solid ${selSubject===s ? exam.color : t.border}`, background: selSubject===s ? exam.color+"18" : t.inp, color: selSubject===s ? exam.color : t.t2, cursor:"pointer", fontFamily:"inherit", fontWeight:700, fontSize:12 }}>
            {s}
          </button>
        ))}
      </div>

      {/* Chapters */}
      <Card t={t}>
        <div style={{ fontWeight:900, color:t.t1, fontSize:15, marginBottom:14 }}>
          {selSubject} — Chapter Weightage & Priority
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {chapters.sort((a,b)=>b.weight-a.weight).map((ch, i) => (
            <div key={ch.name} style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:24, color:t.t2, fontSize:12, fontWeight:700, flexShrink:0 }}>#{i+1}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                  <span style={{ color:t.t1, fontSize:13, fontWeight:700 }}>{ch.name}</span>
                  <span style={{ color:exam.color, fontSize:12, fontWeight:800 }}>{ch.weight}%</span>
                </div>
                <div style={{ height:6, borderRadius:3, background:t.bg2, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${(ch.weight/Math.max(...chapters.map(c=>c.weight)))*100}%`, borderRadius:3, background:`linear-gradient(90deg,${exam.color},${exam.color}88)`, transition:"width 0.5s ease" }} />
                </div>
              </div>
              <Badge t={t} color={ch.priority.includes("High")?"#F43F5E":ch.priority.includes("Medium")?"#F59E0B":"#10B981"}>
                {ch.priority}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Weightage visual */}
      <Card t={t}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Chapter Weightage Distribution</div>
        <BarChart data={chapters.map(c=>({label:c.name.split(" ")[0], value:c.weight}))} color={exam.color} t={t} />
      </Card>
    </div>
  );
}

/* ── 2. Mock Test Engine ─────────────────────────────────────────────────── */
function MockTestEngine({ t, user, exam, examKey, selSubject, setSelSubject, perf, savePerf, cm }) {
  const [phase, setPhase]       = useState("setup"); // setup | test | result
  const [testType, setTestType] = useState("chapter");
  const [chapters, setChapters] = useState([]);
  const [numQ, setNumQ]         = useState(10);
  const [loading, setLoading]   = useState(false);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers]   = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [timeTaken, setTimeTaken] = useState({});
  const [qTimer, setQTimer]     = useState(0);
  const [currQ, setCurrQ]       = useState(0);
  const [result, setResult]     = useState(null);
  const [flagged, setFlagged]   = useState({});
  const timerRef = useRef(null);
  const qTimerRef = useRef(null);

  const subjects = Object.keys(exam.subjects);
  const [selSub, setSelSub] = useState(subjects[0]);
  const chapterList = exam.subjects[selSub]?.chapters || [];

  const totalSec = cm ? numQ * 90 : numQ * 120;

  const startTest = async () => {
    setLoading(true);
    const chapterCtx = chapters.length ? chapters.join(", ") : "any chapters from the syllabus";
    const sys = `You are a ${exam.name} question paper generator. Generate ${numQ} multiple-choice questions for ${selSub}, chapters: ${chapterCtx}.
Return ONLY valid JSON. Format:
{"questions":[{"q":"question text","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"A","explanation":"why","chapter":"chapter name","difficulty":"Easy|Medium|Hard"}]}
STRICT RULES: Questions must be exam-standard difficulty. No markdown. Pure JSON only.`;
    const res = await ai(sys, [{role:"user",content:`Generate ${numQ} ${exam.name} ${selSub} MCQs for chapters: ${chapterCtx}. Make them exam-realistic.`}], 3000);
    let qs = [];
    try {
      const cleaned = res.replace(/```json|```/g,"").trim();
      const parsed = JSON.parse(cleaned);
      qs = parsed.questions || [];
    } catch { qs = []; }
    if (!qs.length) { setLoading(false); return; }
    setQuestions(qs);
    setAnswers({});
    setTimeTaken({});
    setFlagged({});
    setCurrQ(0);
    setTimeLeft(totalSec);
    setQTimer(0);
    setPhase("test");
    setLoading(false);
  };

  // Global countdown
  useEffect(() => {
    if (phase !== "test") return;
    timerRef.current = setInterval(() => {
      setTimeLeft(s => {
        if (s <= 1) { clearInterval(timerRef.current); submitTest(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase]);

  // Per-question timer
  useEffect(() => {
    if (phase !== "test") return;
    setQTimer(0);
    qTimerRef.current = setInterval(() => setQTimer(s => s+1), 1000);
    return () => clearInterval(qTimerRef.current);
  }, [currQ, phase]);

  const goToQ = (idx) => {
    setTimeTaken(tt => ({...tt, [currQ]: (tt[currQ]||0)+qTimer}));
    setQTimer(0);
    setCurrQ(idx);
  };

  const submitTest = () => {
    clearInterval(timerRef.current);
    clearInterval(qTimerRef.current);
    setTimeTaken(tt => ({...tt, [currQ]: (tt[currQ]||0)+qTimer}));
    // Score
    let correct=0, wrong=0, skipped=0;
    const breakdown = questions.map((q,i) => {
      const ans = answers[i];
      const correctLetter = q.answer?.trim().toUpperCase()[0];
      const userLetter = ans?.trim().toUpperCase()[0];
      if (!ans) { skipped++; return {...q, idx:i, status:"skipped", userAns:null}; }
      if (userLetter === correctLetter) { correct++; return {...q, idx:i, status:"correct", userAns:ans}; }
      wrong++; return {...q, idx:i, status:"wrong", userAns:ans};
    });
    const score = correct * exam.perQ + wrong * exam.negative;
    const maxScore = questions.length * exam.perQ;
    const accuracy = questions.length ? Math.round((correct/questions.length)*100) : 0;
    const r = { score, maxScore, correct, wrong, skipped, accuracy, breakdown, timeTaken, subject:selSub, chapters, numQ:questions.length, examKey, date:new Date().toISOString() };
    setResult(r);
    // Save to perf
    const updated = {...perf};
    if (!updated[examKey]) updated[examKey] = { tests:[], studyHours:[], targets:{} };
    updated[examKey].tests = [r, ...(updated[examKey].tests||[])].slice(0,20);
    savePerf(updated);
    setPhase("result");
  };

  const fmt = s => `${Math.floor(s/60).toString().padStart(2,"0")}:${(s%60).toString().padStart(2,"0")}`;
  const urgent = timeLeft < 120;

  if (phase === "setup") return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <Card t={t}>
        <div style={{ fontWeight:900, color:t.t1, fontSize:16, marginBottom:16 }}>Configure Mock Test</div>
        {cm && <div style={{ padding:"10px 14px", borderRadius:8, background:"#F43F5E12", border:"1px solid #F43F5E44", color:"#F43F5E", fontSize:13, fontWeight:700, marginBottom:14 }}>
          ⚠️ Competitive Mode: No hints. Auto-submit on timeout. Negative marking applied.
        </div>}

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:13, marginBottom:13 }}>
          <Field t={t} label="Test Type">
            <select value={testType} onChange={e=>setTestType(e.target.value)} style={iS(t)}>
              <option value="chapter">Chapter Test</option>
              <option value="sectional">Sectional Test</option>
              <option value="full">Full-Length Mock</option>
            </select>
          </Field>
          <Field t={t} label="Subject">
            <select value={selSub} onChange={e=>{ setSelSub(e.target.value); setChapters([]); }} style={iS(t)}>
              {subjects.map(s=><option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>

        <Field t={t} label="Chapters (select specific or leave empty for full subject)" style={{ marginBottom:13 }}>
          <div style={{ display:"flex", gap:7, flexWrap:"wrap", padding:"10px 12px", borderRadius:10, border:`1px solid ${t.inpB}`, background:t.inp, minHeight:48 }}>
            {(exam.subjects[selSub]?.chapters||[]).map(ch => {
              const sel = chapters.includes(ch.name);
              return <button key={ch.name} onClick={()=>setChapters(cs=>sel?cs.filter(c=>c!==ch.name):[...cs,ch.name])}
                style={{ padding:"4px 10px", borderRadius:14, border:`1px solid ${sel?exam.color:t.border}`, background:sel?exam.color+"22":t.bg2, color:sel?exam.color:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:11, fontWeight:700 }}>{ch.name}</button>;
            })}
          </div>
        </Field>

        <Field t={t} label={`Questions: ${numQ}`} style={{ marginBottom:14 }}>
          <input type="range" min={5} max={30} step={5} value={numQ} onChange={e=>setNumQ(+e.target.value)}
            style={{ width:"100%", accentColor:exam.color, cursor:"pointer" }} />
          <div style={{ display:"flex", justifyContent:"space-between", color:t.t2, fontSize:11, marginTop:4 }}>
            <span>5Q</span><span>Time: ~{Math.round(totalSec/60)} min</span><span>30Q</span>
          </div>
        </Field>

        <Btn t={t} onClick={startTest} disabled={loading} full style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}99)`, color:"#fff", padding:"13px", fontSize:15 }}>
          {loading ? <><Spinner color="#fff" />&nbsp;Generating Questions…</> : `Start ${cm?"⏱ Timed ":""}Mock Test (${numQ}Q)`}
        </Btn>
      </Card>

      {/* Recent results */}
      {perf[examKey]?.tests?.length > 0 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:12 }}>Recent Results</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {perf[examKey].tests.slice(0,5).map((r,i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:10, background:t.inp, border:`1px solid ${t.border}` }}>
                <div>
                  <div style={{ color:t.t1, fontWeight:700, fontSize:13 }}>{r.subject} — {r.numQ}Q</div>
                  <div style={{ color:t.t2, fontSize:11 }}>{new Date(r.date).toLocaleDateString()}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ color:r.accuracy>=70?"#10B981":r.accuracy>=50?"#F59E0B":"#F43F5E", fontWeight:900, fontSize:16 }}>{r.accuracy}%</div>
                  <div style={{ color:t.t2, fontSize:11 }}>{r.score}/{r.maxScore}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );

  if (phase === "test") {
    const q = questions[currQ];
    const answered = Object.keys(answers).length;
    const progress = Math.round((answered/questions.length)*100);
    return (
      <div>
        {/* Test header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, padding:"12px 18px", borderRadius:12, background:t.card, border:`1px solid ${t.border}`, flexWrap:"wrap", gap:10 }}>
          <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
            <div><span style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase" }}>Question</span><div style={{ color:t.t1, fontWeight:900, fontSize:16 }}>{currQ+1}/{questions.length}</div></div>
            <div><span style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase" }}>Answered</span><div style={{ color:"#10B981", fontWeight:900, fontSize:16 }}>{answered}</div></div>
            <div><span style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase" }}>Q Time</span><div style={{ color:exam.color, fontWeight:900, fontSize:16 }}>{fmt(qTimer)}</div></div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ textAlign:"right" }}>
              <div style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase" }}>Time Left</div>
              <div style={{ fontWeight:900, fontSize:22, color:urgent?"#F43F5E":t.t1, transition:"color 0.3s" }}>{fmt(timeLeft)}</div>
            </div>
            {!cm && <Btn t={t} onClick={submitTest} style={{ background:"#F43F5E22", color:"#F43F5E", border:"1px solid #F43F5E55", padding:"8px 14px", fontSize:12 }}>Submit</Btn>}
          </div>
        </div>

        {/* Progress */}
        <div style={{ height:4, borderRadius:2, background:t.bg2, overflow:"hidden", marginBottom:14 }}>
          <div style={{ height:"100%", width:progress+"%", background:`linear-gradient(90deg,${exam.color},${exam.color}88)`, transition:"width 0.3s" }} />
        </div>

        {/* Question navigator */}
        <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:14 }}>
          {questions.map((_,i) => {
            const col = answers[i] ? "#10B981" : flagged[i] ? "#F59E0B" : currQ===i ? exam.color : t.t2;
            return <button key={i} onClick={()=>goToQ(i)}
              style={{ width:32, height:32, borderRadius:8, border:`2px solid ${col}${currQ===i?"":"44"}`, background:currQ===i?col+"18":answers[i]?"#10B98118":t.inp, color:col, fontWeight:currQ===i?900:600, fontSize:12, cursor:"pointer", fontFamily:"inherit", transition:"all 0.1s" }}>{i+1}</button>;
          })}
        </div>

        {/* Question card */}
        <Card t={t} style={{ marginBottom:12 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
            <Badge t={t} color={q.difficulty==="Hard"?"#F43F5E":q.difficulty==="Medium"?"#F59E0B":"#10B981"}>{q.difficulty||"Medium"}</Badge>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={()=>setFlagged(f=>({...f,[currQ]:!f[currQ]}))}
                style={{ background:"transparent", border:"none", cursor:"pointer", fontSize:16, color:flagged[currQ]?"#F59E0B":t.t3 }}>🚩</button>
              <Badge t={t} color={exam.color}>{q.chapter||selSub}</Badge>
            </div>
          </div>
          <div style={{ color:t.t1, fontSize:15, fontWeight:600, lineHeight:1.7, marginBottom:20 }}>{q.q}</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {(q.options||[]).map((opt,oi) => {
              const letter = opt.trim()[0];
              const sel = answers[currQ] === opt;
              return (
                <button key={oi} onClick={()=>setAnswers(a=>({...a,[currQ]:opt}))}
                  style={{ display:"flex", alignItems:"flex-start", gap:12, padding:"12px 16px", borderRadius:10, border:`2px solid ${sel?exam.color:t.border}`, background:sel?exam.color+"15":t.inp, color:sel?exam.color:t.t1, cursor:"pointer", fontFamily:"inherit", textAlign:"left", fontSize:14, fontWeight:sel?700:500, transition:"all 0.12s" }}>
                  <span style={{ fontWeight:900, flexShrink:0, color:sel?exam.color:t.t2 }}>{letter})</span>
                  <span style={{ lineHeight:1.6 }}>{opt.substring(2).trim()}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Navigation */}
        <div style={{ display:"flex", justifyContent:"space-between" }}>
          <Btn t={t} onClick={()=>goToQ(Math.max(0,currQ-1))} disabled={currQ===0} variant="ghost">← Prev</Btn>
          <Btn t={t} onClick={()=>setAnswers(a=>{ const n={...a}; delete n[currQ]; return n; })} variant="ghost" style={{ color:"#F43F5E" }}>Clear</Btn>
          {currQ < questions.length-1
            ? <Btn t={t} onClick={()=>goToQ(currQ+1)} style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, color:"#fff", padding:"10px 22px" }}>Next →</Btn>
            : <Btn t={t} onClick={submitTest} style={{ background:"#10B981", color:"#fff", padding:"10px 22px" }}>Submit ✓</Btn>
          }
        </div>
      </div>
    );
  }

  if (phase === "result" && result) {
    const { correct, wrong, skipped, score, maxScore, accuracy, breakdown } = result;
    const grade = accuracy>=80?"Excellent":accuracy>=60?"Good":accuracy>=40?"Average":"Needs Work";
    const gradeColor = accuracy>=80?"#10B981":accuracy>=60?"#0EA5E9":accuracy>=40?"#F59E0B":"#F43F5E";
    return (
      <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
        {/* Score card */}
        <Card t={t} glow={gradeColor} style={{ textAlign:"center", padding:32 }}>
          <div style={{ fontSize:48, fontWeight:900, color:gradeColor, marginBottom:4 }}>{accuracy}%</div>
          <div style={{ fontSize:20, fontWeight:800, color:t.t1, marginBottom:4 }}>{grade}</div>
          <div style={{ color:t.t2, fontSize:14, marginBottom:20 }}>Score: {score}/{maxScore} marks</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
            {[["✅ Correct",correct,"#10B981"],["❌ Wrong",wrong,"#F43F5E"],["⬜ Skipped",skipped,"#F59E0B"]].map(([l,v,c])=>(
              <div key={l} style={{ padding:"14px", borderRadius:12, background:c+"15", border:`1px solid ${c}44` }}>
                <div style={{ fontSize:24, fontWeight:900, color:c }}>{v}</div>
                <div style={{ fontSize:12, color:t.t2 }}>{l}</div>
              </div>
            ))}
          </div>
          {cm && (
            <div style={{ marginTop:16, padding:"12px", borderRadius:10, background:"#F43F5E12", border:"1px solid #F43F5E44" }}>
              <div style={{ color:"#F43F5E", fontWeight:700, fontSize:13 }}>Competitive Mode Estimate</div>
              <div style={{ color:t.t2, fontSize:12, marginTop:4 }}>
                Approx. percentile: {accuracy>=85?"99+":accuracy>=70?"90-95":accuracy>=55?"75-85":"Below 75"}ile &nbsp;|&nbsp;
                Predicted rank: {accuracy>=85?"Top 1000":accuracy>=70?"Top 5000":accuracy>=55?"Top 20000":"Needs improvement"}
              </div>
            </div>
          )}
        </Card>

        {/* Pie */}
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Answer Distribution</div>
          <PieChart t={t} slices={[
            {label:"Correct",value:correct,color:"#10B981"},
            {label:"Wrong",value:wrong,color:"#F43F5E"},
            {label:"Skipped",value:skipped,color:"#F59E0B"},
          ]} />
        </Card>

        {/* Detailed breakdown */}
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:12 }}>Question-wise Analysis</div>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {breakdown.map((q,i) => (
              <div key={i} style={{ padding:"12px 16px", borderRadius:10, background:t.inp, border:`2px solid ${q.status==="correct"?"#10B98144":q.status==="wrong"?"#F43F5E44":"#F59E0B44"}` }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                  <span style={{ color:t.t1, fontWeight:700, fontSize:13 }}>Q{i+1}. {q.q.slice(0,80)}{q.q.length>80?"…":""}</span>
                  <span style={{ color:q.status==="correct"?"#10B981":q.status==="wrong"?"#F43F5E":"#F59E0B", fontWeight:800, fontSize:12, flexShrink:0, marginLeft:8 }}>
                    {q.status==="correct"?"✅":q.status==="wrong"?"❌":"⬜"} {q.status.toUpperCase()}
                  </span>
                </div>
                {q.status==="wrong" && <div style={{ color:"#F43F5E", fontSize:12, marginBottom:4 }}>Your answer: {q.userAns}</div>}
                {q.status!=="skipped" && <div style={{ color:"#10B981", fontSize:12, marginBottom:4 }}>Correct: {q.answer}</div>}
                {!cm && q.explanation && <div style={{ color:t.t2, fontSize:12, borderTop:`1px solid ${t.border}`, paddingTop:6, marginTop:6 }}>💡 {q.explanation}</div>}
                <div style={{ color:t.t2, fontSize:11, marginTop:4 }}>⏱ Time: {fmt(result.timeTaken?.[i]||0)}</div>
              </div>
            ))}
          </div>
        </Card>

        <Btn t={t} onClick={()=>{ setPhase("setup"); setResult(null); setQuestions([]); }} full
          style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, color:"#fff", padding:"13px", fontSize:15 }}>
          Take Another Test
        </Btn>
      </div>
    );
  }
  return null;
}

/* ── 3. Analytics Engine ─────────────────────────────────────────────────── */
function AnalyticsEngine({ t, user, exam, examKey, perf, cm }) {
  const tests = perf[examKey]?.tests || [];
  if (!tests.length) return (
    <Card t={t} style={{ textAlign:"center", padding:40 }}>
      <div style={{ fontSize:40, marginBottom:12 }}>📊</div>
      <div style={{ color:t.t1, fontWeight:800, fontSize:16, marginBottom:8 }}>No Data Yet</div>
      <div style={{ color:t.t2, fontSize:14 }}>Complete at least one mock test to see your analytics.</div>
    </Card>
  );

  const recent = tests.slice(0,10).reverse();
  const avgAcc = Math.round(recent.reduce((s,r)=>s+r.accuracy,0)/recent.length);
  const avgScore = Math.round(recent.reduce((s,r)=>s+r.score,0)/recent.length);
  const best = Math.max(...tests.map(r=>r.accuracy));
  const trend = recent.length>1 ? recent[recent.length-1].accuracy - recent[0].accuracy : 0;

  // Subject breakdown
  const subjectMap = {};
  tests.forEach(r => {
    if (!subjectMap[r.subject]) subjectMap[r.subject] = { total:0, correct:0, count:0 };
    subjectMap[r.subject].total += r.numQ;
    subjectMap[r.subject].correct += r.correct;
    subjectMap[r.subject].count++;
  });
  const subjectData = Object.entries(subjectMap).map(([s,d])=>({
    label:s.split(" ")[0], value:Math.round((d.correct/d.total)*100)
  }));

  // Error type analysis
  const wrongQ = tests.flatMap(r=>r.breakdown||[]).filter(q=>q.status==="wrong");
  const chapterErrors = {};
  wrongQ.forEach(q => { const ch=q.chapter||"Unknown"; chapterErrors[ch]=(chapterErrors[ch]||0)+1; });
  const weakChapters = Object.entries(chapterErrors).sort((a,b)=>b[1]-a[1]).slice(0,5);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* KPI cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:10 }}>
        {[
          ["Avg Accuracy",avgAcc+"%","#10B981"],
          ["Best Score",best+"%","#0EA5E9"],
          ["Avg Score",avgScore+"/"+Math.round(tests.reduce((s,r)=>s+r.maxScore,0)/tests.length),"#F59E0B"],
          ["Tests Done",tests.length,"#8B5CF6"],
          ["Trend",trend>=0?"↑+"+trend+"%":"↓"+trend+"%",trend>=0?"#10B981":"#F43F5E"],
        ].map(([k,v,c])=>(
          <Card t={t} key={k} style={{ padding:"14px 16px", textAlign:"center" }}>
            <div style={{ color:t.t2, fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:0.7, marginBottom:6 }}>{k}</div>
            <div style={{ color:c, fontWeight:900, fontSize:18 }}>{v}</div>
          </Card>
        ))}
      </div>

      {/* AI insight */}
      <Card t={t} style={{ background:exam.color+"12", border:`1px solid ${exam.color}44` }}>
        <div style={{ fontWeight:800, color:exam.color, fontSize:13, marginBottom:6 }}>📡 Performance Intelligence</div>
        <div style={{ color:t.t1, fontSize:13, lineHeight:1.8 }}>
          {avgAcc >= 75 ? `Strong performance with ${avgAcc}% accuracy. Focus on speed optimization and tackling Hard-difficulty questions.`
          : avgAcc >= 55 ? `Moderate performance at ${avgAcc}%. Key gaps detected in: ${weakChapters.slice(0,2).map(([c])=>c).join(", ")}. Run 3 targeted drills daily.`
          : `Critical gaps detected. Accuracy at ${avgAcc}% — below qualifying threshold. Shift to concept-building mode for weak chapters immediately.`}
          {cm && ` Percentile estimate: ${avgAcc>=85?"95+":avgAcc>=70?"80-90":avgAcc>=55?"60-75":"Below 60"}ile based on current trajectory.`}
        </div>
      </Card>

      {/* Subject accuracy bar chart */}
      {subjectData.length>0 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Subject-wise Accuracy</div>
          <BarChart data={subjectData} color={exam.color} t={t} />
        </Card>
      )}

      {/* Accuracy over time line chart */}
      {recent.length > 1 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Accuracy Over Time</div>
          <LineChart
            points={recent.map((r,i)=>({x:`T${i+1}`,y:r.accuracy}))}
            color={exam.color} t={t} />
        </Card>
      )}

      {/* Strength vs weakness pie */}
      <Card t={t}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Overall Strength vs Weakness</div>
        <PieChart t={t} slices={[
          {label:"Strong (>70%)",value:tests.filter(r=>r.accuracy>70).length,color:"#10B981"},
          {label:"Average (50-70%)",value:tests.filter(r=>r.accuracy>=50&&r.accuracy<=70).length,color:"#F59E0B"},
          {label:"Weak (<50%)",value:tests.filter(r=>r.accuracy<50).length,color:"#F43F5E"},
        ].filter(s=>s.value>0)} size={140} />
      </Card>

      {/* Weak chapters */}
      {weakChapters.length>0 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:12 }}>Most Errors By Chapter</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {weakChapters.map(([ch,count],i)=>(
              <div key={ch} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:10, background:t.inp, border:`1px solid ${t.border}` }}>
                <div style={{ width:26, height:26, borderRadius:"50%", background:"#F43F5E22", color:"#F43F5E", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:900, fontSize:13, flexShrink:0 }}>{i+1}</div>
                <div style={{ flex:1, color:t.t1, fontWeight:700, fontSize:13 }}>{ch}</div>
                <Badge t={t} color="#F43F5E">{count} errors</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ── 4. AI Study Planner ──────────────────────────────────────────────────── */
function StudyPlanner({ t, user, exam, examKey, perf, cm }) {
  const [hoursPerDay, setHoursPerDay] = useState(4);
  const [targetDate, setTargetDate]   = useState("");
  const [loading, setLoading]         = useState(false);
  const [plan, setPlan]               = useState("");

  const generate = async () => {
    setLoading(true); setPlan("");
    const tests = perf[examKey]?.tests || [];
    const weakInfo = tests.length ? `Recent test accuracy: ${Math.round(tests.reduce((s,r)=>s+r.accuracy,0)/tests.length)}%` : "No prior test data";
    const sys = `You are a strict, professional ${exam.name} preparation strategist.
Create a ${cm?"disciplined, strict":"balanced"} daily study plan.
FORMAT RULES: Plain text only. No markdown symbols. Use UPPERCASE for section headers. Numbered lists only. Be specific and exam-weighted.`;
    const res = await ai(sys, [{role:"user",content:`Exam: ${exam.name}
Daily hours available: ${hoursPerDay}
${targetDate ? `Target date: ${targetDate}` : ""}
${weakInfo}
Competitive Mode: ${cm?"ON - make it strict with fixed time blocks and exam-weighted chapters":"OFF - balanced with flexibility"}
Create a detailed weekly study plan with daily hour allocation per subject and chapter priority.`}], 1600);
    setPlan(res.replace(/\*\*|\*|__|_|#{1,6}\s*/g,"").trim());
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <Card t={t}>
        <div style={{ fontWeight:900, color:t.t1, fontSize:16, marginBottom:16 }}>AI Study Planner — {exam.name}</div>
        {cm && <div style={{ padding:"10px 14px", borderRadius:8, background:"#F43F5E12", border:"1px solid #F43F5E44", color:"#F43F5E", fontSize:13, fontWeight:700, marginBottom:14 }}>
          Competitive Mode: Strict fixed time blocks. Exam-weighted chapters only. No flexibility buffer.
        </div>}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:13, marginBottom:14 }}>
          <Field t={t} label={`Hours Per Day: ${hoursPerDay}h`}>
            <RangeSlider t={t} value={hoursPerDay} min={1} max={14} step={0.5} color={exam.color} onChange={v => setHoursPerDay(v)} />
          </Field>
          <Field t={t} label="Target Exam Date (optional)">
            <input type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)} style={iS(t)} />
          </Field>
        </div>
        <Btn t={t} onClick={generate} disabled={loading} full
          style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, color:"#fff", padding:"13px", fontSize:15 }}>
          {loading ? <><Spinner color="#fff"/>&nbsp;Generating Plan…</> : "Generate AI Study Plan"}
        </Btn>
      </Card>

      {plan && (
        <Card t={t}>
          <div style={{ fontWeight:800, color:exam.color, fontSize:14, marginBottom:14 }}>Your Personalized {exam.name} Plan</div>
          <pre style={{ color:t.t1, fontSize:13, lineHeight:1.8, whiteSpace:"pre-wrap", wordBreak:"break-word", margin:0, fontFamily:"inherit" }}>{plan}</pre>
        </Card>
      )}
    </div>
  );
}

/* ── 5. Weakness Detection Engine ─────────────────────────────────────────── */
function WeaknessEngine({ t, user, exam, examKey, perf, cm }) {
  const [loading, setLoading] = useState(false);
  const [report, setReport]   = useState("");

  const tests = perf[examKey]?.tests || [];

  const detect = async () => {
    setLoading(true); setReport("");
    const wrongQ = tests.flatMap(r=>r.breakdown||[]).filter(q=>q.status==="wrong");
    const chapterErrors = {};
    wrongQ.forEach(q=>{const ch=q.chapter||"Unknown"; chapterErrors[ch]=(chapterErrors[ch]||0)+1;});
    const subjects = Object.keys(exam.subjects);
    const subAcc = subjects.map(s=>{
      const sub = tests.filter(r=>r.subject===s);
      if (!sub.length) return null;
      const acc = Math.round(sub.reduce((a,r)=>a+r.accuracy,0)/sub.length);
      return {subject:s, accuracy:acc};
    }).filter(Boolean);

    const sys = `You are a strict competitive exam performance analyst.
Analyze student data and provide specific, actionable weakness diagnosis.
FORMAT: Plain text. UPPERCASE section headers. No markdown. Be brutal and specific.`;
    const res = await ai(sys, [{role:"user",content:`Exam: ${exam.name}
Total tests: ${tests.length}
Subject accuracy: ${JSON.stringify(subAcc)}
Chapter error counts: ${JSON.stringify(chapterErrors)}
Competitive Mode: ${cm?"ON":"OFF"}

Provide:
1. CRITICAL WEAKNESS AREAS (specific chapters + why)
2. ERROR PATTERN ANALYSIS (conceptual vs calculation vs guessing)
3. TIME MANAGEMENT ISSUES (based on skipped questions)
4. IMMEDIATE ACTION PLAN (3 specific daily tasks)
5. ${cm?"RANK IMPACT ASSESSMENT":"IMPROVEMENT PREDICTION"}`}], 1400);
    setReport(res.replace(/\*\*|\*|__|_|#{1,6}\s*/g,"").trim());
    setLoading(false);
  };

  if (!tests.length) return (
    <Card t={t} style={{ textAlign:"center", padding:40 }}>
      <div style={{ fontSize:40, marginBottom:12 }}>🎯</div>
      <div style={{ color:t.t1, fontWeight:800, fontSize:16, marginBottom:8 }}>No Test Data</div>
      <div style={{ color:t.t2, fontSize:14 }}>Complete at least 2 mock tests to generate weakness analysis.</div>
    </Card>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <Card t={t}>
        <div style={{ fontWeight:900, color:t.t1, fontSize:16, marginBottom:8 }}>🎯 AI Weakness Detection</div>
        <div style={{ color:t.t2, fontSize:13, marginBottom:14 }}>
          AI will analyze {tests.length} test{tests.length>1?"s":""} to identify concept gaps, error patterns, and areas requiring immediate attention.
        </div>
        <Btn t={t} onClick={detect} disabled={loading} full
          style={{ background:`linear-gradient(135deg,#F43F5E,#FB7185)`, color:"#fff", padding:"13px", fontSize:15 }}>
          {loading ? <><Spinner color="#fff"/>&nbsp;Analyzing Patterns…</> : "Run Weakness Analysis"}
        </Btn>
      </Card>

      {/* Quick stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:10 }}>
        {Object.keys(exam.subjects).map(s=>{
          const sub = tests.filter(r=>r.subject===s);
          if (!sub.length) return null;
          const acc = Math.round(sub.reduce((a,r)=>a+r.accuracy,0)/sub.length);
          return (
            <Card t={t} key={s} style={{ padding:"14px 16px" }}>
              <div style={{ color:t.t2, fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>{s}</div>
              <div style={{ color:acc>=70?"#10B981":acc>=50?"#F59E0B":"#F43F5E", fontWeight:900, fontSize:20 }}>{acc}%</div>
              <div style={{ color:t.t2, fontSize:11, marginTop:2 }}>{sub.length} test{sub.length>1?"s":""}</div>
            </Card>
          );
        })}
      </div>

      {report && (
        <Card t={t} style={{ border:`1px solid #F43F5E44` }}>
          <div style={{ fontWeight:800, color:"#F43F5E", fontSize:14, marginBottom:14 }}>🔍 Weakness Report</div>
          <pre style={{ color:t.t1, fontSize:13, lineHeight:1.8, whiteSpace:"pre-wrap", wordBreak:"break-word", margin:0, fontFamily:"inherit" }}>{report}</pre>
        </Card>
      )}
    </div>
  );
}

/* ── 6. Progress Tracker ──────────────────────────────────────────────────── */
function ProgressTracker({ t, user, exam, examKey, perf, savePerf, cm }) {
  const [studyHours, setStudyHours] = useState("");
  const [targetScore, setTargetScore] = useState(perf[examKey]?.targets?.score || "");
  const [targetRank, setTargetRank]   = useState(perf[examKey]?.targets?.rank || "");
  const tests = perf[examKey]?.tests || [];
  const hours = perf[examKey]?.studyHours || [];

  const logHours = async () => {
    if (!studyHours) return;
    const updated = {...perf};
    if (!updated[examKey]) updated[examKey] = {tests:[], studyHours:[], targets:{}};
    updated[examKey].studyHours = [{date:new Date().toISOString(), hours:+studyHours}, ...(updated[examKey].studyHours||[])].slice(0,60);
    updated[examKey].targets = { score:targetScore, rank:targetRank };
    await savePerf(updated);
    setStudyHours("");
  };

  const totalHours = hours.reduce((s,h)=>s+h.hours,0);
  const weekHours = hours.filter(h=>new Date()-new Date(h.date)<7*24*3600*1000).reduce((s,h)=>s+h.hours,0);
  const avgAcc = tests.length ? Math.round(tests.reduce((s,r)=>s+r.accuracy,0)/tests.length) : 0;
  const recentTrend = tests.length>3 ? tests.slice(0,3).reduce((s,r)=>s+r.accuracy,0)/3 - tests.slice(3,6).reduce((s,r)=>s+r.accuracy,0)/Math.min(3,tests.slice(3,6).length) : 0;
  const predictedScore = tests.length ? Math.round((avgAcc/100)*exam.totalMarks) : null;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:10 }}>
        {[
          ["Total Study Hours", totalHours.toFixed(1)+"h", "#0EA5E9"],
          ["This Week", weekHours.toFixed(1)+"h", "#10B981"],
          ["Tests Completed", tests.length, "#8B5CF6"],
          ["Avg Accuracy", avgAcc+"%", avgAcc>=70?"#10B981":avgAcc>=50?"#F59E0B":"#F43F5E"],
          ["Predicted Score", predictedScore!==null ? predictedScore+"/"+exam.totalMarks : "N/A", "#F59E0B"],
        ].map(([k,v,c])=>(
          <Card t={t} key={k} style={{ padding:"14px 16px", textAlign:"center" }}>
            <div style={{ color:t.t2, fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>{k}</div>
            <div style={{ color:c, fontWeight:900, fontSize:18 }}>{v}</div>
          </Card>
        ))}
      </div>

      {/* Target setting */}
      <Card t={t}>
        <div style={{ fontWeight:800, color:t.t1, fontSize:15, marginBottom:14 }}>Set Your Target</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:13, marginBottom:13 }}>
          <Field t={t} label="Target Score">
            <input value={targetScore} onChange={e=>setTargetScore(e.target.value)} placeholder={`e.g. ${Math.round(exam.totalMarks*0.75)}`} style={iS(t)} />
          </Field>
          <Field t={t} label="Target Rank/Percentile">
            <input value={targetRank} onChange={e=>setTargetRank(e.target.value)} placeholder="e.g. Top 1000 / 99%ile" style={iS(t)} />
          </Field>
        </div>
        {targetScore && predictedScore!==null && (
          <div style={{ padding:"10px 14px", borderRadius:8, background:predictedScore>=+targetScore?"#10B98112":"#F43F5E12", border:`1px solid ${predictedScore>=+targetScore?"#10B98144":"#F43F5E44"}`, marginBottom:13 }}>
            <div style={{ color:predictedScore>=+targetScore?"#10B981":"#F43F5E", fontWeight:700, fontSize:13 }}>
              {predictedScore>=+targetScore
                ? `✅ On Track — predicted ${predictedScore} vs target ${targetScore}`
                : `⚠️ Gap: ${+targetScore-predictedScore} marks needed. Improve accuracy by ${Math.round((+targetScore-predictedScore)/exam.totalMarks*100)}%`}
            </div>
          </div>
        )}
      </Card>

      {/* Log hours */}
      <Card t={t}>
        <div style={{ fontWeight:800, color:t.t1, fontSize:15, marginBottom:12 }}>Log Today's Study Hours</div>
        <div style={{ display:"flex", gap:10 }}>
          <input type="number" min={0.5} max={16} step={0.5} value={studyHours} onChange={e=>setStudyHours(e.target.value)} placeholder="Hours studied today" style={{ ...iS(t), flex:1 }} />
          <Btn t={t} onClick={logHours} style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, color:"#fff", padding:"11px 20px" }}>Log</Btn>
        </div>
      </Card>

      {/* Study hours chart */}
      {hours.length>1 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Study Hours — Recent Sessions</div>
          <BarChart data={hours.slice(0,10).reverse().map((h,i)=>({label:`D${i+1}`,value:h.hours}))} color="#0EA5E9" t={t} height={100} />
        </Card>
      )}

      {/* Score trend */}
      {tests.length>1 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Score Trajectory</div>
          <LineChart points={tests.slice(0,10).reverse().map((r,i)=>({x:`T${i+1}`,y:r.accuracy}))} color={exam.color} t={t} />
          {cm && (
            <div style={{ marginTop:12, padding:"10px 14px", borderRadius:8, background:exam.color+"12", border:`1px solid ${exam.color}44` }}>
              <div style={{ color:exam.color, fontWeight:700, fontSize:12 }}>
                Rank Simulation: {avgAcc>=85?"Likely AIR < 1000":avgAcc>=75?"Likely AIR 1000–5000":avgAcc>=60?"Likely AIR 5000–20000":"Below competitive threshold — increase practice frequency"}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/* ── 7. AI Mentor ─────────────────────────────────────────────────────────── */
function AIMentor({ t, user, exam, examKey, cm }) {
  const [msgs, setMsgs] = useState([]);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    setMsgs([{ role:"buddy", text: cm
      ? `I am your ${exam.name} strategic mentor. No sugarcoating. Tell me your weaknesses, your preparation status, or a concept you're stuck on. I will give you precise, exam-focused guidance. Time is a resource — don't waste it.`
      : `Hi! I'm your ${exam.name} AI mentor. I'm here to help with strategy, concepts, doubt-solving, PYQ analysis, and time management. What would you like to work on today?`
    }]);
  }, [exam.name, cm]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({behavior:"smooth"}); }, [msgs, loading]);

  const send = async (msg) => {
    setMsgs(m=>[...m,{role:"user",text:msg}]); setTyped(""); setLoading(true);
    const history = [...msgs,{role:"user",text:msg}].map(m=>({role:m.role==="user"?"user":"assistant",content:m.text}));
    const sys = cm
      ? `You are a strict, no-nonsense ${exam.name} mentor for serious aspirants. Tone: direct, professional, results-focused. No excessive encouragement. Give precise strategy, exact facts, specific chapter-level guidance. Call out mistakes clearly. Exam: ${exam.name}. Student grade: ${user?.grade||"12"}.`
      : `You are a supportive, knowledgeable ${exam.name} mentor. Be clear, encouraging, and exam-focused. Give practical strategies, explain concepts simply, break down PYQs step by step. Exam: ${exam.name}. Student grade: ${user?.grade||"12"}.`;
    const r = await ai(sys, history, 1000);
    setMsgs(m=>[...m,{role:"buddy",text:cleanMD(r)}]); setLoading(false);
  };

  const quickQ = cm
    ? ["Analyse my weak areas strategy","Attempt order for maximum marks","Last 30 days revision plan","How to avoid negative marking traps","Time per question strategy"]
    : ["Explain a concept I'm confused about","Help me break down a PYQ","Study strategy for beginners","How to improve accuracy","Motivation & exam tips"];

  return (
    <Card t={t}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div>
          <div style={{ fontWeight:900, color:t.t1, fontSize:16 }}>🤖 {exam.name} AI Mentor</div>
          <div style={{ color:t.t2, fontSize:12 }}>{cm?"Strict competitive mode — results-focused guidance":"Supportive learning mode"}</div>
        </div>
        <Badge t={t} color={exam.color}>{exam.short}</Badge>
      </div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:12 }}>
        {quickQ.map(q=>(
          <button key={q} onClick={()=>send(q)}
            style={{ padding:"5px 11px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:11, fontWeight:600 }}>{q}</button>
        ))}
      </div>
      <div style={{ minHeight:300, maxHeight:420, overflowY:"auto", display:"flex", flexDirection:"column", gap:10, marginBottom:12 }}>
        {msgs.map((m,i)=><ChatBubble key={i} t={t} msg={m} accentColor={exam.color} />)}
        {loading && <div style={{ display:"flex", gap:8 }}>
          <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:900, color:"#fff", fontSize:11 }}>AI</div>
          <div style={{ padding:"12px 16px", background:t.card, borderRadius:18, border:`1px solid ${t.border}`, display:"flex", gap:5 }}>
            {[0,1,2].map(i=><div key={i} style={{ width:7, height:7, borderRadius:"50%", background:exam.color, animation:`dotPulse ${0.6+i*0.2}s ease-in-out infinite alternate` }} />)}
          </div>
        </div>}
        <div ref={chatEndRef} />
      </div>
      <Card t={t} style={{ padding:12 }}>
        <div style={{ display:"flex", gap:8 }}>
          <input value={typed} onChange={e=>setTyped(e.target.value)} onKeyDown={e=>e.key==="Enter"&&typed.trim()&&send(typed)}
            placeholder={cm?"Ask about strategy, chapters, or exam tactics...":"Ask anything about your exam prep..."}
            style={{ ...iS(t), flex:1 }} />
          <Btn t={t} onClick={()=>typed.trim()&&send(typed)} disabled={loading}
            style={{ background:`linear-gradient(135deg,${exam.color},${exam.color}88)`, color:"#fff", padding:"11px 20px" }}>Send</Btn>
        </div>
      </Card>
    </Card>
  );
}


/* ── SCHOOL EXAM PREP ────────────────────────────────────────────────────────
   Fully custom AI-powered exam prep based on the student's own syllabus.
   Syllabus is collected once on first visit, persisted to storage.
   ─────────────────────────────────────────────────────────────────────────── */

/* ── Syllabus Setup Wizard ─────────────────────────────────────────────────── */
function SyllabusSetup({ t, user, onComplete }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    subject: "", examType: "Unit Test", examDate: "", chapters: "", notes: ""
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStructured, setAiStructured] = useState(null);
  const [err, setErr] = useState("");
  const uf = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const structureWithAI = async () => {
    if (!form.subject.trim() || !form.chapters.trim()) {
      setErr("Please fill in subject and chapters."); return;
    }
    setErr(""); setAiLoading(true);
    const sys = `You are an academic assistant. The student is in Grade ${user.grade} at school.
Given their subject and raw chapter/topic list, return a clean JSON object (no markdown, no backticks) like:
{
  "subject": "...",
  "examType": "...",
  "examDate": "...",
  "grade": "...",
  "chapters": [
    { "name": "Chapter name", "topics": ["topic1","topic2"], "weight": 15, "priority": "High" }
  ],
  "totalChapters": 5,
  "estimatedHours": 20
}
priority must be one of: High, Medium, Low. weight is percentage weight of that chapter in the exam (should sum to ~100).
Infer weights and topics intelligently from the subject and grade level if not provided.
Return ONLY the JSON object.`;
    const msg = `Subject: ${form.subject}
Exam type: ${form.examType}
Exam date: ${form.examDate || "not specified"}
Grade: ${user.grade}
Chapters/topics as entered by student:
${form.chapters}
Additional notes: ${form.notes || "none"}`;
    const raw = await ai(sys, [{ role:"user", content: msg }], 1200);
    try {
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setAiStructured(parsed);
      setStep(3);
    } catch {
      setErr("AI couldn't parse the syllabus. Please try again or simplify your input.");
    }
    setAiLoading(false);
  };

  const confirm = async () => {
    const syllabus = {
      ...aiStructured,
      subject: form.subject || aiStructured.subject,
      examType: form.examType,
      examDate: form.examDate,
      grade: user.grade,
      createdAt: new Date().toISOString(),
      version: 1,
    };
    onComplete(syllabus);
  };

  const EXAM_TYPES = ["Unit Test", "Mid-term Exam", "Final Exam", "Annual Exam", "Half-yearly Exam", "Pre-board", "Class Test"];
  const priorityColor = p => p === "High" ? t.E : p === "Medium" ? t.A : t.C;

  return (
    <div style={{ minHeight:"60vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", animation:"fadeUp 0.2s ease" }}>
      <div style={{ width:"100%", maxWidth:600 }}>

        {/* Progress indicator */}
        <div style={{ display:"flex", alignItems:"center", gap:0, marginBottom:32 }}>
          {[1,2,3].map((s, i) => (
            <React.Fragment key={s}>
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:5 }}>
                <div style={{ width:28, height:28, borderRadius:"50%", background: step >= s ? t.accent : t.inp, border:`2px solid ${step >= s ? t.accent : t.border}`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:12, color: step >= s ? "#fff" : t.t3, transition:"all 0.2s" }}>{s}</div>
                <span style={{ fontSize:10, color: step === s ? t.accent : t.t3, fontWeight: step === s ? 600 : 400, whiteSpace:"nowrap", letterSpacing:"0.03em" }}>
                  {s===1?"Basic Info":s===2?"Add Syllabus":"Confirm"}
                </span>
              </div>
              {i < 2 && <div style={{ flex:1, height:2, background: step > s ? t.accent : t.border, margin:"0 6px", marginBottom:18, transition:"background 0.2s" }} />}
            </React.Fragment>
          ))}
        </div>

        {/* Step 1: Basic Info */}
        {step === 1 && (
          <div style={{ animation:"fadeUp 0.18s ease" }}>
            <h2 style={{ fontSize:20, fontWeight:700, color:t.t1, margin:"0 0 6px", letterSpacing:"-0.02em" }}>Set up your School Exam</h2>
            <p style={{ color:t.t2, fontSize:13.5, margin:"0 0 24px", lineHeight:1.6 }}>
              Tell us about the exam you're preparing for. We'll build a personalised mock test, planner, and analytics just for your syllabus.
            </p>
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <Field t={t} label="Subject">
                <input value={form.subject} onChange={uf("subject")} placeholder="e.g. Mathematics, Physics, History…" style={iS(t)} />
              </Field>
              <Field t={t} label="Exam Type">
                <select value={form.examType} onChange={uf("examType")} style={iS(t)}>
                  {EXAM_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </Field>
              <Field t={t} label="Exam Date (optional)" hint="Helps us build a realistic study plan">
                <input value={form.examDate} onChange={uf("examDate")} type="date" style={iS(t)} />
              </Field>
            </div>
            {err && <p style={{ color:t.E, fontSize:12.5, marginTop:12 }}>{err}</p>}
            <Btn t={t} onClick={() => { if(!form.subject.trim()){setErr("Please enter a subject.");return;} setErr(""); setStep(2); }} style={{ marginTop:20, minWidth:140 }}>Continue →</Btn>
          </div>
        )}

        {/* Step 2: Chapters / Syllabus */}
        {step === 2 && (
          <div style={{ animation:"fadeUp 0.18s ease" }}>
            <h2 style={{ fontSize:20, fontWeight:700, color:t.t1, margin:"0 0 6px", letterSpacing:"-0.02em" }}>Enter your syllabus</h2>
            <p style={{ color:t.t2, fontSize:13.5, margin:"0 0 24px", lineHeight:1.6 }}>
              Paste or type your chapters and topics. Our AI will organise them into a smart study structure for <strong style={{ color:t.t1 }}>{form.subject}</strong>.
            </p>
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <Field t={t} label="Chapters & Topics" hint="One chapter per line, or just paste your syllabus text">
                <textarea value={form.chapters} onChange={uf("chapters")} rows={8}
                  placeholder={`e.g.\nChapter 1: Real Numbers\nChapter 2: Polynomials\nChapter 3: Linear Equations\nQuadratic Equations\nArithmetic Progressions\n…or just paste your syllabus`}
                  style={{ ...iS(t), resize:"vertical", lineHeight:1.65 }} />
              </Field>
              <Field t={t} label="Additional notes (optional)" hint="e.g. weightage, important topics, areas of difficulty">
                <input value={form.notes} onChange={uf("notes")} placeholder="e.g. Chapter 3 is most important, weak in trigonometry" style={iS(t)} />
              </Field>
            </div>
            {err && <p style={{ color:t.E, fontSize:12.5, marginTop:8 }}>{err}</p>}
            <div style={{ display:"flex", gap:10, marginTop:20 }}>
              <Btn t={t} variant="ghost" onClick={() => setStep(1)}>← Back</Btn>
              <Btn t={t} onClick={structureWithAI} disabled={aiLoading} style={{ minWidth:160 }}>
                {aiLoading ? <><Spinner color="#fff" /> Analysing…</> : "✦ Analyse with AI →"}
              </Btn>
            </div>
          </div>
        )}

        {/* Step 3: Confirm */}
        {step === 3 && aiStructured && (
          <div style={{ animation:"fadeUp 0.18s ease" }}>
            <h2 style={{ fontSize:20, fontWeight:700, color:t.t1, margin:"0 0 6px", letterSpacing:"-0.02em" }}>Confirm your syllabus</h2>
            <p style={{ color:t.t2, fontSize:13.5, margin:"0 0 20px", lineHeight:1.6 }}>AI has structured your syllabus. Review it and confirm to get started.</p>

            {/* Summary card */}
            <div style={{ background:t.accent+"0C", border:`1px solid ${t.accent}20`, borderRadius:12, padding:"14px 18px", marginBottom:16, display:"flex", gap:20, flexWrap:"wrap" }}>
              <div><div style={{ fontSize:10.5, color:t.t2, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Subject</div><div style={{ fontWeight:700, color:t.t1, fontSize:15 }}>{aiStructured.subject || form.subject}</div></div>
              <div><div style={{ fontSize:10.5, color:t.t2, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Exam Type</div><div style={{ fontWeight:700, color:t.t1, fontSize:15 }}>{form.examType}</div></div>
              <div><div style={{ fontSize:10.5, color:t.t2, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Chapters</div><div style={{ fontWeight:700, color:t.t1, fontSize:15 }}>{aiStructured.chapters?.length || 0}</div></div>
              <div><div style={{ fontSize:10.5, color:t.t2, fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:3 }}>Est. Hours</div><div style={{ fontWeight:700, color:t.t1, fontSize:15 }}>{aiStructured.estimatedHours || "—"}</div></div>
            </div>

            {/* Chapter list */}
            <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:300, overflowY:"auto", marginBottom:20 }}>
              {(aiStructured.chapters || []).map((ch, i) => (
                <div key={i} style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:10, padding:"12px 14px" }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: ch.topics?.length ? 6 : 0 }}>
                    <span style={{ fontWeight:600, color:t.t1, fontSize:13.5 }}>{ch.name}</span>
                    <div style={{ display:"flex", gap:7, alignItems:"center" }}>
                      <span style={{ fontSize:11, fontWeight:600, color:priorityColor(ch.priority), background:priorityColor(ch.priority)+"14", padding:"2px 7px", borderRadius:4 }}>{ch.priority}</span>
                      <span style={{ fontSize:11.5, color:t.accent, fontWeight:700 }}>{ch.weight}%</span>
                    </div>
                  </div>
                  {ch.topics?.length > 0 && (
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                      {ch.topics.map((tp, ti) => (
                        <span key={ti} style={{ fontSize:11, color:t.t2, background:t.inp, border:`1px solid ${t.border}`, borderRadius:4, padding:"1px 7px" }}>{tp}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {err && <p style={{ color:t.E, fontSize:12.5, marginBottom:10 }}>{err}</p>}
            <div style={{ display:"flex", gap:10 }}>
              <Btn t={t} variant="ghost" onClick={() => setStep(2)}>← Edit</Btn>
              <Btn t={t} variant="green" onClick={confirm} style={{ minWidth:160 }}>✓ Confirm & Start →</Btn>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── School Mock Test Engine ───────────────────────────────────────────────── */
function SchoolMockTest({ t, user, syllabus, perf, savePerf }) {
  const [phase, setPhase] = useState("setup"); // setup | test | result
  const [cfg, setCfg] = useState({ chapters: [], numQ: 10, type: "mixed", duration: 20 });
  const [questions, setQuestions] = useState([]);
  const [genLoading, setGenLoading] = useState(false);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [result, setResult] = useState(null);
  const [curQ, setCurQ] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerActive && timeLeft > 0) {
      timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    } else if (timerActive && timeLeft === 0) {
      submitTest();
    }
    return () => clearTimeout(timerRef.current);
  }, [timerActive, timeLeft]);

  const allChapters = syllabus.chapters || [];
  const uc = k => v => setCfg(c => ({ ...c, [k]: v }));

  const generateTest = async () => {
    const selectedChaps = cfg.chapters.length ? cfg.chapters : allChapters.map(c => c.name);
    if (!selectedChaps.length) return;
    setGenLoading(true);
    const sys = `You are an expert school exam question setter for Grade ${user.grade}.
Generate exactly ${cfg.numQ} multiple-choice questions strictly based on the given syllabus chapters.
Return ONLY a JSON array (no markdown) like:
[{"q":"Question text","opts":["A) option","B) option","C) option","D) option"],"ans":0,"exp":"Brief explanation","ch":"Chapter name","diff":"Easy|Medium|Hard"}]
ans is index 0–3. Make questions ${cfg.type === "hard" ? "challenging, application-based" : cfg.type === "easy" ? "straightforward and conceptual" : "mixed difficulty — easy, medium, and hard"}.
Subject: ${syllabus.subject}. Exam type: ${syllabus.examType}. Grade: ${user.grade}.`;
    const chapList = selectedChaps.join(", ");
    const raw = await ai(sys, [{ role:"user", content:`Generate ${cfg.numQ} MCQs from these chapters: ${chapList}` }], 2000);
    try {
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setQuestions(parsed);
      setAnswers({});
      setFlagged({});
      setCurQ(0);
      setTimeLeft(cfg.duration * 60);
      setTimerActive(true);
      setPhase("test");
    } catch {
      setGenLoading(false);
      alert("Failed to generate questions. Please try again.");
    }
    setGenLoading(false);
  };

  const submitTest = () => {
    setTimerActive(false);
    clearTimeout(timerRef.current);
    let correct = 0, attempted = 0;
    const byChapter = {};
    questions.forEach((q, i) => {
      const a = answers[i];
      if (a !== undefined) attempted++;
      if (a === q.ans) correct++;
      const ch = q.ch || "General";
      if (!byChapter[ch]) byChapter[ch] = { total:0, correct:0 };
      byChapter[ch].total++;
      if (a === q.ans) byChapter[ch].correct++;
    });
    const score = Math.round((correct / questions.length) * 100);
    const r = { correct, attempted, total: questions.length, score, byChapter, date: new Date().toISOString() };
    setResult(r);
    const key = `school-tests-${user.id}`;
    const updated = { ...(perf || {}), tests: [...(perf?.tests || []), r] };
    savePerf(updated);
    setPhase("result");
  };

  const fmt = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
  const pct = v => `${Math.round(v)}%`;

  if (phase === "setup") return (
    <Card t={t}>
      <PageTitle t={t} children="📝 Mock Test Generator" sub={`${syllabus.subject} · ${syllabus.examType} · Grade ${user.grade}`} />
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:20 }}>
        <Field t={t} label="Number of Questions">
          <select value={cfg.numQ} onChange={e => uc("numQ")(parseInt(e.target.value))} style={iS(t)}>
            {[5,10,15,20,25,30].map(n => <option key={n} value={n}>{n} questions</option>)}
          </select>
        </Field>
        <Field t={t} label="Duration">
          <select value={cfg.duration} onChange={e => uc("duration")(parseInt(e.target.value))} style={iS(t)}>
            {[10,15,20,30,45,60].map(n => <option key={n} value={n}>{n} minutes</option>)}
          </select>
        </Field>
        <Field t={t} label="Difficulty">
          <select value={cfg.type} onChange={e => uc("type")(e.target.value)} style={iS(t)}>
            <option value="mixed">Mixed (Easy + Medium + Hard)</option>
            <option value="easy">Easy (Conceptual)</option>
            <option value="medium">Medium (Application)</option>
            <option value="hard">Hard (Analysis)</option>
          </select>
        </Field>
      </div>
      <Field t={t} label="Select Chapters (leave blank for all)">
        <div style={{ display:"flex", flexWrap:"wrap", gap:7, marginTop:4 }}>
          {allChapters.map(ch => {
            const sel = cfg.chapters.includes(ch.name);
            return (
              <button key={ch.name} onClick={() => uc("chapters")(sel ? cfg.chapters.filter(c=>c!==ch.name) : [...cfg.chapters, ch.name])}
                style={{ padding:"5px 12px", borderRadius:7, border:`1px solid ${sel ? t.accent : t.border}`, background: sel ? t.accent+"12" : t.inp, color: sel ? t.accent : t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:12.5, fontWeight: sel ? 600 : 400, transition:"all 0.13s" }}>
                {ch.name}
              </button>
            );
          })}
        </div>
      </Field>
      <div style={{ marginTop:20 }}>
        <Btn t={t} onClick={generateTest} disabled={genLoading} style={{ minWidth:180 }}>
          {genLoading ? <><Spinner color="#fff" /> Generating…</> : "Generate Test →"}
        </Btn>
      </div>
    </Card>
  );

  if (phase === "test" && questions.length > 0) {
    const q = questions[curQ];
    const progress = (Object.keys(answers).length / questions.length) * 100;
    return (
      <div>
        {/* Test header */}
        <div style={{ background:t.card, border:`1px solid ${t.border}`, borderRadius:12, padding:"12px 18px", marginBottom:14, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:10 }}>
          <div>
            <span style={{ fontWeight:700, color:t.t1, fontSize:14 }}>{syllabus.subject} — {syllabus.examType}</span>
            <span style={{ color:t.t2, fontSize:12.5, marginLeft:12 }}>Q {curQ+1}/{questions.length}</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <div style={{ color: timeLeft < 120 ? t.E : t.t2, fontWeight:700, fontSize:15, fontVariantNumeric:"tabular-nums" }}>⏱ {fmt(timeLeft)}</div>
            <Btn t={t} variant="danger" onClick={submitTest} style={{ fontSize:12, padding:"6px 14px" }}>Submit</Btn>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ height:3, background:t.border, borderRadius:2, marginBottom:14 }}>
          <div style={{ height:"100%", width:`${progress}%`, background:t.accent, borderRadius:2, transition:"width 0.3s" }} />
        </div>

        {/* Question */}
        <Card t={t} style={{ marginBottom:12 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:14 }}>
            <Badge t={t} color={t.accent}>Q {curQ+1}</Badge>
            <div style={{ display:"flex", gap:6 }}>
              <Badge t={t} color={q.diff==="Hard"?t.E:q.diff==="Medium"?t.A:t.C}>{q.diff}</Badge>
              <button onClick={() => setFlagged(f => ({...f,[curQ]:!f[curQ]}))}
                style={{ padding:"2px 8px", borderRadius:5, border:`1px solid ${flagged[curQ]?t.A+"50":t.border}`, background:flagged[curQ]?t.A+"14":"transparent", color:flagged[curQ]?t.A:t.t3, cursor:"pointer", fontFamily:"inherit", fontSize:11.5, fontWeight:600 }}>
                {flagged[curQ]?"⚑ Flagged":"⚐ Flag"}
              </button>
            </div>
          </div>
          <p style={{ color:t.t1, fontSize:15, lineHeight:1.7, margin:"0 0 18px", fontWeight:500 }}>{q.q}</p>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {q.opts.map((opt, oi) => {
              const selected = answers[curQ] === oi;
              return (
                <button key={oi} onClick={() => setAnswers(a => ({...a,[curQ]:oi}))}
                  style={{ padding:"11px 15px", borderRadius:9, border:`1px solid ${selected?t.accent:t.border}`, background:selected?t.accent+"10":t.inp, color:selected?t.accent:t.t1, cursor:"pointer", fontFamily:"inherit", fontSize:13.5, textAlign:"left", fontWeight:selected?600:400, transition:"all 0.13s" }}>
                  {opt}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Navigation */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
          <Btn t={t} variant="ghost" onClick={() => setCurQ(q => Math.max(0,q-1))} disabled={curQ===0}>← Prev</Btn>
          <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
            {questions.map((_,i) => (
              <button key={i} onClick={() => setCurQ(i)}
                style={{ width:28, height:28, borderRadius:6, border:`1px solid ${i===curQ?t.accent:answers[i]!==undefined?t.C+"50":flagged[i]?t.A+"50":t.border}`, background:i===curQ?t.accent:answers[i]!==undefined?t.C+"14":flagged[i]?t.A+"10":"transparent", color:i===curQ?"#fff":t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:11, fontWeight:700, transition:"all 0.12s" }}>
                {i+1}
              </button>
            ))}
          </div>
          {curQ < questions.length-1
            ? <Btn t={t} onClick={() => setCurQ(q => q+1)}>Next →</Btn>
            : <Btn t={t} variant="green" onClick={submitTest}>Submit Test</Btn>
          }
        </div>
      </div>
    );
  }

  if (phase === "result" && result) return (
    <div style={{ animation:"fadeUp 0.2s ease" }}>
      <div style={{ textAlign:"center", marginBottom:28 }}>
        <div style={{ fontSize:48, marginBottom:8 }}>{result.score >= 80 ? "🏆" : result.score >= 60 ? "👍" : "📚"}</div>
        <h2 style={{ fontSize:28, fontWeight:800, color:t.t1, margin:"0 0 6px", letterSpacing:"-0.03em" }}>{result.score}%</h2>
        <p style={{ color:t.t2, fontSize:14 }}>{result.correct}/{result.total} correct · {result.attempted} attempted</p>
        <div style={{ marginTop:10 }}>
          <Badge t={t} color={result.score>=80?t.C:result.score>=60?t.A:t.E}>
            {result.score>=80?"Excellent":result.score>=60?"Good — keep going":"Needs more practice"}
          </Badge>
        </div>
      </div>

      {/* Chapter breakdown */}
      <Card t={t} style={{ marginBottom:14 }}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Chapter-wise Performance</div>
        {Object.entries(result.byChapter).map(([ch, d]) => {
          const pctVal = d.total ? Math.round((d.correct/d.total)*100) : 0;
          return (
            <div key={ch} style={{ marginBottom:12 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                <span style={{ color:t.t1, fontSize:13, fontWeight:500 }}>{ch}</span>
                <span style={{ color:pctVal>=60?t.C:t.E, fontSize:13, fontWeight:700 }}>{d.correct}/{d.total}</span>
              </div>
              <div style={{ height:5, background:t.border, borderRadius:3 }}>
                <div style={{ height:"100%", width:`${pctVal}%`, background:pctVal>=80?t.C:pctVal>=60?t.A:t.E, borderRadius:3, transition:"width 0.5s" }} />
              </div>
            </div>
          );
        })}
      </Card>

      {/* Review questions */}
      <Card t={t} style={{ marginBottom:14 }}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Question Review</div>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {questions.map((q, i) => {
            const ua = answers[i]; const correct = ua === q.ans;
            return (
              <div key={i} style={{ background: correct?t.C+"0A":ua!==undefined?t.E+"0A":t.inp, border:`1px solid ${correct?t.C+"30":ua!==undefined?t.E+"30":t.border}`, borderRadius:9, padding:"12px 14px" }}>
                <div style={{ display:"flex", gap:8, alignItems:"flex-start" }}>
                  <span style={{ fontSize:14, flexShrink:0, marginTop:1 }}>{correct?"✓":ua!==undefined?"✗":"—"}</span>
                  <div style={{ flex:1 }}>
                    <p style={{ color:t.t1, fontSize:13, margin:"0 0 6px", lineHeight:1.5 }}><strong>Q{i+1}:</strong> {q.q}</p>
                    {ua !== undefined && !correct && <p style={{ color:t.E, fontSize:12, margin:"0 0 4px" }}>Your answer: {q.opts[ua]}</p>}
                    <p style={{ color:t.C, fontSize:12, margin:"0 0 4px" }}>Correct: {q.opts[q.ans]}</p>
                    {q.exp && <p style={{ color:t.t2, fontSize:12, margin:0, fontStyle:"italic" }}>💡 {q.exp}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div style={{ display:"flex", gap:10 }}>
        <Btn t={t} variant="ghost" onClick={() => { setPhase("setup"); setQuestions([]); setResult(null); }}>← Take Another Test</Btn>
      </div>
    </div>
  );

  return null;
}

/* ── School Analytics ──────────────────────────────────────────────────────── */
function SchoolAnalytics({ t, user, syllabus, perf }) {
  const [aiInsight, setAiInsight] = useState("");
  const [loading, setLoading] = useState(false);
  const tests = perf?.tests || [];

  const getInsight = async () => {
    setLoading(true);
    const summary = tests.slice(-5).map((t, i) => `Test ${i+1}: ${t.score}%, ${t.correct}/${t.total} correct`).join("\n");
    const r = await ai(
      `You are an academic analytics assistant for a Grade ${user.grade} student. Give 4-5 specific, actionable insights based on their ${syllabus.subject} test performance. Be concise and precise.`,
      [{ role:"user", content:`Subject: ${syllabus.subject}\nExam type: ${syllabus.examType}\nRecent test results:\n${summary}\nProvide performance insights.` }], 700
    );
    setAiInsight(cleanMD(r));
    setLoading(false);
  };

  if (!tests.length) return (
    <Card t={t}>
      <div style={{ textAlign:"center", padding:"40px 20px" }}>
        <div style={{ fontSize:40, marginBottom:12 }}>📊</div>
        <div style={{ fontWeight:600, color:t.t1, fontSize:15, marginBottom:6 }}>No test data yet</div>
        <p style={{ color:t.t2, fontSize:13.5 }}>Take a mock test to start seeing your analytics.</p>
      </div>
    </Card>
  );

  const avg = Math.round(tests.reduce((s,t) => s+t.score,0)/tests.length);
  const best = Math.max(...tests.map(t=>t.score));
  const latest = tests[tests.length-1];
  const trend = tests.length >= 2 ? tests[tests.length-1].score - tests[tests.length-2].score : 0;

  // Chapter performance across all tests
  const chapterMap = {};
  tests.forEach(test => {
    Object.entries(test.byChapter||{}).forEach(([ch, d]) => {
      if (!chapterMap[ch]) chapterMap[ch] = { total:0, correct:0 };
      chapterMap[ch].total += d.total;
      chapterMap[ch].correct += d.correct;
    });
  });

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* KPI row */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))", gap:10 }}>
        {[
          { label:"Avg Score", value:`${avg}%`, color:t.accent },
          { label:"Best Score", value:`${best}%`, color:t.C },
          { label:"Tests Taken", value:tests.length, color:t.D },
          { label:"Last Score", value:`${latest.score}%`, color:trend>=0?t.C:t.E },
          { label:"Trend", value:trend>=0?`+${trend}%`:`${trend}%`, color:trend>=0?t.C:t.E },
        ].map(k => (
          <Card t={t} key={k.label} style={{ padding:"14px 16px" }}>
            <div style={{ fontSize:10.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>{k.label}</div>
            <div style={{ fontSize:20, fontWeight:800, color:k.color, letterSpacing:"-0.02em" }}>{k.value}</div>
          </Card>
        ))}
      </div>

      {/* Chapter performance */}
      <Card t={t}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Chapter Performance</div>
        {Object.entries(chapterMap).map(([ch, d]) => {
          const pct = d.total ? Math.round((d.correct/d.total)*100) : 0;
          return (
            <div key={ch} style={{ marginBottom:12 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                <span style={{ color:t.t1, fontSize:13 }}>{ch}</span>
                <span style={{ color:pct>=70?t.C:pct>=50?t.A:t.E, fontWeight:700, fontSize:13 }}>{pct}% ({d.correct}/{d.total})</span>
              </div>
              <div style={{ height:5, background:t.border, borderRadius:3 }}>
                <div style={{ height:"100%", width:`${pct}%`, background:pct>=70?t.C:pct>=50?t.A:t.E, borderRadius:3, transition:"width 0.4s" }} />
              </div>
            </div>
          );
        })}
      </Card>

      {/* Score history */}
      {tests.length >= 2 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Score History</div>
          <LineChart t={t} color={t.accent} points={tests.map((te, i) => ({ x:`T${i+1}`, y:te.score }))} />
        </Card>
      )}

      {/* AI Insight */}
      <Card t={t}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14 }}>✦ AI Performance Insight</div>
          <Btn t={t} onClick={getInsight} disabled={loading} style={{ fontSize:12, padding:"6px 14px" }}>
            {loading ? <><Spinner color="#fff" />Analysing…</> : "Get Insights"}
          </Btn>
        </div>
        {aiInsight
          ? <p style={{ color:t.t2, fontSize:13.5, lineHeight:1.75, margin:0, whiteSpace:"pre-wrap" }}>{aiInsight}</p>
          : <p style={{ color:t.t3, fontSize:13, margin:0 }}>Click "Get Insights" for AI analysis of your performance trends.</p>
        }
      </Card>
    </div>
  );
}

/* ── School Weakness Detector ──────────────────────────────────────────────── */
function SchoolWeakness({ t, user, syllabus, perf }) {
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const tests = perf?.tests || [];

  const analyse = async () => {
    setLoading(true);
    const chMap = {};
    tests.forEach(test => {
      Object.entries(test.byChapter||{}).forEach(([ch, d]) => {
        if (!chMap[ch]) chMap[ch] = { total:0, correct:0 };
        chMap[ch].total += d.total;
        chMap[ch].correct += d.correct;
      });
    });
    const chStats = Object.entries(chMap).map(([ch,d]) => `${ch}: ${d.total?Math.round(d.correct/d.total*100):0}% accuracy (${d.correct}/${d.total})`).join("\n");
    const r = await ai(
      `You are a school academic coach for Grade ${user.grade}. Analyse the student's weakness in ${syllabus.subject} and give a structured report with sections: 1) Weak Chapters 2) Error Patterns 3) Root Causes 4) Targeted Action Plan 5) Quick Wins. Be specific, direct and practical. Format clearly using section headers.`,
      [{ role:"user", content:`Subject: ${syllabus.subject}\nSyllabus chapters: ${syllabus.chapters?.map(c=>c.name).join(", ")}\nChapter-wise accuracy:\n${chStats}\nTotal tests taken: ${tests.length}` }], 1200
    );
    setReport(cleanMD(r));
    setLoading(false);
  };

  return (
    <div>
      <Card t={t} style={{ marginBottom:14 }}>
        <PageTitle t={t} children="🔍 Weakness Analysis" sub={`Deep-dive into your ${syllabus.subject} performance gaps`} />
        {!tests.length
          ? <p style={{ color:t.t2, fontSize:13.5 }}>Take at least one mock test to generate a weakness report.</p>
          : <Btn t={t} onClick={analyse} disabled={loading}>{loading ? <><Spinner color="#fff" />Analysing…</> : "✦ Analyse My Weaknesses"}</Btn>
        }
      </Card>

      {report && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>AI Weakness Report</div>
          {report.split("\n").map((line, i) => {
            const isHead = /^[1-9]\)|^\d\./.test(line.trim()) || line.trim().endsWith(":");
            return (
              <p key={i} style={{ color: isHead ? t.t1 : t.t2, fontSize: isHead?13.5:13, fontWeight: isHead?700:400, lineHeight:1.75, margin:"0 0 4px", paddingLeft: isHead?0:12 }}>
                {line}
              </p>
            );
          })}
        </Card>
      )}
    </div>
  );
}

/* ── School Study Planner ──────────────────────────────────────────────────── */
function SchoolPlanner({ t, user, syllabus, perf }) {
  const [hours, setHours] = useState(2);
  const [plan, setPlan] = useState("");
  const [loading, setLoading] = useState(false);

  const daysLeft = syllabus.examDate
    ? Math.max(0, Math.round((new Date(syllabus.examDate) - new Date()) / 86400000))
    : null;

  const generate = async () => {
    setLoading(true);
    const chList = syllabus.chapters?.map(c => `${c.name} (${c.priority} priority, ${c.weight}% weight)`).join("\n") || "Chapters not specified";
    const r = await ai(
      `You are a school study planner for Grade ${user.grade}. Create a practical, day-by-day study plan. Be specific about what to study each day. Format clearly.`,
      [{ role:"user", content:`Subject: ${syllabus.subject}\nExam: ${syllabus.examType}\nExam date: ${syllabus.examDate||"not specified"}\nDays left: ${daysLeft!==null?daysLeft:"unknown"}\nHours available per day: ${hours}\nChapters:\n${chList}\nCreate a day-by-day study plan that covers all chapters with focus on high-priority ones.` }], 1400
    );
    setPlan(cleanMD(r));
    setLoading(false);
  };

  return (
    <div>
      <Card t={t} style={{ marginBottom:14 }}>
        <PageTitle t={t} children="📅 Study Planner" sub={`Personalised plan for your ${syllabus.subject} ${syllabus.examType}`} />
        <div style={{ display:"flex", alignItems:"center", gap:16, flexWrap:"wrap", marginBottom:20 }}>
          <div style={{ flex:1, minWidth:180 }}>
            <RangeSlider t={t} value={hours} min={0.5} max={10} step={0.5} color={t.accent} label="Hours per day" onChange={v => setHours(v)} />
          </div>
          {daysLeft !== null && (
            <div style={{ background:t.accent+"10", border:`1px solid ${t.accent}20`, borderRadius:9, padding:"10px 16px", textAlign:"center" }}>
              <div style={{ fontSize:22, fontWeight:800, color:t.accent, letterSpacing:"-0.02em" }}>{daysLeft}</div>
              <div style={{ fontSize:10.5, color:t.t2, fontWeight:600 }}>days left</div>
            </div>
          )}
        </div>
        <Btn t={t} onClick={generate} disabled={loading}>
          {loading ? <><Spinner color="#fff" />Generating plan…</> : "✦ Generate AI Study Plan"}
        </Btn>
      </Card>

      {plan && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Your Study Plan</div>
          {plan.split("\n").map((line, i) => {
            const isDay = /^day\s*\d+|^week\s*\d+|^\*\*day/i.test(line.trim());
            const isBullet = line.trim().startsWith("•") || line.trim().startsWith("-");
            return (
              <p key={i} style={{ color: isDay?t.accent:isBullet?t.t2:t.t1, fontSize: isDay?13:13, fontWeight: isDay?700:400, lineHeight:1.75, margin:"0 0 2px", paddingLeft: isBullet?14:0, borderLeft: isDay?`2px solid ${t.accent}40`:"none", paddingLeft_: isDay?10:isBullet?14:0 }}>
                {line}
              </p>
            );
          })}
        </Card>
      )}
    </div>
  );
}

/* ── School Progress Tracker ───────────────────────────────────────────────── */
function SchoolProgress({ t, user, syllabus, perf, savePerf }) {
  const [hours, setHours] = useState("");
  const [targetScore, setTargetScore] = useState(perf?.targetScore || 85);
  const tests = perf?.tests || [];
  const studyLog = perf?.studyLog || [];

  const logHours = async () => {
    if (!hours || isNaN(hours)) return;
    const entry = { date: new Date().toISOString().split("T")[0], hours: parseFloat(hours) };
    const updated = { ...perf, studyLog: [...studyLog, entry], targetScore };
    await savePerf(updated);
    setHours("");
  };

  const totalHours = studyLog.reduce((s,e) => s+e.hours, 0);
  const avgScore = tests.length ? Math.round(tests.reduce((s,t)=>s+t.score,0)/tests.length) : 0;
  const gap = targetScore - avgScore;
  const lastTest = tests[tests.length-1];

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* Log study hours */}
      <Card t={t}>
        <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>📈 Log Study Session</div>
        <div style={{ display:"flex", gap:10, alignItems:"flex-end", flexWrap:"wrap" }}>
          <Field t={t} label="Hours studied today" style={{ flex:1, minWidth:140 }}>
            <input value={hours} onChange={e=>setHours(e.target.value)} type="number" step="0.5" min="0.5" max="12" placeholder="e.g. 1.5" style={iS(t)} />
          </Field>
          <Field t={t} label="Target score (%)" style={{ flex:1, minWidth:100 }}>
            <input value={targetScore} onChange={e=>setTargetScore(parseInt(e.target.value))} type="number" min={0} max={100} style={iS(t)} />
          </Field>
          <Btn t={t} variant="green" onClick={logHours} style={{ marginBottom:0 }}>Log</Btn>
        </div>
      </Card>

      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))", gap:10 }}>
        {[
          { label:"Total Study Hours", value:`${totalHours.toFixed(1)}h`, color:t.accent },
          { label:"Tests Taken", value:tests.length, color:t.D },
          { label:"Avg Score", value:`${avgScore}%`, color:t.C },
          { label:"Target", value:`${targetScore}%`, color:t.A },
          { label:"Score Gap", value:gap>0?`-${gap}%`:"On target ✓", color:gap>0?t.E:t.C },
        ].map(s => (
          <Card t={t} key={s.label} style={{ padding:"14px 16px" }}>
            <div style={{ fontSize:10, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>{s.label}</div>
            <div style={{ fontSize:18, fontWeight:800, color:s.color, letterSpacing:"-0.02em" }}>{s.value}</div>
          </Card>
        ))}
      </div>

      {/* Study log */}
      {studyLog.length > 0 && (
        <Card t={t}>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:12 }}>Recent Study Sessions</div>
          <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
            {studyLog.slice(-7).reverse().map((e, i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 12px", background:t.inp, borderRadius:7, border:`1px solid ${t.border}` }}>
                <span style={{ color:t.t2, fontSize:12.5 }}>{e.date}</span>
                <span style={{ color:t.accent, fontWeight:700, fontSize:13 }}>{e.hours}h studied</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ── School AI Mentor ──────────────────────────────────────────────────────── */
function SchoolMentor({ t, user, syllabus, perf }) {
  const [msgs, setMsgs] = useState([]);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    setMsgs([{ role:"buddy", text:`Hi! I'm your ${syllabus.subject} AI tutor, personalised for your ${syllabus.examType} syllabus. I know all your chapters — from ${(syllabus.chapters||[]).slice(0,3).map(c=>c.name).join(", ")} and more. Ask me anything — concept explanations, doubt solving, exam strategy, or revision tips. What would you like to work on?` }]);
  }, [syllabus.subject]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [msgs, loading]);

  const send = async (msg) => {
    setMsgs(m => [...m, { role:"user", text:msg }]);
    setTyped(""); setLoading(true);
    const history = [...msgs, { role:"user", text:msg }].map(m => ({ role:m.role==="user"?"user":"assistant", content:m.text }));
    const chList = syllabus.chapters?.map(c=>`${c.name} (${c.priority} priority)`).join(", ") || "general syllabus";
    const sys = `You are a friendly, knowledgeable school tutor for Grade ${user.grade} ${syllabus.subject}. 
The student's syllabus for their ${syllabus.examType} includes: ${chList}.
Explain concepts clearly and at the right level for Grade ${user.grade}. 
When solving problems, show step-by-step working. Be encouraging and precise.`;
    const r = await ai(sys, history, 1200);
    setMsgs(m => [...m, { role:"buddy", text:cleanMD(r) }]);
    setLoading(false);
  };

  const chips = [
    `Explain a concept from ${(syllabus.chapters||[])[0]?.name || syllabus.subject}`,
    "What are the most important topics?",
    "Give me a quick revision quiz",
    "I'm confused about a topic — help me",
    "What mistakes do students commonly make?",
    "Help me with exam strategy",
  ];

  return (
    <Card t={t}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div>
          <div style={{ fontWeight:700, color:t.t1, fontSize:14 }}>🤖 {syllabus.subject} AI Tutor</div>
          <div style={{ color:t.t2, fontSize:12 }}>Personalised for your {syllabus.examType} syllabus · Grade {user.grade}</div>
        </div>
        <Badge t={t} color={t.accent}>{syllabus.subject}</Badge>
      </div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:12 }}>
        {chips.map(q => (
          <button key={q} onClick={()=>send(q)}
            style={{ padding:"4px 10px", borderRadius:20, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:11.5, fontWeight:500 }}>{q}</button>
        ))}
      </div>
      <div style={{ minHeight:280, maxHeight:420, overflowY:"auto", display:"flex", flexDirection:"column", gap:10, marginBottom:12 }}>
        {msgs.map((m,i) => <ChatBubble key={i} t={t} msg={m} accentColor={t.accent} />)}
        {loading && (
          <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
            <div style={{ width:26, height:26, borderRadius:8, background:t.accent+"15", border:`1px solid ${t.accent}25`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, color:t.accent, fontSize:9.5, flexShrink:0 }}>AI</div>
            <div style={{ padding:"10px 14px", background:t.panel, border:`1px solid ${t.border}`, borderRadius:"4px 14px 14px 14px", display:"flex", gap:5 }}>
              {[0,1,2].map(i=><div key={i} style={{ width:6, height:6, borderRadius:"50%", background:t.accent, animation:`dotPulse ${0.5+i*0.15}s ease-in-out infinite alternate` }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div style={{ display:"flex", gap:8 }}>
        <input value={typed} onChange={e=>setTyped(e.target.value)} onKeyDown={e=>e.key==="Enter"&&typed.trim()&&send(typed)}
          placeholder={`Ask anything about ${syllabus.subject}…`} style={{ ...iS(t), flex:1 }} />
        <Btn t={t} onClick={()=>typed.trim()&&send(typed)} disabled={loading}>Send</Btn>
      </div>
    </Card>
  );
}

/* ── Main School Exam Component ─────────────────────────────────────────────── */
function SchoolExam({ t, user }) {
  const storageKey = `school-syllabus-${user?.id || "guest"}`;
  const perfBaseKey = `school-perf-${user?.id || "guest"}`;

  const [syllabi, setSyllabi] = useState([]); // list of saved syllabi
  const [activeSylIdx, setActiveSylIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [tab, setTab] = useState("overview");
  const [perf, setPerf] = useState({});

  // Load saved syllabi on mount
  useEffect(() => {
    (async () => {
      const saved = await sg(storageKey);
      if (saved && Array.isArray(saved) && saved.length > 0) {
        setSyllabi(saved);
        setActiveSylIdx(0);
        setShowSetup(false);
      } else if (saved && saved.subject) {
        // Migrate old single-syllabus format
        setSyllabi([saved]);
        setActiveSylIdx(0);
        setShowSetup(false);
      } else {
        setShowSetup(true);
      }
      setLoaded(true);
    })();
  }, []);

  // Load perf for active syllabus
  useEffect(() => {
    if (!loaded || syllabi.length === 0) return;
    const syl = syllabi[activeSylIdx];
    if (!syl) return;
    const key = `${perfBaseKey}-${syl.subject.replace(/\s+/g,"-").toLowerCase()}`;
    sg(key).then(d => setPerf(d || {}));
  }, [activeSylIdx, syllabi, loaded]);

  const savePerf = async (updated) => {
    setPerf(updated);
    const syl = syllabi[activeSylIdx];
    if (!syl) return;
    const key = `${perfBaseKey}-${syl.subject.replace(/\s+/g,"-").toLowerCase()}`;
    await ss(key, updated);
  };

  const onSetupComplete = async (newSyllabus) => {
    const updated = [...syllabi, newSyllabus];
    setSyllabi(updated);
    setActiveSylIdx(updated.length - 1);
    await ss(storageKey, updated);
    setShowSetup(false);
    setTab("overview");
  };

  const deleteSyllabus = async (idx) => {
    if (!confirm(`Delete syllabus for "${syllabi[idx]?.subject}"? This cannot be undone.`)) return;
    const updated = syllabi.filter((_,i)=>i!==idx);
    setSyllabi(updated);
    setActiveSylIdx(0);
    await ss(storageKey, updated);
    if (updated.length === 0) setShowSetup(true);
  };

  if (!loaded) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", padding:60 }}>
      <Spinner color={t.accent} size={24} />
    </div>
  );

  // First-time setup
  if (showSetup) return (
    <div style={{ animation:"fadeUp 0.2s ease" }}>
      <div style={{ marginBottom:28 }}>
        <h2 style={{ fontSize:21, fontWeight:700, color:t.t1, margin:"0 0 4px", letterSpacing:"-0.025em" }}>School Exam Prep</h2>
        <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>Set up your personalised exam workspace — built around your own syllabus.</p>
      </div>
      <SyllabusSetup t={t} user={user} onComplete={onSetupComplete} />
    </div>
  );

  const activeSyl = syllabi[activeSylIdx];
  if (!activeSyl) { setShowSetup(true); return null; }

  const priorityColor = p => p === "High" ? t.E : p === "Medium" ? t.A : t.C;
  const daysLeft = activeSyl.examDate
    ? Math.max(0, Math.round((new Date(activeSyl.examDate) - new Date()) / 86400000))
    : null;

  const TABS = [
    { id:"overview", label:"Overview" },
    { id:"mocktest", label:"Mock Test" },
    { id:"analytics", label:"Analytics" },
    { id:"weakness", label:"Weakness" },
    { id:"planner",  label:"Planner" },
    { id:"progress", label:"Progress" },
    { id:"mentor",   label:"AI Tutor" },
  ];

  return (
    <div style={{ animation:"fadeUp 0.2s ease" }}>
      {/* Header */}
      <div style={{ marginBottom:20 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:12 }}>
          <div>
            <h2 style={{ fontSize:21, fontWeight:700, color:t.t1, margin:"0 0 4px", letterSpacing:"-0.025em" }}>School Exam Prep</h2>
            <p style={{ color:t.t2, fontSize:13.5, margin:0 }}>AI-powered preparation built around your own syllabus.</p>
          </div>
          <Btn t={t} variant="outline" onClick={() => setShowSetup(true)} style={{ fontSize:12.5 }}>+ Add Subject</Btn>
        </div>

        {/* Subject tabs */}
        {syllabi.length > 1 && (
          <div style={{ display:"flex", gap:7, flexWrap:"wrap", marginTop:14 }}>
            {syllabi.map((s, i) => (
              <button key={i} onClick={() => setActiveSylIdx(i)}
                style={{ padding:"6px 13px", borderRadius:8, border:`1px solid ${activeSylIdx===i?t.accent:t.border}`, background:activeSylIdx===i?t.accent+"12":t.inp, color:activeSylIdx===i?t.accent:t.t2, cursor:"pointer", fontFamily:"inherit", fontSize:12.5, fontWeight:activeSylIdx===i?650:400, transition:"all 0.13s" }}>
                {s.subject}
                <span style={{ fontSize:10, opacity:0.7, marginLeft:5 }}>{s.examType}</span>
              </button>
            ))}
          </div>
        )}

        {/* Active syllabus badge row */}
        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", marginTop:14 }}>
          <Badge t={t} color={t.accent}>{activeSyl.subject}</Badge>
          <Badge t={t} color={t.D}>{activeSyl.examType}</Badge>
          <Badge t={t} color={t.C}>Grade {activeSyl.grade || user.grade}</Badge>
          {daysLeft !== null && <Badge t={t} color={daysLeft<=7?t.E:daysLeft<=14?t.A:t.C}>{daysLeft}d left</Badge>}
          <Badge t={t} color={t.t3}>{activeSyl.chapters?.length || 0} chapters</Badge>
          <button onClick={() => deleteSyllabus(activeSylIdx)}
            style={{ marginLeft:"auto", fontSize:11.5, color:t.t3, background:"transparent", border:"none", cursor:"pointer", fontFamily:"inherit" }}
            onMouseEnter={e=>e.currentTarget.style.color=t.E} onMouseLeave={e=>e.currentTarget.style.color=t.t3}>
            Delete ✕
          </button>
        </div>
      </div>

      {/* Feature tabs */}
      <Tabs t={t} tabs={TABS} active={tab} onSelect={setTab} color={t.accent} />

      {/* Tab content */}
      {tab === "overview" && (
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Exam info card */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:10 }}>
            <Card t={t} style={{ padding:"18px 20px" }}>
              <div style={{ fontSize:10.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>Exam</div>
              <div style={{ fontWeight:700, color:t.t1, fontSize:17, marginBottom:4 }}>{activeSyl.subject}</div>
              <div style={{ color:t.t2, fontSize:13 }}>{activeSyl.examType} · Grade {activeSyl.grade || user.grade}</div>
            </Card>
            {daysLeft !== null && (
              <Card t={t} style={{ padding:"18px 20px", background:daysLeft<=7?t.E+"08":daysLeft<=14?t.A+"08":t.C+"08", borderColor:daysLeft<=7?t.E+"30":daysLeft<=14?t.A+"30":t.C+"30" }}>
                <div style={{ fontSize:10.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>Exam Date</div>
                <div style={{ fontWeight:800, fontSize:26, color:daysLeft<=7?t.E:daysLeft<=14?t.A:t.C, letterSpacing:"-0.03em" }}>{daysLeft}d</div>
                <div style={{ color:t.t2, fontSize:12.5 }}>{activeSyl.examDate}</div>
              </Card>
            )}
            <Card t={t} style={{ padding:"18px 20px" }}>
              <div style={{ fontSize:10.5, fontWeight:600, color:t.t2, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:8 }}>Your Progress</div>
              <div style={{ fontWeight:800, fontSize:20, color:t.accent }}>{perf?.tests?.length || 0} tests</div>
              <div style={{ color:t.t2, fontSize:12.5 }}>
                {perf?.tests?.length ? `Avg: ${Math.round(perf.tests.reduce((s,t)=>s+t.score,0)/perf.tests.length)}%` : "No tests yet"}
              </div>
            </Card>
          </div>

          {/* Chapter list */}
          <Card t={t}>
            <div style={{ fontWeight:700, color:t.t1, fontSize:14, marginBottom:14 }}>Syllabus Overview</div>
            <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
              {(activeSyl.chapters || []).map((ch, i) => (
                <div key={i} style={{ background:t.inp, border:`1px solid ${t.border}`, borderRadius:9, padding:"12px 14px" }}>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:ch.topics?.length?6:0 }}>
                    <span style={{ fontWeight:600, color:t.t1, fontSize:13.5 }}>{ch.name}</span>
                    <div style={{ display:"flex", gap:7, alignItems:"center" }}>
                      <span style={{ fontSize:10.5, fontWeight:600, color:priorityColor(ch.priority), background:priorityColor(ch.priority)+"12", padding:"2px 7px", borderRadius:4 }}>{ch.priority}</span>
                      <span style={{ fontSize:12, color:t.accent, fontWeight:700 }}>{ch.weight}%</span>
                    </div>
                  </div>
                  {ch.topics?.length > 0 && (
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                      {ch.topics.map((tp, ti) => (
                        <span key={ti} style={{ fontSize:11, color:t.t2, background:t.card, border:`1px solid ${t.border}`, borderRadius:4, padding:"1px 7px" }}>{tp}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Quick actions */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:10 }}>
            {[
              { icon:"📝", label:"Take Mock Test", tab:"mocktest", color:t.accent },
              { icon:"📊", label:"View Analytics", tab:"analytics", color:t.C },
              { icon:"🔍", label:"Find Weaknesses", tab:"weakness", color:t.E },
              { icon:"📅", label:"Study Planner", tab:"planner", color:t.D },
              { icon:"🤖", label:"AI Tutor", tab:"mentor", color:t.A },
            ].map(a => (
              <button key={a.tab} onClick={()=>setTab(a.tab)}
                style={{ padding:"14px 16px", borderRadius:10, border:`1px solid ${t.border}`, background:t.card, color:t.t1, cursor:"pointer", fontFamily:"inherit", textAlign:"left", transition:"all 0.14s", boxShadow:t.shadow }}
                onMouseEnter={e=>{e.currentTarget.style.borderColor=a.color+"50";e.currentTarget.style.transform="translateY(-1px)";}}
                onMouseLeave={e=>{e.currentTarget.style.borderColor=t.border;e.currentTarget.style.transform="";}}
              >
                <div style={{ fontSize:20, marginBottom:8 }}>{a.icon}</div>
                <div style={{ fontWeight:600, fontSize:13 }}>{a.label}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "mocktest"  && <SchoolMockTest  t={t} user={user} syllabus={activeSyl} perf={perf} savePerf={savePerf} />}
      {tab === "analytics" && <SchoolAnalytics t={t} user={user} syllabus={activeSyl} perf={perf} />}
      {tab === "weakness"  && <SchoolWeakness  t={t} user={user} syllabus={activeSyl} perf={perf} />}
      {tab === "planner"   && <SchoolPlanner   t={t} user={user} syllabus={activeSyl} perf={perf} />}
      {tab === "progress"  && <SchoolProgress  t={t} user={user} syllabus={activeSyl} perf={perf} savePerf={savePerf} />}
      {tab === "mentor"    && <SchoolMentor    t={t} user={user} syllabus={activeSyl} perf={perf} />}
    </div>
  );
}



const NAV_ICONS = {
  dashboard:    <NI><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></NI>,
  classroom:    <NI><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></NI>,
  notes:        <NI><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></NI>,
  videos:       <NI><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></NI>,
  audio:        <NI><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></NI>,
  upload:       <NI><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></NI>,
  mistakes:     <NI><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></NI>,
  doubt:        <NI><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></NI>,
  robotics:     <NI><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 2v6"/><circle cx="12" cy="2" r="1"/><circle cx="8" cy="14" r="1.5"/><circle cx="16" cy="14" r="1.5"/><line x1="6" y1="20" x2="6" y2="23"/><line x1="18" y1="20" x2="18" y2="23"/></NI>,
  diagrams:     <NI><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></NI>,
  notebook:     <NI><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></NI>,
  myclassrooms: <NI><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></NI>,
  teacher:      <NI><rect x="2" y="3" width="20" height="13" rx="1"/><path d="M8 21h8"/><path d="M12 17v4"/></NI>,
  coding:       <NI><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></NI>,
  competitive:  <NI><path d="M8 21l4-18 4 18"/><path d="M4 14h16"/></NI>,
  schoolexam:   <NI><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></NI>,
  pomodoro:     <NI><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></NI>,
  profile:      <NI><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></NI>,
};

/* ── MAIN APP ────────────────────────────────────────────────────────────────── */

/* Nav label groups for sidebar sections */
const NAV_GROUPS = {
  student: [
    { section: "Learn", items: [
      { id: "dashboard",    label: "Dashboard" },
      { id: "notes",        label: "AI Notes" },
      { id: "videos",       label: "AI Videos" },
      { id: "audio",        label: "Audio Overview" },
    ]},
    { section: "Practice", items: [
      { id: "upload",       label: "Upload & Generate" },
      { id: "mistakes",     label: "Mistake Detection" },
      { id: "doubt",        label: "Doubt Solver" },
      { id: "coding",       label: "Coding Lab" },
      { id: "competitive",  label: "Exam Prep" },
    ]},
    { section: "Create", items: [
      { id: "robotics",     label: "Robotics & AI" },
      { id: "diagrams",     label: "Diagrams" },
      { id: "notebook",     label: "My Notebook" },
      { id: "myclassrooms", label: "My Classrooms" },
    ]},
  ],
  teacher: [
    { section: "Teach", items: [
      { id: "dashboard",    label: "Dashboard" },
      { id: "teacher",      label: "Teacher Portal" },
      { id: "upload",       label: "Upload & Generate" },
    ]},
    { section: "Resources", items: [
      { id: "notebook",     label: "Resource Notebook" },
      { id: "diagrams",     label: "Diagrams" },
      { id: "coding",       label: "Coding Lab" },
    ]},
  ],
};

export default function App() {
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(true);
  const [page, setPage] = useState("dashboard");
  const [loaded, setLoaded] = useState(false);
  const [competitiveMode, setCompetitiveMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const t = mkT(dark);

  useEffect(() => {
    (async () => {
      const savedUser = await sg("eduhub-active-session");
      const savedTheme = await sg("eduhub-theme");
      const savedCM = await sg("eduhub-competitive-mode");
      const savedCollapsed = await sg("eduhub-sidebar-collapsed");
      if (savedUser) setUser(savedUser);
      if (savedTheme !== null) setDark(savedTheme);
      if (savedCM !== null) setCompetitiveMode(savedCM);
      if (savedCollapsed !== null) setSidebarCollapsed(savedCollapsed);
      setLoaded(true);
    })();
  }, []);

  const login = async (u) => { setUser(u); await ss("eduhub-active-session", u); };
  const logout = async () => { setUser(null); await ss("eduhub-active-session", null); setPage("dashboard"); };
  const updateUser = async (u) => { setUser(u); await ss("eduhub-active-session", u); };
  const toggleTheme = async () => { const nd = !dark; setDark(nd); await ss("eduhub-theme", nd); };
  const toggleCM = async () => { const nc = !competitiveMode; setCompetitiveMode(nc); await ss("eduhub-competitive-mode", nc); };
  const toggleSidebar = async () => { const nc = !sidebarCollapsed; setSidebarCollapsed(nc); await ss("eduhub-sidebar-collapsed", nc); };

  const [winW, setWinW] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWinW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const isNarrow = winW < 768;
  const isMobile = winW < 480;
  const isStudent = !user || user.role !== "teacher";

  if (!loaded) return (
    <div style={{ minHeight:"100vh", background: dark?"#09090B":"#F8F8FA", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:14, fontFamily:"'Inter',system-ui,sans-serif" }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ width:32, height:32, border:`1.5px solid ${dark?"rgba(79,110,247,0.15)":"rgba(79,110,247,0.1)"}`, borderTopColor:"#4F6EF7", borderRadius:"50%", animation:"spin 0.65s linear infinite" }} />
      <div style={{ color: dark?"#7A7A8C":"#5A5A6E", fontSize:12.5, fontWeight:500, letterSpacing:"0.03em" }}>Loading EdHub</div>
    </div>
  );

  if (!user) return (
    <div style={{ fontFamily:"'Inter','DM Sans',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=DM+Sans:wght@400;500;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
      `}</style>
      <div style={{ position:"fixed", top:16, right:16, zIndex:100 }}>
        <button onClick={toggleTheme} style={{ padding:"7px 14px", borderRadius:8, border:`1px solid ${t.border}`, background:t.card, color:t.t1, cursor:"pointer", fontFamily:"inherit", fontSize:12.5, fontWeight:600, boxShadow:t.shadowSm }}>
          {dark ? "Light" : "Dark"}
        </button>
      </div>
      <AuthPage t={t} onLogin={login} />
    </div>
  );

  const STUDENT_NAV = [
    { id:"dashboard",   label:"Dashboard",        section:"home" },
    { id:"notes",       label:"AI Notes",         section:"learn" },
    { id:"videos",      label:"AI Videos",        section:"learn" },
    { id:"audio",       label:"Audio Overview",   section:"learn" },
    { id:"coding",      label:"Coding Lab",       section:"practice" },
    { id:"competitive", label:"Exam Prep",        section:"practice" },
    { id:"schoolexam",  label:"School Exams",     section:"practice" },
    { id:"pomodoro",    label:"Focus Timer",      section:"practice" },
    { id:"doubt",       label:"Doubt Solver",     section:"practice" },
    { id:"upload",      label:"Upload & Generate",section:"tools" },
    { id:"diagrams",    label:"Diagrams",         section:"tools" },
    { id:"robotics",    label:"Robotics & AI",    section:"tools" },
    { id:"mistakes",    label:"Mistake Detection",section:"tools" },
    { id:"notebook",    label:"My Notebook",      section:"personal" },
    { id:"myclassrooms",label:"My Classrooms",    section:"personal" },
  ];
  const TEACHER_NAV = [
    { id:"dashboard",   label:"Dashboard",        section:"home" },
    { id:"teacher",     label:"Teacher Portal",   section:"teach" },
    { id:"upload",      label:"Upload & Generate",section:"teach" },
    { id:"notebook",    label:"Resource Notebook",section:"personal" },
    { id:"diagrams",    label:"Diagrams",         section:"tools" },
    { id:"coding",      label:"Coding Lab",       section:"tools" },
  ];

  const navItems = isStudent ? STUDENT_NAV : TEACHER_NAV;
  const NAV_SECTIONS = {
    home:     "Overview",
    learn:    "Learn",
    practice: "Practice",
    tools:    "Tools",
    teach:    "Teaching",
    personal: "Library",
  };

  const pageComponents = {
    dashboard:    Dashboard,    classroom: Classroom,
    notes:        Notes,        videos:    Videos,
    audio:        AudioOverview,upload:    UploadGenerate,
    mistakes:     Mistakes,     doubt:     VoiceDoubt,
    robotics:     Robotics,     diagrams:  DiagramGenerator,
    notebook:     Notebook,     myclassrooms: MyClassrooms,
    teacher:      TeacherPortal,coding:    CodingLab,
    competitive:  CompetitiveExam,
    schoolexam:   SchoolExam,
    pomodoro:     PomodoroTimer,
  };
  const PageComp = pageComponents[page] || Dashboard;

  const currentLabel = navItems.find(n => n.id === page)?.label || (page === "profile" ? "Profile" : "Dashboard");

  // Sidebar collapse state is declared at top of component
  const sidebarW = sidebarCollapsed ? 64 : 244;

  // Group nav items by section
  const sectionOrder = isStudent
    ? ["home","learn","practice","tools","personal"]
    : ["home","teach","tools","personal"];
  const groupedNav = sectionOrder.map(sec => ({
    sec, label: NAV_SECTIONS[sec],
    items: navItems.filter(n => n.section === sec)
  })).filter(g => g.items.length > 0);

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:t.bg, fontFamily:"'Inter',system-ui,-apple-system,sans-serif", color:t.t1, transition:"background 0.2s" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300;0,14..32,400;0,14..32,500;0,14..32,600;0,14..32,700;0,14..32,800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}

        /* Scrollbar */
        ::-webkit-scrollbar{width:4px;height:4px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:${t.t3};border-radius:4px}
        ::-webkit-scrollbar-thumb:hover{background:${t.t2}}
        *{scrollbar-width:thin;scrollbar-color:${t.t3} transparent}

        /* Form elements */
        input,select,textarea{font-family:inherit;-webkit-appearance:none}
        input:focus,select:focus,textarea:focus{
          border-color:${t.accent} !important;
          box-shadow:0 0 0 3px ${t.accent}18 !important;
          outline:none !important
        }
        ::placeholder{color:${t.t3}}

        /* Animations */
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes dotPulse{from{opacity:0.25;transform:scale(0.65)}to{opacity:1;transform:scale(1.1)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}

        /* Auth page panels */
        .auth-left{display:flex!important}
        .auth-mobile-logo{display:none!important}
        @media(max-width:720px){
          .auth-left{display:none!important}
          .auth-mobile-logo{display:block!important}
        }

        /* Sidebar nav items */
        .sni{
          display:flex;align-items:center;gap:9px;padding:6px 10px;
          border-radius:7px;border:none;cursor:pointer;
          font-family:inherit;font-size:13px;text-align:left;
          transition:background 0.12s,color 0.12s;
          width:100%;background:transparent;white-space:nowrap;overflow:hidden;
          color:${t.t2};font-weight:400;
        }
        .sni:hover{background:${t.accent}0B;color:${t.t1}}
        .sni.on{background:${t.accent}12;color:${t.accent};font-weight:600}
        .sni.on svg{opacity:1!important}
        .sni.collapsed{justify-content:center;padding:8px;gap:0}

        /* Bottom nav — mobile */
        .ehnav{
          position:fixed;bottom:0;left:0;right:0;height:56px;
          background:${t.nav};border-top:1px solid ${t.border};
          display:flex;align-items:stretch;z-index:40;
          overflow-x:auto;overflow-y:hidden;scrollbar-width:none;
          backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
        }
        .ehnav::-webkit-scrollbar{display:none}
        .ehni{
          flex:0 0 auto;min-width:60px;display:flex;flex-direction:column;
          align-items:center;justify-content:center;gap:2px;padding:5px 8px;
          border:none;background:transparent;cursor:pointer;font-family:inherit;
          font-size:9px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;
          transition:all 0.14s;color:${t.t2};white-space:nowrap
        }
        .ehni.on{color:${t.accent}}
        .ehni:hover:not(.on){color:${t.t1}}
        .ehni-dot{width:3px;height:3px;border-radius:50%;background:${t.accent};margin-top:1px;display:none}
        .ehni.on .ehni-dot{display:block}

        /* Topbar */
        .eh-topbar{
          position:sticky;top:0;z-index:10;
          background:${t.dark ? "rgba(9,9,11,0.88)" : "rgba(254,254,254,0.88)"};
          backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
          border-bottom:1px solid ${t.border};
          padding:0 28px;height:50px;
          display:flex;align-items:center;justify-content:space-between;
          flex-shrink:0;
        }
      `}</style>

      {/* ── SIDEBAR ── */}
      {!isNarrow && (
        <div style={{
          width: sidebarW, flexShrink:0,
          background: t.nav,
          borderRight: `1px solid ${t.border}`,
          display:"flex", flexDirection:"column",
          position:"sticky", top:0, height:"100vh",
          zIndex:20,
          transition: "width 0.2s cubic-bezier(0.4,0,0.2,1)",
          overflow:"hidden",
          boxShadow: t.dark ? "1px 0 0 rgba(255,255,255,0.04)" : "1px 0 0 rgba(0,0,0,0.03)",
        }}>
          {/* Logo + collapse toggle */}
          <div style={{ padding: sidebarCollapsed ? "16px 0" : "16px 14px", borderBottom:`1px solid ${t.border}`, display:"flex", alignItems:"center", justifyContent: sidebarCollapsed?"center":"space-between", flexShrink:0 }}>
            {!sidebarCollapsed && (
              <div style={{ display:"flex", alignItems:"center", gap:9 }}>
                <div style={{ width:28, height:28, borderRadius:7, background:t.accent, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, color:"#fff", fontSize:13, flexShrink:0, letterSpacing:"-0.03em" }}>E</div>
                <div style={{ lineHeight:1 }}>
                  <div style={{ fontWeight:700, fontSize:14, color:t.t1, letterSpacing:"-0.025em" }}>EdHub</div>
                  <div style={{ fontWeight:400, fontSize:10.5, color:t.t2, marginTop:2 }}>AI Platform</div>
                </div>
              </div>
            )}
            {sidebarCollapsed && (
              <div style={{ width:28, height:28, borderRadius:7, background:t.accent, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, color:"#fff", fontSize:13 }}>E</div>
            )}
            <button onClick={toggleSidebar} title={sidebarCollapsed?"Expand sidebar":"Collapse sidebar"}
              style={{ width:24, height:24, borderRadius:6, border:`1px solid ${t.border}`, background:t.inp, color:t.t3, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:11, transition:"all 0.13s", lineHeight:1 }}
              onMouseEnter={e=>{ e.currentTarget.style.color=t.t1; e.currentTarget.style.borderColor=t.borderM; }}
              onMouseLeave={e=>{ e.currentTarget.style.color=t.t3; e.currentTarget.style.borderColor=t.border; }}
            >
              {sidebarCollapsed ? "›" : "‹"}
            </button>
          </div>

          {/* Nav */}
          <nav style={{ flex:1, padding: sidebarCollapsed?"10px 8px":"10px 8px", overflowY:"auto", display:"flex", flexDirection:"column", gap:sidebarCollapsed?4:0 }}>
            {sidebarCollapsed ? (
              /* Icon-only rail */
              <>
                <button onClick={() => setPage("dashboard")} className={`sni collapsed${page==="dashboard"?" on":""}`} title="Dashboard">
                  {NAV_ICONS.dashboard}
                </button>
                {navItems.filter(n=>n.id!=="dashboard").map(item => (
                  <button key={item.id} onClick={() => setPage(item.id)} className={`sni collapsed${page===item.id?" on":""}`} title={item.label}>
                    {NAV_ICONS[item.id] || NAV_ICONS.notes}
                  </button>
                ))}
                <div style={{ flex:1 }} />
                <button onClick={() => setPage("profile")} className={`sni collapsed${page==="profile"?" on":""}`} title="Profile">
                  {NAV_ICONS.profile}
                </button>
              </>
            ) : (
              /* Full nav with section groups */
              groupedNav.map((group, gi) => (
                <div key={group.sec} style={{ marginBottom:4 }}>
                  <div style={{ padding:"8px 10px 4px", color:t.t3, fontSize:10, fontWeight:700, letterSpacing:"0.09em", textTransform:"uppercase" }}>
                    {group.label}
                  </div>
                  {group.items.map(item => (
                    <button key={item.id} onClick={() => setPage(item.id)} className={`sni${page===item.id?" on":""}`}
                      style={{ color: page===item.id ? t.accent : t.t2, fontWeight: page===item.id ? 600 : 400 }}>
                      <span style={{ flexShrink:0, opacity:0.8, display:"flex" }}>{NAV_ICONS[item.id] || NAV_ICONS.notes}</span>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{item.label}</span>
                      {item.id==="competitive" && competitiveMode && <span style={{ marginLeft:"auto", width:6, height:6, borderRadius:"50%", background:"#EF4444", flexShrink:0 }} />}
                    </button>
                  ))}
                </div>
              ))
            )}
          </nav>

          {/* Sidebar footer */}
          {!sidebarCollapsed && (
            <div style={{ padding:"10px 8px 14px", borderTop:`1px solid ${t.border}`, display:"flex", flexDirection:"column", gap:1, flexShrink:0 }}>
              {/* Competitive mode */}
              {isStudent && (
                <button onClick={toggleCM} style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"7px 10px", borderRadius:7, border:`1px solid ${competitiveMode?"#DC354526":t.border}`, cursor:"pointer", fontFamily:"inherit", background: competitiveMode?"#DC35450A":"transparent", color: competitiveMode?"#DC3545":t.t2, fontSize:11.5, fontWeight:600, transition:"all 0.15s", marginBottom:1 }}>
                  <span style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <span style={{ fontSize:10 }}>🏆</span>
                    <span style={{ letterSpacing:"0.01em" }}>{competitiveMode?"Exam Mode: ON":"Exam Mode"}</span>
                  </span>
                  <div style={{ width:26, height:14, borderRadius:7, background:competitiveMode?"#DC3545":t.t3, position:"relative", transition:"background 0.22s", flexShrink:0 }}>
                    <div style={{ position:"absolute", top:2, left:competitiveMode?12:2, width:10, height:10, borderRadius:"50%", background:"#fff", transition:"left 0.22s", boxShadow:"0 1px 2px rgba(0,0,0,0.2)" }} />
                  </div>
                </button>
              )}
              {/* Theme toggle */}
              <button onClick={toggleTheme} style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"7px 10px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"inherit", background:"transparent", color:t.t2, fontSize:11.5, fontWeight:500, transition:"background 0.13s", marginBottom:4 }}
                onMouseEnter={e=>e.currentTarget.style.background=t.inp}
                onMouseLeave={e=>e.currentTarget.style.background="transparent"}
              >
                <span>{dark ? "☀ Light Mode" : "◑ Dark Mode"}</span>
                <div style={{ width:26, height:14, borderRadius:7, background:dark?t.t3:t.accent, position:"relative", transition:"background 0.22s", flexShrink:0 }}>
                  <div style={{ position:"absolute", top:2, left:dark?2:12, width:10, height:10, borderRadius:"50%", background:"#fff", transition:"left 0.22s", boxShadow:"0 1px 2px rgba(0,0,0,0.2)" }} />
                </div>
              </button>
              {/* Divider */}
              <div style={{ height:1, background:t.border, margin:"2px 0 6px" }} />
              {/* Profile */}
              <button onClick={() => setPage("profile")} style={{ width:"100%", display:"flex", alignItems:"center", gap:9, padding:"7px 10px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"inherit", background: page==="profile"?t.accent+"10":"transparent", color: page==="profile"?t.accent:t.t2, fontSize:12, fontWeight:500, textAlign:"left", transition:"background 0.13s" }}
                onMouseEnter={e=>{ if(page!=="profile"){ e.currentTarget.style.background=t.inp; } }}
                onMouseLeave={e=>{ if(page!=="profile"){ e.currentTarget.style.background="transparent"; } }}
              >
                <div style={{ width:24, height:24, borderRadius:"50%", background: t.accent+"1A", border:`1px solid ${t.accent}28`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, color:t.accent, fontSize:11, flexShrink:0 }}>{user.name?.[0]?.toUpperCase()}</div>
                <div style={{ overflow:"hidden", flex:1 }}>
                  <div style={{ whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", fontSize:12.5, fontWeight:600, color:t.t1 }}>{user.name.split(" ")[0]}</div>
                  <div style={{ fontSize:10.5, color:t.t2, marginTop:1 }}>{isStudent ? `Grade ${user.grade}` : "Teacher"}</div>
                </div>
              </button>
              <button onClick={logout} style={{ width:"100%", padding:"5px 10px", borderRadius:7, border:"none", cursor:"pointer", fontFamily:"inherit", background:"transparent", color:t.t3, fontSize:11.5, textAlign:"left", transition:"color 0.13s" }}
                onMouseEnter={e=>e.currentTarget.style.color=t.t2}
                onMouseLeave={e=>e.currentTarget.style.color=t.t3}
              >Sign out</button>
            </div>
          )}
          {/* Collapsed footer */}
          {sidebarCollapsed && (
            <div style={{ padding:"8px", borderTop:`1px solid ${t.border}`, display:"flex", flexDirection:"column", gap:6, alignItems:"center" }}>
              <button onClick={toggleTheme} title={dark?"Light Mode":"Dark Mode"}
                style={{ width:32, height:32, borderRadius:8, border:`1px solid ${t.border}`, background:t.inp, color:t.t2, cursor:"pointer", fontSize:13, display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.13s" }}
                onMouseEnter={e=>{ e.currentTarget.style.background=t.bg2; e.currentTarget.style.color=t.t1; }}
                onMouseLeave={e=>{ e.currentTarget.style.background=t.inp; e.currentTarget.style.color=t.t2; }}
              >{dark?"☀":"◑"}</button>
              <button onClick={() => setPage("profile")} title="Profile"
                style={{ width:32, height:32, borderRadius:"50%", background:t.accent+"18", border:`1px solid ${t.accent}25`, color:t.accent, cursor:"pointer", fontWeight:700, fontSize:12, display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.13s" }}
                onMouseEnter={e=>e.currentTarget.style.background=t.accent+"28"}
                onMouseLeave={e=>e.currentTarget.style.background=t.accent+"18"}
              >{user.name?.[0]?.toUpperCase()}</button>
            </div>
          )}
        </div>
      )}

      {/* ── MAIN CONTENT ── */}
      <div style={{ flex:1, overflowY:"auto", minWidth:0, display:"flex", flexDirection:"column", position:"relative" }}>

        {/* Top header bar */}
        {!isNarrow && (
          <div className="eh-topbar">
            <div style={{ display:"flex", alignItems:"center", gap:7 }}>
              <span style={{ color:t.t3, fontSize:12.5 }}>
                {isStudent ? "Student" : "Teacher"}
              </span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={t.t3} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              <span style={{ color:t.t1, fontSize:13, fontWeight:600 }}>{currentLabel}</span>
              {competitiveMode && isStudent && (
                <span style={{ marginLeft:4, padding:"2px 7px", borderRadius:4, background:"#DC354514", border:"1px solid #DC354526", color:"#DC3545", fontSize:10, fontWeight:700, letterSpacing:"0.05em" }}>EXAM MODE</span>
              )}
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <span style={{ fontSize:12, color:t.t2, fontWeight:500 }}>Grade {user.grade}</span>
              <div style={{ width:1, height:14, background:t.border }} />
              <button onClick={() => setPage("profile")} style={{ width:28, height:28, borderRadius:"50%", background:t.accent+"18", border:`1px solid ${t.accent}25`, color:t.accent, cursor:"pointer", fontWeight:700, fontSize:12, display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.14s" }}
                onMouseEnter={e=>e.currentTarget.style.background=t.accent+"28"}
                onMouseLeave={e=>e.currentTarget.style.background=t.accent+"18"}
              >
                {user.name?.[0]?.toUpperCase()}
              </button>
            </div>
          </div>
        )}

        {/* Page content */}
        <div style={{ flex:1, padding: isNarrow ? "20px 16px" : "32px 36px", paddingBottom: isNarrow?72:36 }}>
          <div style={{ maxWidth:1040, margin:"0 auto", width:"100%", animation:"fadeUp 0.18s ease" }} key={page}>
            {page === "profile"
              ? <ProfilePage t={t} user={user} onUpdate={updateUser} onBack={() => setPage("dashboard")} />
              : <PageComp t={t} user={user} setPage={setPage} onUpdateUser={updateUser} competitiveMode={competitiveMode} />
            }
          </div>
        </div>

        {/* Footer */}
        <div style={{ borderTop:`1px solid ${t.border}`, padding:"14px 36px", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8, flexShrink:0 }}>
          <p style={{ color:t.t2, fontSize:11, margin:0, lineHeight:1.5 }}>EdHub AI may make mistakes — always verify important information.</p>
          <p style={{ color:t.t2, fontSize:11, margin:0 }}>© BoltForge Systems</p>
        </div>
      </div>

      {/* ── BOTTOM NAV (mobile) ── */}
      {isNarrow && (
        <nav className="ehnav">
          {navItems.map(item => (
            <button key={item.id} className={`ehni${page===item.id?" on":""}`} onClick={() => setPage(item.id)}>
              <span style={{ lineHeight:1, display:"flex" }}>{NAV_ICONS[item.id] || NAV_ICONS.notes}</span>
              <span style={{ maxWidth:60, overflow:"hidden", textOverflow:"ellipsis" }}>{item.label.split(" ")[0]}</span>
              <div className="ehni-dot" />
            </button>
          ))}
          <button className={`ehni${page==="profile"?" on":""}`} onClick={() => setPage("profile")}>
            <span style={{ lineHeight:1, display:"flex" }}>{NAV_ICONS.profile}</span>
            <span>Profile</span>
            <div className="ehni-dot" />
          </button>
        </nav>
      )}
    </div>
  );
}
