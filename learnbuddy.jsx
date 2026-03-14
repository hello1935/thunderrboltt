import { useState, useRef, useEffect } from "react";

const COLORS = {
  navy: "#0B1437",
  navyLight: "#132050",
  navyCard: "#1A2B5F",
  accent: "#F59E0B",
  accentLight: "#FCD34D",
  teal: "#06B6D4",
  tealDark: "#0891B2",
  green: "#10B981",
  purple: "#8B5CF6",
  pink: "#EC4899",
  cream: "#FFF8F0",
  text: "#E2E8F0",
  muted: "#94A3B8",
  border: "rgba(255,255,255,0.08)",
};

const navItems = [
  { id: "dashboard", icon: "⊞", label: "Dashboard" },
  { id: "classroom", icon: "🎙", label: "Live Capture" },
  { id: "notes", icon: "📄", label: "AI Notes" },
  { id: "videos", icon: "🎬", label: "AI Videos" },
  { id: "mistakes", icon: "🔍", label: "Mistake Detect" },
  { id: "doubt", icon: "🎤", label: "Voice Doubt" },
  { id: "robotics", icon: "🤖", label: "Robotics & AI" },
  { id: "teacher", icon: "👩‍🏫", label: "Teacher Hub" },
];

const subjects = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "Robotics"];

function GlowOrb({ x, y, color, size = 300 }) {
  return (
    <div style={{
      position: "absolute", left: x, top: y, width: size, height: size,
      borderRadius: "50%", background: color, filter: "blur(80px)",
      opacity: 0.15, pointerEvents: "none", zIndex: 0,
    }} />
  );
}

function Card({ children, style = {}, glow }) {
  return (
    <div style={{
      background: "rgba(19,32,80,0.7)",
      border: `1px solid ${COLORS.border}`,
      borderRadius: 16,
      padding: 24,
      backdropFilter: "blur(12px)",
      boxShadow: glow ? `0 0 30px ${glow}30` : "0 4px 24px rgba(0,0,0,0.3)",
      position: "relative",
      overflow: "hidden",
      ...style,
    }}>
      {children}
    </div>
  );
}

function Badge({ children, color = COLORS.accent }) {
  return (
    <span style={{
      background: color + "22", color, border: `1px solid ${color}44`,
      borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 700,
      letterSpacing: 0.5, textTransform: "uppercase",
    }}>{children}</span>
  );
}

function PulseButton({ children, onClick, style = {}, variant = "primary" }) {
  const [pressed, setPressed] = useState(false);
  const base = variant === "primary"
    ? { background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentLight})`, color: COLORS.navy }
    : variant === "teal"
    ? { background: `linear-gradient(135deg, ${COLORS.teal}, #22D3EE)`, color: COLORS.navy }
    : { background: "rgba(255,255,255,0.08)", color: COLORS.text, border: `1px solid ${COLORS.border}` };
  return (
    <button onClick={onClick}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      style={{
        ...base, borderRadius: 12, padding: "11px 22px",
        fontWeight: 700, fontSize: 14, cursor: "pointer",
        border: "none", transition: "all 0.15s",
        transform: pressed ? "scale(0.97)" : "scale(1)",
        fontFamily: "inherit", ...style,
      }}>
      {children}
    </button>
  );
}

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
function Dashboard({ setPage }) {
  const stats = [
    { label: "Classes Recorded", value: "48", icon: "🎙", color: COLORS.teal },
    { label: "Notes Generated", value: "127", icon: "📄", color: COLORS.accent },
    { label: "Videos Created", value: "23", icon: "🎬", color: COLORS.purple },
    { label: "Doubts Solved", value: "312", icon: "✅", color: COLORS.green },
  ];
  const recent = [
    { subject: "Physics", topic: "Laws of Motion", time: "2h ago", type: "notes" },
    { subject: "Chemistry", topic: "Periodic Table", time: "5h ago", type: "video" },
    { subject: "Robotics", topic: "Ultrasonic Sensor", time: "1d ago", type: "robotics" },
    { subject: "Biology", topic: "Cell Division", time: "2d ago", type: "notes" },
  ];
  return (
    <div>
      <div style={{ marginBottom: 32 }}>
        <p style={{ color: COLORS.teal, fontWeight: 700, marginBottom: 4, fontSize: 13, letterSpacing: 1, textTransform: "uppercase" }}>Welcome Back 👋</p>
        <h1 style={{ fontSize: 34, fontWeight: 900, color: "#fff", margin: 0, lineHeight: 1.1 }}>
          Your Learning <span style={{ color: COLORS.accent }}>Dashboard</span>
        </h1>
        <p style={{ color: COLORS.muted, marginTop: 8, fontSize: 15 }}>Everything you need to learn smarter, faster, deeper.</p>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16, marginBottom: 28 }}>
        {stats.map(s => (
          <Card key={s.label} glow={s.color}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
            <div style={{ fontSize: 36, fontWeight: 900, color: s.color }}>{s.value}</div>
            <div style={{ color: COLORS.muted, fontSize: 13, marginTop: 2 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Feature tiles */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16, marginBottom: 28 }}>
        {[
          { id: "classroom", icon: "🎙", title: "Live Classroom Capture", desc: "Record, transcribe & store your class lectures instantly.", color: COLORS.teal },
          { id: "notes", icon: "📄", title: "AI Note Generator", desc: "Beautiful, exam-ready PDF notes from transcripts or PDFs.", color: COLORS.accent },
          { id: "videos", icon: "🎬", title: "AI Explainer Videos", desc: "Turn your notes into real step-by-step explainer videos.", color: COLORS.purple },
          { id: "robotics", icon: "🤖", title: "Robotics & AI Hub", desc: "Arduino help, sensor tutorials, project ideas & troubleshooting.", color: COLORS.green },
          { id: "mistakes", icon: "🔍", title: "Mistake Detection", desc: "AI finds conceptual errors in your answers — with kind guidance.", color: COLORS.pink },
          { id: "doubt", icon: "🎤", title: "Voice Doubt Solver", desc: "Speak your question, get a calm voice explanation instantly.", color: "#F97316" },
        ].map(f => (
          <Card key={f.id} style={{ cursor: "pointer" }} glow={f.color}>
            <div onClick={() => setPage(f.id)} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>{f.icon}</div>
              <div style={{ fontWeight: 800, fontSize: 17, color: "#fff", marginBottom: 6 }}>{f.title}</div>
              <div style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.6, flex: 1 }}>{f.desc}</div>
              <div style={{ marginTop: 16 }}>
                <PulseButton variant={f.color === COLORS.teal ? "teal" : "primary"} onClick={() => setPage(f.id)}
                  style={{ background: f.color + "22", color: f.color, border: `1px solid ${f.color}44`, fontSize: 13, padding: "8px 16px" }}>
                  Open →
                </PulseButton>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <Card>
        <div style={{ fontWeight: 800, color: "#fff", fontSize: 17, marginBottom: 16 }}>📋 Recent Activity</div>
        {recent.map((r, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: 14, padding: "12px 0",
            borderBottom: i < recent.length - 1 ? `1px solid ${COLORS.border}` : "none"
          }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: COLORS.navyLight, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>
              {r.type === "notes" ? "📄" : r.type === "video" ? "🎬" : "🤖"}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>{r.topic}</div>
              <div style={{ color: COLORS.muted, fontSize: 12 }}>{r.subject}</div>
            </div>
            <div style={{ color: COLORS.muted, fontSize: 12 }}>{r.time}</div>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ─── LIVE CLASSROOM CAPTURE ──────────────────────────────────────────────────
function ClassroomCapture() {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [subject, setSubject] = useState("Physics");
  const [seconds, setSeconds] = useState(0);
  const [phase, setPhase] = useState("idle");
  const timerRef = useRef(null);

  const sampleTranscripts = [
    "Newton's first law states that an object at rest stays at rest, and an object in motion continues in motion with the same speed and in the same direction unless acted upon by an unbalanced external force. This is also known as the law of inertia...",
    "Today we discuss the structure of an atom. The nucleus contains protons with positive charge and neutrons with no charge. Electrons orbit the nucleus in shells or energy levels...",
    "The periodic table organizes elements by atomic number. Elements in the same group share similar chemical properties because they have the same number of valence electrons...",
  ];

  const toggleRecording = () => {
    if (!recording) {
      setRecording(true); setPhase("recording"); setSeconds(0);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    } else {
      clearInterval(timerRef.current); setRecording(false); setPhase("processing");
      setTimeout(() => {
        setTranscript(sampleTranscripts[Math.floor(Math.random() * sampleTranscripts.length)]);
        setPhase("done");
      }, 2000);
    }
  };

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 8 }}>🎙 Live Classroom Capture</h2>
      <p style={{ color: COLORS.muted, marginBottom: 28 }}>Record lectures, auto-transcribe speech, and organize by subject & date.</p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        <Card>
          <label style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, display: "block", marginBottom: 8 }}>SUBJECT</label>
          <select value={subject} onChange={e => setSubject(e.target.value)}
            style={{ width: "100%", background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "10px 14px", fontFamily: "inherit", fontSize: 14 }}>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
        </Card>
        <Card>
          <label style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, display: "block", marginBottom: 8 }}>DATE</label>
          <div style={{ color: "#fff", fontSize: 20, fontWeight: 800 }}>{new Date().toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric" })}</div>
        </Card>
      </div>

      <Card glow={recording ? "#EF4444" : COLORS.teal} style={{ textAlign: "center", padding: 48, marginBottom: 20 }}>
        <div style={{ fontSize: 72, fontWeight: 900, color: recording ? "#EF4444" : COLORS.teal, fontVariantNumeric: "tabular-nums", marginBottom: 8 }}>
          {fmt(seconds)}
        </div>
        <div style={{ color: COLORS.muted, marginBottom: 28, fontSize: 14 }}>
          {phase === "idle" ? "Ready to record" : phase === "recording" ? "Recording in progress..." : phase === "processing" ? "Transcribing..." : "Transcription complete ✓"}
        </div>
        {recording && (
          <div style={{ display: "flex", justifyContent: "center", gap: 4, marginBottom: 24 }}>
            {[...Array(20)].map((_, i) => (
              <div key={i} style={{
                width: 3, borderRadius: 4,
                height: 10 + Math.random() * 30,
                background: COLORS.accent,
                animation: `wave ${0.5 + Math.random()}s ease-in-out infinite alternate`,
              }} />
            ))}
          </div>
        )}
        <PulseButton onClick={toggleRecording}
          style={{ background: recording ? "linear-gradient(135deg,#EF4444,#DC2626)" : `linear-gradient(135deg,${COLORS.teal},#22D3EE)`, color: "#fff", padding: "14px 40px", fontSize: 16, borderRadius: 50 }}>
          {recording ? "⏹ Stop Recording" : "⏺ Start Recording"}
        </PulseButton>
      </Card>

      {transcript && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ fontWeight: 800, color: "#fff" }}>📝 Transcript — {subject}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Badge color={COLORS.green}>Transcribed</Badge>
              <Badge color={COLORS.teal}>AI Ready</Badge>
            </div>
          </div>
          <div style={{ color: COLORS.muted, lineHeight: 1.8, fontSize: 14 }}>{transcript}</div>
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <PulseButton variant="primary" style={{ fontSize: 13 }}>📄 Generate Notes</PulseButton>
            <PulseButton variant="ghost" style={{ fontSize: 13 }}>🎬 Make Video</PulseButton>
            <PulseButton variant="ghost" style={{ fontSize: 13 }}>💾 Save Transcript</PulseButton>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── AI NOTES ───────────────────────────────────────────────────────────────
function AINotesGenerator() {
  const [source, setSource] = useState("transcript");
  const [topic, setTopic] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);

  const handleGenerate = () => {
    if (!topic) return;
    setGenerating(true);
    setTimeout(() => { setGenerating(false); setGenerated(true); }, 2800);
  };

  return (
    <div>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 8 }}>📄 AI Note Generator</h2>
      <p style={{ color: COLORS.muted, marginBottom: 28 }}>Generate structured, exam-ready PDF notes with diagrams, flowcharts & tables.</p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        {["transcript", "pdf"].map(s => (
          <Card key={s} style={{ cursor: "pointer", border: source === s ? `2px solid ${COLORS.accent}` : `1px solid ${COLORS.border}` }}
            glow={source === s ? COLORS.accent : undefined}>
            <div onClick={() => setSource(s)} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ fontSize: 28 }}>{s === "transcript" ? "🎙" : "📁"}</div>
              <div>
                <div style={{ color: "#fff", fontWeight: 700 }}>{s === "transcript" ? "From Transcript" : "From PDF Upload"}</div>
                <div style={{ color: COLORS.muted, fontSize: 12 }}>{s === "transcript" ? "Use latest class recording" : "Upload your own chapter PDF"}</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card style={{ marginBottom: 20 }}>
        <label style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, display: "block", marginBottom: 8 }}>TOPIC / CHAPTER NAME</label>
        <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Newton's Laws of Motion"
          style={{ width: "100%", background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "12px 14px", fontFamily: "inherit", fontSize: 15, boxSizing: "border-box" }} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginTop: 16, marginBottom: 16 }}>
          {[
            ["📊", "Include Tables"], ["📈", "Flowcharts"], ["🖼", "Diagrams"],
            ["⭐", "Exam Points"], ["💡", "Key Concepts"], ["📖", "Definitions"],
          ].map(([icon, label]) => (
            <label key={label} style={{ display: "flex", alignItems: "center", gap: 8, color: COLORS.muted, fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" defaultChecked style={{ accentColor: COLORS.accent }} />
              <span>{icon} {label}</span>
            </label>
          ))}
        </div>

        <PulseButton onClick={handleGenerate} style={{ width: "100%", padding: "13px", fontSize: 15 }}>
          {generating ? "⏳ Generating Beautiful PDF..." : "✨ Generate AI Notes PDF"}
        </PulseButton>
      </Card>

      {generating && (
        <Card style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 48, marginBottom: 16, animation: "spin 1s linear infinite", display: "inline-block" }}>⚙️</div>
          <div style={{ color: "#fff", fontWeight: 700, marginBottom: 8 }}>AI is crafting your notes…</div>
          <div style={{ color: COLORS.muted, fontSize: 13 }}>Structuring content • Adding diagrams • Formatting for exam use</div>
          <div style={{ marginTop: 20, height: 6, borderRadius: 3, background: COLORS.navyLight, overflow: "hidden" }}>
            <div style={{ height: "100%", width: "60%", background: `linear-gradient(90deg,${COLORS.accent},${COLORS.teal})`, borderRadius: 3, animation: "progress 2.8s ease-in-out forwards" }} />
          </div>
        </Card>
      )}

      {generated && !generating && (
        <Card glow={COLORS.green}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <div style={{ fontSize: 36 }}>📄</div>
            <div>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 17 }}>{topic} — AI Notes</div>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <Badge color={COLORS.green}>Ready</Badge>
                <Badge color={COLORS.teal}>Print-Ready PDF</Badge>
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 16 }}>
            {[["📝", "12 Key Concepts"], ["📊", "4 Tables"], ["🔗", "3 Flowcharts"], ["⭐", "18 Exam Points"], ["🖼", "6 Diagrams"], ["📖", "8 Definitions"]].map(([i, l]) => (
              <div key={l} style={{ background: COLORS.navyLight, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: COLORS.muted }}>
                <span style={{ marginRight: 6 }}>{i}</span>{l}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <PulseButton variant="primary" style={{ flex: 1, fontSize: 14 }}>⬇ Download PDF</PulseButton>
            <PulseButton variant="ghost" style={{ fontSize: 14 }}>🎬 Make Video</PulseButton>
            <PulseButton variant="ghost" style={{ fontSize: 14 }}>✏️ Edit Notes</PulseButton>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── AI VIDEOS ───────────────────────────────────────────────────────────────
function AIVideos() {
  const [topic, setTopic] = useState("");
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState(0);

  const steps = ["Analyzing content", "Building storyboard", "Generating visuals", "Adding narration", "Rendering video"];
  const [step, setStep] = useState(0);

  const handleGenerate = () => {
    if (!topic) return;
    setGenerating(true); setDone(false); setProgress(0); setStep(0);
    let s = 0;
    const iv = setInterval(() => {
      s++;
      setStep(Math.min(s, steps.length - 1));
      setProgress(Math.min((s / steps.length) * 100, 100));
      if (s >= steps.length) { clearInterval(iv); setGenerating(false); setDone(true); }
    }, 900);
  };

  return (
    <div>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 8 }}>🎬 AI Explainer Video Generator</h2>
      <p style={{ color: COLORS.muted, marginBottom: 28 }}>Real step-by-step explainer videos — not slideshows. Generated from your notes or PDFs.</p>

      <Card style={{ marginBottom: 20 }}>
        <label style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, display: "block", marginBottom: 8 }}>TOPIC FOR VIDEO</label>
        <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Photosynthesis Process"
          style={{ width: "100%", background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "12px 14px", fontFamily: "inherit", fontSize: 15, boxSizing: "border-box", marginBottom: 16 }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <select style={{ background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "10px 14px", fontFamily: "inherit" }}>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
          <select style={{ background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "10px 14px", fontFamily: "inherit" }}>
            <option>2–3 min (Short)</option>
            <option>5–7 min (Medium)</option>
            <option>10+ min (Full)</option>
          </select>
        </div>
        <PulseButton onClick={handleGenerate} style={{ width: "100%", padding: "13px", fontSize: 15 }}>
          🎬 Generate Explainer Video
        </PulseButton>
      </Card>

      {generating && (
        <Card style={{ marginBottom: 20 }}>
          <div style={{ fontWeight: 700, color: "#fff", marginBottom: 16 }}>⚙️ Building your video…</div>
          {steps.map((s, i) => (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700,
                background: i < step ? COLORS.green + "33" : i === step ? COLORS.accent + "33" : COLORS.navyLight,
                color: i < step ? COLORS.green : i === step ? COLORS.accent : COLORS.muted }}>
                {i < step ? "✓" : i + 1}
              </div>
              <div style={{ color: i <= step ? "#fff" : COLORS.muted, fontSize: 14 }}>{s}</div>
              {i === step && <div style={{ color: COLORS.accent, fontSize: 12 }}>In progress…</div>}
            </div>
          ))}
          <div style={{ marginTop: 16, height: 6, borderRadius: 3, background: COLORS.navyLight }}>
            <div style={{ height: "100%", width: `${progress}%`, background: `linear-gradient(90deg,${COLORS.purple},${COLORS.teal})`, borderRadius: 3, transition: "width 0.8s ease" }} />
          </div>
        </Card>
      )}

      {done && (
        <Card glow={COLORS.purple}>
          <div style={{ background: `linear-gradient(135deg,${COLORS.navyLight},${COLORS.navy})`, borderRadius: 12, aspectRatio: "16/9", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16, position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle,${COLORS.purple}22,transparent)` }} />
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 56, marginBottom: 8 }}>▶</div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 18 }}>{topic}</div>
              <div style={{ color: COLORS.muted, fontSize: 13 }}>AI Explainer Video • 3:24 min</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <PulseButton variant="primary" style={{ flex: 1 }}>▶ Watch Video</PulseButton>
            <PulseButton variant="ghost">⬇ Download</PulseButton>
            <PulseButton variant="ghost">📤 Share</PulseButton>
          </div>
        </Card>
      )}
    </div>
  );
}

// ─── MISTAKE DETECTION ───────────────────────────────────────────────────────
function MistakeDetection() {
  const [answer, setAnswer] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  const sampleResult = {
    overall: "Partially Correct",
    score: 62,
    mistakes: [
      { type: "Conceptual Error", desc: "You stated Newton's 2nd law as F = ma², but the correct form is F = ma. Acceleration is not squared.", severity: "high" },
      { type: "Logic Gap", desc: "You concluded the object stops immediately, but that violates the law of inertia — it would continue moving.", severity: "medium" },
    ],
    corrections: ["F = ma (not F = ma²)", "Objects in motion continue unless a net force acts on them", "Check your units — use Newtons (N), not kg·m"],
    praise: "Great attempt! You correctly identified that force and mass are related. That's the right direction.",
  };

  return (
    <div>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 8 }}>🔍 AI Mistake Detection</h2>
      <p style={{ color: COLORS.muted, marginBottom: 28 }}>Paste your answer below. AI detects conceptual errors, logic gaps, and step mistakes — kindly.</p>

      <Card style={{ marginBottom: 20 }}>
        <label style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, display: "block", marginBottom: 8 }}>YOUR ANSWER</label>
        <textarea value={answer} onChange={e => setAnswer(e.target.value)}
          placeholder="Paste your answer here... e.g. Newton's second law states F = ma² where F is force, m is mass and a² is squared acceleration..."
          style={{ width: "100%", minHeight: 150, background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "12px 14px", fontFamily: "inherit", fontSize: 14, resize: "vertical", boxSizing: "border-box", lineHeight: 1.7 }} />
        <PulseButton onClick={() => { if (!answer) return; setAnalyzing(true); setResult(null); setTimeout(() => { setAnalyzing(false); setResult(sampleResult); }, 2200); }}
          style={{ marginTop: 12, width: "100%", padding: "13px", fontSize: 15 }}>
          {analyzing ? "⏳ Analyzing your answer..." : "🔍 Detect Mistakes"}
        </PulseButton>
      </Card>

      {result && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16 }}>
            <Card glow={COLORS.accent}>
              <div style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, marginBottom: 4 }}>OVERALL RESULT</div>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 22 }}>{result.overall}</div>
            </Card>
            <Card glow={COLORS.teal} style={{ textAlign: "center", minWidth: 100 }}>
              <div style={{ color: COLORS.muted, fontSize: 12, fontWeight: 700, marginBottom: 4 }}>SCORE</div>
              <div style={{ fontSize: 40, fontWeight: 900, color: COLORS.teal }}>{result.score}%</div>
            </Card>
          </div>

          {result.mistakes.map((m, i) => (
            <Card key={i} glow={m.severity === "high" ? "#EF4444" : COLORS.accent}>
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <div style={{ fontSize: 22 }}>{m.severity === "high" ? "❌" : "⚠️"}</div>
                <div>
                  <div style={{ fontWeight: 700, color: m.severity === "high" ? "#EF4444" : COLORS.accent, marginBottom: 4 }}>{m.type}</div>
                  <div style={{ color: COLORS.text, fontSize: 14, lineHeight: 1.7 }}>{m.desc}</div>
                </div>
              </div>
            </Card>
          ))}

          <Card glow={COLORS.green}>
            <div style={{ fontWeight: 700, color: COLORS.green, marginBottom: 10 }}>✅ How to Fix It</div>
            {result.corrections.map((c, i) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, color: COLORS.text, fontSize: 14 }}>
                <span style={{ color: COLORS.green }}>→</span> {c}
              </div>
            ))}
          </Card>

          <Card glow={COLORS.purple} style={{ background: "rgba(139,92,246,0.1)" }}>
            <div style={{ fontSize: 20, marginBottom: 6 }}>🌟</div>
            <div style={{ color: "#fff", fontStyle: "italic", lineHeight: 1.7 }}>{result.praise}</div>
          </Card>
        </div>
      )}
    </div>
  );
}

// ─── VOICE DOUBT SOLVER ──────────────────────────────────────────────────────
function VoiceDoubt() {
  const [listening, setListening] = useState(false);
  const [typed, setTyped] = useState("");
  const [messages, setMessages] = useState([
    { role: "buddy", text: "Hi! I'm LearnBuddy 👋 You can speak your doubt or type it below. I'll explain it step by step — like a friendly teacher!" }
  ]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sampleReplies = [
    "Great question! Let me break this down step by step. First, think of it like this — everything around you has mass and occupies space, which is exactly what matter is. When two objects interact, they exert equal and opposite forces on each other...",
    "Let's start from the beginning! Photosynthesis is how plants make their own food. Imagine the leaf is like a tiny kitchen. It takes sunlight (energy), water from roots, and CO₂ from air — and converts them into glucose (food) and oxygen...",
    "Good doubt! Think of electrons as tiny planets orbiting a sun (the nucleus). Each orbit is an energy level or shell. The first shell holds 2 electrons, the second holds 8, and so on...",
  ];

  const sendMessage = () => {
    if (!typed.trim()) return;
    setMessages(m => [...m, { role: "user", text: typed }]);
    setTyped(""); setLoading(true);
    setTimeout(() => {
      setMessages(m => [...m, { role: "buddy", text: sampleReplies[Math.floor(Math.random() * sampleReplies.length)] }]);
      setLoading(false);
    }, 1800);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 160px)" }}>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 4 }}>🎤 Voice Doubt Solver</h2>
      <p style={{ color: COLORS.muted, marginBottom: 16 }}>Speak or type your doubt. LearnBuddy answers like a calm, friendly teacher.</p>

      <div style={{ flex: 1, overflowY: "auto", paddingRight: 4, marginBottom: 16 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 14 }}>
            {m.role === "buddy" && (
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg,${COLORS.teal},${COLORS.purple})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, marginRight: 10, flexShrink: 0 }}>🤖</div>
            )}
            <div style={{
              maxWidth: "78%", background: m.role === "user" ? `linear-gradient(135deg,${COLORS.teal},${COLORS.tealDark})` : "rgba(19,32,80,0.9)",
              border: `1px solid ${COLORS.border}`, borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
              padding: "12px 16px", color: "#fff", fontSize: 14, lineHeight: 1.7,
            }}>{m.text}</div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg,${COLORS.teal},${COLORS.purple})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🤖</div>
            <div style={{ display: "flex", gap: 6, padding: "12px 16px", background: "rgba(19,32,80,0.9)", borderRadius: 18, border: `1px solid ${COLORS.border}` }}>
              {[0, 1, 2].map(i => <div key={i} style={{ width: 8, height: 8, borderRadius: "50%", background: COLORS.teal, opacity: 0.6 }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <Card style={{ padding: 12 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => setListening(l => !l)}
            style={{ width: 46, height: 46, borderRadius: "50%", border: "none", background: listening ? "linear-gradient(135deg,#EF4444,#DC2626)" : `linear-gradient(135deg,${COLORS.teal},${COLORS.tealDark})`, fontSize: 18, cursor: "pointer", flexShrink: 0 }}>
            {listening ? "⏹" : "🎤"}
          </button>
          <input value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()}
            placeholder="Type your doubt here or speak..."
            style={{ flex: 1, background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "11px 14px", fontFamily: "inherit", fontSize: 14 }} />
          <PulseButton onClick={sendMessage} style={{ padding: "11px 20px" }}>Send</PulseButton>
        </div>
      </Card>
    </div>
  );
}

// ─── ROBOTICS & AI HUB ──────────────────────────────────────────────────────
function RoboticsHub() {
  const [activeTab, setActiveTab] = useState("chat");
  const [messages, setMessages] = useState([
    { role: "buddy", text: "Hey there! 👋 I'm LearnBuddy's Robotics & AI mentor. I can help you with Arduino coding, sensor wiring, robotics projects, and troubleshooting. What are you building today?" }
  ]);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const quickPrompts = [
    "How do I wire an HC-SR04 ultrasonic sensor?",
    "Help me code a line-following robot",
    "My servo motor isn't working — help!",
    "Suggest a beginner robotics project",
    "Explain how an IR sensor works",
    "Write code to blink an LED with Arduino",
  ];

  const sendToAI = async (userMsg) => {
    const newMessages = [...messages, { role: "user", text: userMsg }];
    setMessages(newMessages);
    setTyped(""); setLoading(true);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `You are LearnBuddy's Robotics & AI mentor inside an educational app. Your role:
- Be a friendly, encouraging robotics mentor for students
- Help with Arduino coding, sensor tutorials, robotics projects, troubleshooting, and basic AI concepts
- Keep responses SHORT, PRACTICAL, and HANDS-ON (avoid long theory)
- When showing code, use simple Arduino C++ with clear comments
- Use emojis sparingly to feel friendly
- Always explain things step-by-step for beginners
- If someone asks about sensors like HC-SR04, IR sensor, Bluetooth module — explain wiring + code
- For projects, give clear step-by-step build instructions
- For troubleshooting, ask diagnostic questions
- Never give unsafe or industrial-grade instructions
- Format code blocks with proper syntax
- Keep each response under 300 words unless showing code`,
          messages: newMessages.map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text })),
        }),
      });
      const data = await response.json();
      const reply = data.content?.[0]?.text || "Sorry, I couldn't process that. Please try again!";
      setMessages(m => [...m, { role: "buddy", text: reply }]);
    } catch {
      setMessages(m => [...m, { role: "buddy", text: "Oops! Connection issue. Make sure you're connected and try again. 🔧" }]);
    }
    setLoading(false);
  };

  const tabs = [
    { id: "chat", icon: "🤖", label: "AI Mentor" },
    { id: "arduino", icon: "⚡", label: "Arduino" },
    { id: "sensors", icon: "📡", label: "Sensors" },
    { id: "projects", icon: "🔧", label: "Projects" },
    { id: "troubleshoot", icon: "🔍", label: "Fix Issues" },
  ];

  const sensorCards = [
    { name: "HC-SR04 Ultrasonic", desc: "Measure distance using sound waves", range: "2cm–400cm", pins: "VCC, GND, TRIG, ECHO", icon: "📡" },
    { name: "IR Sensor", desc: "Detect objects or lines using infrared light", range: "2–30cm", pins: "VCC, GND, OUT", icon: "🔴" },
    { name: "Servo Motor (SG90)", desc: "Rotate to precise angles (0–180°)", range: "0–180°", pins: "VCC, GND, Signal", icon: "⚙️" },
    { name: "DHT11 Temp & Humidity", desc: "Measure temperature and humidity", range: "-20°C to 60°C", pins: "VCC, GND, DATA", icon: "🌡️" },
    { name: "LED", desc: "Basic light output with digital/PWM control", range: "Digital or PWM", pins: "+, −", icon: "💡" },
    { name: "Bluetooth HC-05", desc: "Add wireless serial communication", range: "Up to 10m", pins: "VCC, GND, TX, RX", icon: "📶" },
  ];

  const projects = [
    { name: "Line Following Robot", level: "Beginner", time: "3–4 hrs", icon: "🚗", desc: "Build a 2-wheel robot that follows a black line using IR sensors" },
    { name: "Obstacle Avoiding Robot", level: "Beginner", time: "2–3 hrs", icon: "🤖", desc: "Use HC-SR04 to detect and avoid obstacles automatically" },
    { name: "Smart Distance Meter", level: "Beginner", time: "1–2 hrs", icon: "📏", desc: "Display real-time distance on LCD using ultrasonic sensor" },
    { name: "Plant Watering System", level: "Intermediate", time: "4–5 hrs", icon: "🌱", desc: "Auto-water plants based on soil moisture sensor readings" },
    { name: "Bluetooth Car", level: "Intermediate", time: "4–6 hrs", icon: "🎮", desc: "Control a robot car wirelessly using your phone & HC-05" },
    { name: "Mini Arm Robot", level: "Advanced", time: "6–8 hrs", icon: "🦾", desc: "Multi-servo robotic arm with positional control via potentiometers" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 4 }}>🤖 Robotics & AI Hub</h2>
        <p style={{ color: COLORS.muted }}>Arduino help, sensor guides, project ideas, and real AI-powered mentoring.</p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, overflowX: "auto", paddingBottom: 4 }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 18px", borderRadius: 25, border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13, whiteSpace: "nowrap",
              background: activeTab === t.id ? `linear-gradient(135deg,${COLORS.green},#34D399)` : "rgba(255,255,255,0.06)",
              color: activeTab === t.id ? COLORS.navy : COLORS.muted }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* AI Chat Tab */}
      {activeTab === "chat" && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            {quickPrompts.map(p => (
              <button key={p} onClick={() => sendToAI(p)}
                style={{ background: "rgba(16,185,129,0.1)", border: `1px solid ${COLORS.green}33`, color: COLORS.green, borderRadius: 20, padding: "6px 14px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
                {p}
              </button>
            ))}
          </div>

          <div style={{ minHeight: 360, maxHeight: 480, overflowY: "auto", marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                {m.role === "buddy" && (
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg,${COLORS.green},#34D399)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, marginRight: 10, flexShrink: 0 }}>🤖</div>
                )}
                <div style={{
                  maxWidth: "80%", background: m.role === "user" ? `linear-gradient(135deg,${COLORS.teal},${COLORS.tealDark})` : "rgba(19,32,80,0.9)",
                  border: `1px solid ${COLORS.border}`, borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  padding: "12px 16px", color: "#fff", fontSize: 13, lineHeight: 1.8,
                  whiteSpace: "pre-wrap", fontFamily: m.role === "buddy" ? "inherit" : "inherit",
                }}>{m.text}</div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg,${COLORS.green},#34D399)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🤖</div>
                <div style={{ padding: "12px 18px", background: "rgba(19,32,80,0.9)", borderRadius: 18, border: `1px solid ${COLORS.border}`, display: "flex", gap: 6 }}>
                  {[0, 1, 2].map(i => <div key={i} style={{ width: 8, height: 8, borderRadius: "50%", background: COLORS.green, opacity: 0.6, animation: `pulse ${0.8 + i * 0.2}s ease-in-out infinite alternate` }} />)}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <Card style={{ padding: 12 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <input value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => e.key === "Enter" && typed.trim() && sendToAI(typed)}
                placeholder="Ask about Arduino, sensors, circuits, projects..."
                style={{ flex: 1, background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "11px 14px", fontFamily: "inherit", fontSize: 14 }} />
              <PulseButton onClick={() => typed.trim() && sendToAI(typed)} style={{ background: `linear-gradient(135deg,${COLORS.green},#34D399)`, color: COLORS.navy, padding: "11px 22px" }}>
                Send
              </PulseButton>
            </div>
          </Card>
        </div>
      )}

      {/* Arduino Tab */}
      {activeTab === "arduino" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[
            { title: "Blink LED", code: `// Blink an LED on pin 13\nvoid setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH); // LED ON\n  delay(1000);\n  digitalWrite(13, LOW);  // LED OFF\n  delay(1000);\n}` },
            { title: "Read Ultrasonic Distance", code: `// HC-SR04 Distance Sensor\nconst int TRIG = 9, ECHO = 10;\nvoid setup() {\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n  Serial.begin(9600);\n}\nvoid loop() {\n  digitalWrite(TRIG, LOW); delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH); delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  long dur = pulseIn(ECHO, HIGH);\n  float dist = dur * 0.034 / 2;\n  Serial.println(dist);\n  delay(500);\n}` },
          ].map(ex => (
            <Card key={ex.title}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: COLORS.accent }}>⚡ {ex.title}</div>
                <PulseButton variant="ghost" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => sendToAI(`Explain this Arduino code:\n${ex.code}`)}>
                  Explain with AI
                </PulseButton>
              </div>
              <pre style={{ background: COLORS.navy, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 16, color: "#7DD3FC", fontSize: 12, overflowX: "auto", margin: 0, lineHeight: 1.6 }}>
                {ex.code}
              </pre>
            </Card>
          ))}
          <Card>
            <div style={{ fontWeight: 700, color: "#fff", marginBottom: 10 }}>💬 Ask AI to Write Arduino Code</div>
            <input placeholder="e.g. Write code to move a servo motor from 0° to 180°..."
              onKeyDown={e => e.key === "Enter" && e.target.value && (sendToAI(e.target.value), setActiveTab("chat"))}
              style={{ width: "100%", background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "11px 14px", fontFamily: "inherit", fontSize: 14, boxSizing: "border-box" }} />
          </Card>
        </div>
      )}

      {/* Sensors Tab */}
      {activeTab === "sensors" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16 }}>
          {sensorCards.map(s => (
            <Card key={s.name} style={{ cursor: "pointer" }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>{s.icon}</div>
              <div style={{ fontWeight: 800, color: "#fff", fontSize: 15, marginBottom: 6 }}>{s.name}</div>
              <div style={{ color: COLORS.muted, fontSize: 13, marginBottom: 12 }}>{s.desc}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <div><span style={{ color: COLORS.teal, fontWeight: 700 }}>Range:</span> <span style={{ color: COLORS.muted }}>{s.range}</span></div>
                <div><span style={{ color: COLORS.accent, fontWeight: 700 }}>Pins:</span> <span style={{ color: COLORS.muted }}>{s.pins}</span></div>
              </div>
              <PulseButton onClick={() => { sendToAI(`Explain how to use ${s.name} with Arduino — wiring and code`); setActiveTab("chat"); }}
                style={{ marginTop: 14, width: "100%", background: COLORS.green + "22", color: COLORS.green, border: `1px solid ${COLORS.green}44`, fontSize: 13, padding: "8px" }}>
                🤖 Ask AI About This
              </PulseButton>
            </Card>
          ))}
        </div>
      )}

      {/* Projects Tab */}
      {activeTab === "projects" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 16 }}>
          {projects.map(p => (
            <Card key={p.name}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div style={{ fontSize: 32 }}>{p.icon}</div>
                <Badge color={p.level === "Beginner" ? COLORS.green : p.level === "Intermediate" ? COLORS.accent : COLORS.purple}>{p.level}</Badge>
              </div>
              <div style={{ fontWeight: 800, color: "#fff", fontSize: 16, marginBottom: 6 }}>{p.name}</div>
              <div style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>{p.desc}</div>
              <div style={{ color: COLORS.teal, fontSize: 12, fontWeight: 700, marginBottom: 14 }}>⏱ {p.time}</div>
              <PulseButton onClick={() => { sendToAI(`Give me step-by-step instructions to build: ${p.name}`); setActiveTab("chat"); }}
                style={{ width: "100%", background: COLORS.green + "22", color: COLORS.green, border: `1px solid ${COLORS.green}44`, fontSize: 13, padding: "9px" }}>
                🔧 Get Instructions
              </PulseButton>
            </Card>
          ))}
        </div>
      )}

      {/* Troubleshoot Tab */}
      {activeTab === "troubleshoot" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 800, color: "#fff", fontSize: 17, marginBottom: 8 }}>🔍 What's your problem?</div>
            <div style={{ color: COLORS.muted, fontSize: 14, marginBottom: 16 }}>Describe the issue — AI will ask diagnostic questions and help you fix it.</div>
            <textarea placeholder="e.g. My servo motor keeps jittering and won't stay still..."
              style={{ width: "100%", minHeight: 100, background: COLORS.navyLight, color: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "12px 14px", fontFamily: "inherit", fontSize: 14, resize: "vertical", boxSizing: "border-box" }} />
            <PulseButton style={{ marginTop: 10, width: "100%", background: `linear-gradient(135deg,${COLORS.green},#34D399)`, color: COLORS.navy, padding: "12px", fontSize: 15 }}
              onClick={e => { const ta = e.target.closest(".card")?.querySelector("textarea") || document.querySelector("textarea"); if (ta?.value) { sendToAI(`I have this robotics/Arduino issue: ${ta.value}`); setActiveTab("chat"); } }}>
              🔍 Diagnose My Problem
            </PulseButton>
          </Card>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
            {[
              ["Motor not running", "Check power supply and motor driver wiring"],
              ["Sensor not reading", "Verify VCC/GND connections and library install"],
              ["Code not uploading", "Check COM port and board selection in Arduino IDE"],
              ["LED not blinking", "Check pin mode and resistor value (220Ω)"],
            ].map(([title, hint]) => (
              <Card key={title} style={{ cursor: "pointer" }} onClick={() => { sendToAI(`Help me fix: ${title}`); setActiveTab("chat"); }}>
                <div style={{ color: "#EF4444", fontWeight: 700, marginBottom: 4, fontSize: 14 }}>⚠️ {title}</div>
                <div style={{ color: COLORS.muted, fontSize: 13 }}>{hint}</div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── TEACHER HUB ─────────────────────────────────────────────────────────────
function TeacherHub() {
  const analytics = [
    { topic: "Newton's Laws", clarity: 87, students: 34 },
    { topic: "Cell Division", clarity: 62, students: 28 },
    { topic: "Chemical Bonds", clarity: 74, students: 31 },
    { topic: "Trigonometry", clarity: 55, students: 29 },
  ];
  return (
    <div>
      <h2 style={{ fontSize: 28, fontWeight: 900, color: "#fff", marginBottom: 8 }}>👩‍🏫 Teacher Hub</h2>
      <p style={{ color: COLORS.muted, marginBottom: 28 }}>Class summaries, student analytics, editable AI notes, and engagement trends.</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16, marginBottom: 24 }}>
        {[
          ["👥", "Total Students", "127", COLORS.teal],
          ["📋", "Classes This Week", "12", COLORS.accent],
          ["🎯", "Avg Clarity Score", "71%", COLORS.green],
          ["❓", "Doubts Resolved", "89", COLORS.purple],
        ].map(([icon, label, value, color]) => (
          <Card key={label} glow={color}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{icon}</div>
            <div style={{ fontSize: 32, fontWeight: 900, color }}>{value}</div>
            <div style={{ color: COLORS.muted, fontSize: 13 }}>{label}</div>
          </Card>
        ))}
      </div>

      <Card style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 800, color: "#fff", fontSize: 17, marginBottom: 16 }}>📊 Topic Clarity Analytics</div>
        {analytics.map(a => (
          <div key={a.topic} style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{a.topic}</span>
              <span style={{ color: a.clarity > 75 ? COLORS.green : a.clarity > 60 ? COLORS.accent : "#EF4444", fontWeight: 700 }}>{a.clarity}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: COLORS.navyLight }}>
              <div style={{ height: "100%", width: `${a.clarity}%`, borderRadius: 4, background: a.clarity > 75 ? `linear-gradient(90deg,${COLORS.green},#34D399)` : a.clarity > 60 ? `linear-gradient(90deg,${COLORS.accent},${COLORS.accentLight})` : "linear-gradient(90deg,#EF4444,#F87171)", transition: "width 1s ease" }} />
            </div>
            <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 4 }}>{a.students} students • Common mistakes flagged</div>
          </div>
        ))}
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card>
          <div style={{ fontWeight: 800, color: "#fff", marginBottom: 14 }}>📝 Latest AI Summary</div>
          <Badge color={COLORS.accent}>Physics · Today</Badge>
          <div style={{ color: COLORS.muted, fontSize: 13, lineHeight: 1.8, marginTop: 10 }}>
            Class covered Newton's 3 laws with examples. Key focus: law of inertia, F=ma formula, action-reaction pairs. 8 students showed confusion around the 2nd law. Suggested: 2 more examples needed.
          </div>
          <PulseButton style={{ marginTop: 14, fontSize: 13, padding: "8px 16px" }}>✏️ Edit Summary</PulseButton>
        </Card>
        <Card>
          <div style={{ fontWeight: 800, color: "#fff", marginBottom: 14 }}>🔥 Common Mistakes This Week</div>
          {["Confusing velocity with speed", "Forgetting direction in vectors", "Misapplying F=ma formula", "Squaring acceleration incorrectly"].map((m, i) => (
            <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, fontSize: 13 }}>
              <span style={{ color: "#EF4444" }}>#{i + 1}</span>
              <span style={{ color: COLORS.muted }}>{m}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function LearnBuddy() {
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const pages = { dashboard: Dashboard, classroom: ClassroomCapture, notes: AINotesGenerator, videos: AIVideos, mistakes: MistakeDetection, doubt: VoiceDoubt, robotics: RoboticsHub, teacher: TeacherHub };
  const PageComponent = pages[page] || Dashboard;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: COLORS.navy, fontFamily: "'Outfit', 'DM Sans', system-ui, sans-serif", color: COLORS.text, position: "relative", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 3px; }
        input:focus, textarea:focus, select:focus { outline: 2px solid ${COLORS.teal}55; outline-offset: 1px; }
        @keyframes wave { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes progress { from { width: 0%; } to { width: 95%; } }
        @keyframes pulse { from { opacity: 0.3; transform: scale(0.8); } to { opacity: 1; transform: scale(1.2); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .page-content { animation: fadeIn 0.3s ease; }
      `}</style>

      {/* Background orbs */}
      <GlowOrb x="-100px" y="-100px" color={COLORS.teal} size={400} />
      <GlowOrb x="60%" y="30%" color={COLORS.purple} size={350} />
      <GlowOrb x="80%" y="80%" color={COLORS.accent} size={300} />

      {/* Sidebar */}
      <div style={{
        width: sidebarOpen ? 220 : 72, flexShrink: 0, background: "rgba(11,20,55,0.85)",
        backdropFilter: "blur(20px)", borderRight: `1px solid ${COLORS.border}`,
        display: "flex", flexDirection: "column", transition: "width 0.3s ease", position: "relative", zIndex: 10,
      }}>
        {/* Logo */}
        <div style={{ padding: "24px 16px 20px", borderBottom: `1px solid ${COLORS.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: `linear-gradient(135deg,${COLORS.teal},${COLORS.purple})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>🎓</div>
            {sidebarOpen && <div style={{ fontWeight: 900, fontSize: 18, color: "#fff", lineHeight: 1 }}>Learn<span style={{ color: COLORS.accent }}>Buddy</span></div>}
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 4 }}>
          {navItems.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)}
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
                borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "inherit",
                background: page === item.id ? `linear-gradient(135deg,${COLORS.teal}22,${COLORS.purple}11)` : "transparent",
                color: page === item.id ? "#fff" : COLORS.muted,
                borderLeft: page === item.id ? `3px solid ${COLORS.teal}` : "3px solid transparent",
                fontWeight: page === item.id ? 700 : 500, fontSize: 14, textAlign: "left",
                transition: "all 0.15s", width: "100%",
              }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
              {sidebarOpen && <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>}
            </button>
          ))}
        </nav>

        {/* Toggle + User */}
        <div style={{ padding: "12px 8px", borderTop: `1px solid ${COLORS.border}` }}>
          {sidebarOpen && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", marginBottom: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: `linear-gradient(135deg,${COLORS.accent},${COLORS.pink})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>S</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>Student</div>
                <div style={{ color: COLORS.muted, fontSize: 11 }}>Grade 10</div>
              </div>
            </div>
          )}
          <button onClick={() => setSidebarOpen(o => !o)}
            style={{ width: "100%", padding: "8px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.muted, cursor: "pointer", fontSize: 16 }}>
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, overflowY: "auto", padding: 28, position: "relative", zIndex: 1 }}>
        <div className="page-content" key={page} style={{ maxWidth: 1100, margin: "0 auto" }}>
          <PageComponent setPage={setPage} />
        </div>
      </div>
    </div>
  );
}
