import { useState, useEffect, useRef } from "react";

const FONT_URL = "https://fonts.googleapis.com/css2?family=Oxanium:wght@300;400;500;600;700&family=Figtree:wght@300;400;500;600&display=swap";

const MESSAGES = [
  { id: 1, role: "ai", text: "Hello! I'm your EduHub AI tutor. What would you like to explore today?", time: "09:41" },
  { id: 2, role: "user", text: "Explain quantum entanglement in simple terms.", time: "09:42" },
  { id: 3, role: "ai", text: "Quantum entanglement occurs when two particles become correlated in such a way that the quantum state of each particle cannot be described independently of the others, even when separated by large distances.\n\nThink of it like this — if you have two magic dice and roll one to get a 6, the other will instantly show a 1, no matter how far apart they are.", time: "09:42", tags: ["Physics", "Grade 11"] },
  { id: 4, role: "user", text: "Can you give me a practice problem on this?", time: "09:44" },
];

const Icon = ({ size = 16, children, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>{children}</svg>
);
const GridIcon     = p => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></Icon>;
const BookIcon     = p => <Icon {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></Icon>;
const ChatIcon     = p => <Icon {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></Icon>;
const VideoIcon    = p => <Icon {...p}><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></Icon>;
const DiagramIcon  = p => <Icon {...p}><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></Icon>;
const NotebookIcon = p => <Icon {...p}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></Icon>;
const SettingsIcon = p => <Icon {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></Icon>;
const SearchIcon   = p => <Icon {...p}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></Icon>;
const BellIcon     = p => <Icon {...p}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></Icon>;
const AttachIcon   = p => <Icon {...p}><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></Icon>;
const FormulaIcon  = p => <Icon {...p}><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></Icon>;
const SendIcon     = p => <Icon {...p}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></Icon>;

const NAV_ITEMS = [
  { icon: GridIcon,     label: "Dashboard" },
  { icon: BookIcon,     label: "AI Notes"  },
  { icon: ChatIcon,     label: "AI Tutor", active: true },
  { icon: VideoIcon,    label: "AI Videos" },
  { icon: DiagramIcon,  label: "3D Models" },
  { icon: NotebookIcon, label: "Notebook"  },
];

function useBreakpoint() {
  const [bp, setBp] = useState("desktop");
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      if (w < 640) setBp("mobile");
      else if (w < 1024) setBp("tablet");
      else setBp("desktop");
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  return bp;
}

export default function EduHubUI() {
  const [input, setInput]       = useState("");
  const [focused, setFocused]   = useState(false);
  const [messages, setMessages] = useState(MESSAGES);
  const [typing, setTyping]     = useState(false);
  const [activeNav, setActiveNav] = useState("AI Tutor");
  const canvasRef  = useRef(null);
  const chatEndRef = useRef(null);
  const animRef    = useRef(null);
  const bp = useBreakpoint();
  const isMobile = bp === "mobile";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W, H;
    const resize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    const particles = Array.from({ length: isMobile ? 28 : 55 }, () => ({
      x: Math.random() * 1920, y: Math.random() * 1080,
      r: Math.random() * 1.4 + 0.3,
      vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.12,
      alpha: Math.random() * 0.4 + 0.1,
    }));
    let t = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const bg = ctx.createRadialGradient(W*0.3,H*0.2,0,W*0.3,H*0.2,W*0.85);
      bg.addColorStop(0,"rgba(12,28,72,0.95)"); bg.addColorStop(0.5,"rgba(4,10,30,0.98)"); bg.addColorStop(1,"rgba(2,5,18,1)");
      ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
      const blob = (x,y,r,c) => { const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,c); g.addColorStop(1,"transparent"); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); };
      blob(W*0.08,H*0.15,W*0.32,"rgba(0,180,255,0.055)"); blob(W*0.88,H*0.75,W*0.28,"rgba(120,60,255,0.06)"); blob(W*0.5,H*0.9,W*0.3,"rgba(0,90,200,0.04)");
      ctx.strokeStyle="rgba(50,120,200,0.04)"; ctx.lineWidth=0.5;
      const gs = isMobile ? 40 : 80;
      for(let x=0;x<W;x+=gs){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
      for(let y=0;y<H;y+=gs){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
      [{amp:isMobile?14:22,freq:0.0045,speed:0.012,y:H*0.78,col:"rgba(0,200,255,0.18)",lw:1.5},{amp:isMobile?8:14,freq:0.007,speed:0.018,y:H*0.80,col:"rgba(100,120,255,0.12)",lw:1},{amp:isMobile?20:32,freq:0.003,speed:0.007,y:H*0.76,col:"rgba(160,80,255,0.08)",lw:2}].forEach(w=>{
        ctx.beginPath(); ctx.lineWidth=w.lw;
        const gr=ctx.createLinearGradient(0,0,W,0); gr.addColorStop(0,"transparent"); gr.addColorStop(0.15,w.col); gr.addColorStop(0.85,w.col); gr.addColorStop(1,"transparent"); ctx.strokeStyle=gr;
        for(let x=0;x<=W;x+=2){const y=w.y+Math.sin(x*w.freq+t*w.speed)*w.amp+Math.sin(x*w.freq*1.7+t*w.speed*0.6)*(w.amp*0.4); x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);} ctx.stroke();
      });
      particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=W;if(p.x>W)p.x=0;if(p.y<0)p.y=H;if(p.y>H)p.y=0;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(150,210,255,${p.alpha})`;ctx.fill();});
      t++; animRef.current=requestAnimationFrame(draw);
    };
    draw();
    return ()=>{cancelAnimationFrame(animRef.current);window.removeEventListener("resize",resize);};
  }, [isMobile]);

  useEffect(()=>{chatEndRef.current?.scrollIntoView({behavior:"smooth"});},[messages,typing]);

  const sendMessage = () => {
    if (!input.trim()) return;
    setMessages(m => [...m, { id: m.length+1, role:"user", text:input, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) }]);
    setInput(""); setTyping(true);
    setTimeout(()=>{
      setTyping(false);
      setMessages(m=>[...m,{id:m.length+1,role:"ai",text:"Great question! Let me generate a practice problem tailored to your level. Consider this scenario:\n\nTwo entangled photons are measured along different axes. If one is measured as spin-up, what is the probability of the other being measured as spin-down along the same axis?",time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),tags:["Problem","Quantum"]}]);
    }, 1800);
  };

  const CSS = `
    @import url('${FONT_URL}');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    html,body{height:100%;overflow:hidden;background:#020512}
    ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(0,180,255,0.2);border-radius:4px}

    .eduhub-root{font-family:'Figtree',sans-serif;color:#e0eeff;height:100vh;display:flex;flex-direction:column;position:relative;overflow:hidden}

    /* Header */
    .header{display:flex;align-items:center;justify-content:space-between;padding:0 32px;height:64px;flex-shrink:0;background:rgba(4,10,28,0.7);backdrop-filter:blur(24px);border-bottom:1px solid rgba(60,130,220,0.1);position:relative;z-index:10}
    .header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(0,200,255,0.3),rgba(120,80,255,0.3),transparent)}
    .logo{font-family:'Oxanium',sans-serif;font-size:22px;font-weight:700;letter-spacing:0.05em;background:linear-gradient(135deg,#60c8ff,#a78bfa);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;display:flex;align-items:center;gap:10px}
    .logo-dot{width:7px;height:7px;background:#00d4ff;border-radius:50%;box-shadow:0 0 10px #00d4ff,0 0 20px rgba(0,212,255,0.5);animation:pulse-dot 2.4s ease-in-out infinite;-webkit-text-fill-color:initial;flex-shrink:0}
    @keyframes pulse-dot{0%,100%{opacity:1;box-shadow:0 0 10px #00d4ff,0 0 20px rgba(0,212,255,0.5)}50%{opacity:0.6;box-shadow:0 0 6px #00d4ff}}
    .header-center{display:flex;align-items:center;gap:6px;background:rgba(0,180,255,0.06);border:1px solid rgba(0,180,255,0.1);border-radius:100px;padding:5px 16px;font-size:12px;font-weight:500;color:rgba(160,210,255,0.7);letter-spacing:0.06em;white-space:nowrap}
    .status-dot{width:5px;height:5px;background:#00ff88;border-radius:50%;box-shadow:0 0 6px #00ff88;animation:pulse-dot 1.8s ease-in-out infinite}
    .header-right{display:flex;align-items:center;gap:16px}
    .icon-btn{width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(100,160,255,0.12);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all 0.2s;color:rgba(160,210,255,0.6)}
    .icon-btn:hover{background:rgba(0,200,255,0.08);border-color:rgba(0,200,255,0.25);color:#80d8ff}
    .avatar{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#1a3a7a,#2d1b6e);border:1px solid rgba(120,100,255,0.35);display:flex;align-items:center;justify-content:center;font-family:'Oxanium',sans-serif;font-size:13px;font-weight:600;color:#a78bfa;cursor:pointer;transition:all 0.2s;flex-shrink:0}

    /* Main */
    .main{display:flex;flex:1;overflow:hidden;position:relative;z-index:2}

    /* Sidebar */
    .sidebar{width:72px;display:flex;flex-direction:column;align-items:center;padding:24px 0;gap:6px;flex-shrink:0;background:rgba(4,10,28,0.5);border-right:1px solid rgba(60,120,220,0.08);position:relative}
    .sidebar::after{content:'';position:absolute;top:0;right:0;width:1px;height:100%;background:linear-gradient(180deg,transparent,rgba(0,180,255,0.15),rgba(120,80,255,0.1),transparent)}
    .nav-item{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;transition:all 0.22s;color:rgba(120,160,220,0.5)}
    .nav-item:hover{background:rgba(0,180,255,0.08);color:rgba(160,210,255,0.8)}
    .nav-item.active{background:rgba(0,180,255,0.1);color:#60c8ff;box-shadow:0 0 16px rgba(0,180,255,0.12)}
    .nav-item.active::before{content:'';position:absolute;left:-1px;width:3px;height:20px;background:linear-gradient(180deg,#00d4ff,#7c5fff);border-radius:0 3px 3px 0;box-shadow:2px 0 12px rgba(0,180,255,0.4)}
    .nav-tooltip{position:absolute;left:calc(100% + 12px);background:rgba(10,20,50,0.95);border:1px solid rgba(80,140,255,0.2);border-radius:8px;padding:6px 10px;font-size:11px;font-weight:500;color:#a0c8ff;white-space:nowrap;pointer-events:none;opacity:0;transform:translateX(-4px);transition:all 0.18s;z-index:100;letter-spacing:0.03em}
    .nav-item:hover .nav-tooltip{opacity:1;transform:translateX(0)}

    /* Content */
    .content{flex:1;display:flex;flex-direction:column;overflow:hidden;padding:20px 24px 24px;max-width:860px;margin:0 auto;width:100%}
    .thread-label{display:flex;align-items:center;gap:10px;margin-bottom:20px;flex-shrink:0}
    .thread-title{font-family:'Oxanium',sans-serif;font-size:13px;font-weight:500;color:rgba(140,190,255,0.6);letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap}
    .thread-line{flex:1;height:1px;background:linear-gradient(90deg,rgba(80,140,255,0.2),transparent)}
    .thread-badge{background:rgba(0,180,255,0.08);border:1px solid rgba(0,180,255,0.15);border-radius:100px;padding:3px 10px;font-size:10px;font-weight:600;color:rgba(100,200,255,0.6);letter-spacing:0.06em;white-space:nowrap}

    /* Messages */
    .messages-wrap{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:18px;padding-right:4px}
    .msg-row{display:flex;gap:14px;animation:msg-in 0.35s cubic-bezier(0.22,1,0.36,1) both}
    @keyframes msg-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
    .msg-row.user{flex-direction:row-reverse}
    .msg-avatar{width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;font-family:'Oxanium',sans-serif;margin-top:2px}
    .msg-avatar.ai{background:linear-gradient(135deg,#0a2060,#1a0a50);border:1px solid rgba(80,160,255,0.25);color:#60c8ff}
    .msg-avatar.user{background:linear-gradient(135deg,#1a0a50,#0d2060);border:1px solid rgba(140,100,255,0.3);color:#a78bfa}
    .msg-body{max-width:80%;display:flex;flex-direction:column;gap:6px}
    .msg-row.user .msg-body{align-items:flex-end}
    .msg-bubble{padding:14px 18px;font-size:14px;line-height:1.72;font-weight:400;white-space:pre-wrap}
    .msg-bubble.ai{background:rgba(10,22,58,0.65);border:1px solid rgba(60,130,220,0.16);backdrop-filter:blur(16px);color:#d4e8ff;border-radius:4px 16px 16px 16px;box-shadow:0 4px 24px rgba(0,0,0,0.25),inset 0 1px 0 rgba(100,180,255,0.06)}
    .msg-bubble.user{background:linear-gradient(135deg,rgba(30,15,80,0.8),rgba(15,30,90,0.8));border:1px solid rgba(120,80,255,0.22);backdrop-filter:blur(16px);color:#e8e0ff;border-radius:16px 4px 16px 16px;box-shadow:0 4px 24px rgba(0,0,0,0.25),inset 0 1px 0 rgba(160,120,255,0.08)}
    .msg-tags{display:flex;gap:6px;flex-wrap:wrap}
    .msg-tag{padding:3px 9px;border-radius:100px;font-size:10px;font-weight:600;letter-spacing:0.06em;background:rgba(0,180,255,0.08);border:1px solid rgba(0,180,255,0.18);color:rgba(100,200,255,0.7)}
    .msg-time{font-size:10px;color:rgba(120,160,220,0.35);padding:0 4px;letter-spacing:0.04em}
    .typing-row{display:flex;gap:14px;animation:msg-in 0.35s ease both}
    .typing-bubble{background:rgba(10,22,58,0.65);border:1px solid rgba(60,130,220,0.16);backdrop-filter:blur(16px);padding:14px 18px;border-radius:4px 16px 16px 16px;display:flex;gap:5px;align-items:center}
    .typing-dot{width:5px;height:5px;background:rgba(100,180,255,0.6);border-radius:50%;animation:typing-bounce 1.2s ease-in-out infinite}
    .typing-dot:nth-child(2){animation-delay:0.2s}.typing-dot:nth-child(3){animation-delay:0.4s}
    @keyframes typing-bounce{0%,100%{transform:translateY(0);opacity:0.4}50%{transform:translateY(-5px);opacity:1}}

    /* Right panel */
    .right-panel{width:240px;flex-shrink:0;padding:20px 16px;display:flex;flex-direction:column;gap:14px;border-left:1px solid rgba(60,120,220,0.08);background:rgba(4,10,28,0.4)}
    .panel-section-title{font-family:'Oxanium',sans-serif;font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:rgba(120,160,220,0.45);margin-bottom:4px}
    .topic-card{padding:12px 14px;border-radius:12px;background:rgba(8,18,50,0.55);border:1px solid rgba(60,120,220,0.1);cursor:pointer;transition:all 0.2s;display:flex;align-items:center;gap:10px}
    .topic-card:hover{border-color:rgba(0,180,255,0.2);background:rgba(0,120,200,0.08)}
    .topic-icon{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0}
    .topic-text{font-size:12px;font-weight:500;color:rgba(180,210,255,0.75);line-height:1.3}
    .topic-sub{font-size:10px;color:rgba(120,160,220,0.4);margin-top:1px}
    .progress-item{display:flex;flex-direction:column;gap:6px}
    .progress-label{display:flex;justify-content:space-between;font-size:11px;font-weight:500;color:rgba(160,200,255,0.6)}
    .progress-bar{height:3px;background:rgba(60,100,180,0.2);border-radius:100px;overflow:hidden}
    .progress-fill{height:100%;border-radius:100px;background:linear-gradient(90deg,#00d4ff,#7c5fff);box-shadow:0 0 8px rgba(0,180,255,0.4);transition:width 1.2s cubic-bezier(0.22,1,0.36,1)}

    /* Input */
    .input-area{flex-shrink:0;padding-top:16px;position:relative}
    .input-wrapper{position:relative;border-radius:16px;transition:all 0.25s}
    .input-wrapper::before{content:'';position:absolute;inset:-1px;border-radius:17px;background:linear-gradient(135deg,rgba(0,180,255,0),rgba(120,80,255,0));transition:all 0.3s;pointer-events:none;z-index:0}
    .input-wrapper.focused::before{background:linear-gradient(135deg,rgba(0,180,255,0.35),rgba(120,80,255,0.25))}
    .input-inner{position:relative;z-index:1;display:flex;align-items:center;gap:12px;background:rgba(8,18,50,0.75);border:1px solid rgba(60,130,220,0.18);border-radius:16px;padding:13px 16px;backdrop-filter:blur(20px);transition:border-color 0.25s}
    .input-wrapper.focused .input-inner{border-color:rgba(0,180,255,0.3);box-shadow:0 0 24px rgba(0,140,255,0.08),0 4px 20px rgba(0,0,0,0.3)}
    .chat-input{flex:1;background:none;border:none;outline:none;font-family:'Figtree',sans-serif;font-size:14px;font-weight:400;color:#d4e8ff;caret-color:#00d4ff;resize:none;line-height:1.5}
    .chat-input::placeholder{color:rgba(100,150,220,0.35)}
    .input-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .input-icon-btn{width:30px;height:30px;border-radius:8px;background:transparent;border:none;display:flex;align-items:center;justify-content:center;cursor:pointer;color:rgba(100,160,220,0.4);transition:all 0.2s}
    .input-icon-btn:hover{background:rgba(0,180,255,0.08);color:rgba(100,200,255,0.7)}
    .send-btn{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,rgba(0,160,240,0.7),rgba(100,60,220,0.7));border:1px solid rgba(0,200,255,0.2);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all 0.22s;color:white;flex-shrink:0}
    .send-btn:hover{background:linear-gradient(135deg,rgba(0,180,255,0.85),rgba(120,70,255,0.85));box-shadow:0 0 20px rgba(0,160,255,0.35);transform:translateY(-1px)}
    .send-btn:active{transform:translateY(0)}
    .input-hint{display:flex;align-items:center;gap:16px;margin-top:10px;padding:0 4px}
    .hint-item{display:flex;align-items:center;gap:5px;font-size:10px;color:rgba(100,150,220,0.3);letter-spacing:0.03em}
    .hint-key{background:rgba(60,100,180,0.15);border:1px solid rgba(60,100,180,0.2);border-radius:4px;padding:1px 5px;font-family:'Oxanium',sans-serif;font-size:9px;font-weight:500}

    /* Mobile bottom nav — hidden by default */
    .mobile-nav{display:none;position:fixed;bottom:0;left:0;right:0;height:64px;background:rgba(4,10,28,0.93);backdrop-filter:blur(24px);border-top:1px solid rgba(60,130,220,0.12);z-index:20;align-items:center;justify-content:space-around;padding:0 4px}
    .mobile-nav::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(0,200,255,0.25),rgba(120,80,255,0.25),transparent)}
    .mobile-nav-item{display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;padding:6px 10px;border-radius:10px;transition:all 0.2s;color:rgba(120,160,220,0.45);font-size:9px;font-weight:600;font-family:'Oxanium',sans-serif;letter-spacing:0.04em;text-transform:uppercase;border:none;background:transparent;min-width:44px}
    .mobile-nav-item.active{color:#60c8ff;background:rgba(0,180,255,0.08)}
    .mobile-nav-item.active svg{filter:drop-shadow(0 0 4px rgba(0,200,255,0.45))}

    /* ══ RESPONSIVE BREAKPOINTS ══ */

    /* Tablet 640–1023px */
    @media(max-width:1023px){
      .right-panel{display:none}
      .content{max-width:100%;padding:16px 20px 20px}
      .header{padding:0 20px;height:58px}
      .logo{font-size:19px}
      .msg-bubble{font-size:13.5px}
      .messages-wrap{gap:16px}
    }

    /* Mobile < 640px */
    @media(max-width:639px){
      .sidebar{display:none}
      .mobile-nav{display:flex}
      .header{padding:0 14px;height:52px}
      .logo{font-size:16px;gap:7px}
      .logo-dot{width:6px;height:6px}
      .header-center{display:none}
      .header-right{gap:8px}
      .icon-btn{width:30px;height:30px;border-radius:8px}
      .avatar{width:30px;height:30px;border-radius:8px;font-size:11px}
      .content{padding:12px 12px 80px;max-width:100%}
      .thread-label{margin-bottom:10px;gap:6px}
      .thread-title{font-size:10px}
      .thread-badge{font-size:9px;padding:2px 7px}
      .messages-wrap{gap:12px;padding-right:0}
      .msg-row{gap:8px}
      .msg-avatar{width:28px;height:28px;border-radius:8px;font-size:10px}
      .msg-body{max-width:87%}
      .msg-bubble{padding:10px 13px;font-size:13px;line-height:1.62}
      .msg-bubble.ai{border-radius:3px 12px 12px 12px}
      .msg-bubble.user{border-radius:12px 3px 12px 12px}
      .msg-tags{gap:4px}
      .msg-tag{font-size:9px;padding:2px 6px}
      .msg-time{font-size:9px}
      .typing-bubble{padding:10px 13px;border-radius:3px 12px 12px 12px}
      .typing-dot{width:4px;height:4px}
      .input-area{padding-top:8px}
      .input-inner{padding:10px 11px;gap:8px;border-radius:13px}
      .chat-input{font-size:13px}
      .input-icon-btn{width:26px;height:26px}
      .send-btn{width:32px;height:32px;border-radius:9px}
      .input-hint{display:none}
    }

    /* Very small phones < 380px */
    @media(max-width:379px){
      .header{padding:0 10px}
      .logo{font-size:14px}
      .content{padding:10px 10px 76px}
      .msg-bubble{font-size:12.5px;padding:9px 11px}
      .mobile-nav-item{padding:5px 6px;font-size:8px;min-width:38px}
    }

    /* Large desktop ≥ 1280px */
    @media(min-width:1280px){
      .header{padding:0 36px}
      .content{padding:24px 32px 28px}
      .right-panel{width:260px;padding:24px 18px}
      .msg-bubble{font-size:14.5px}
    }

    /* Ultra-wide ≥ 1600px */
    @media(min-width:1600px){
      .content{max-width:920px}
      .right-panel{width:280px}
      .sidebar{width:76px}
    }
  `;

  return (
    <>
      <style>{CSS}</style>
      <div className="eduhub-root">
        <canvas ref={canvasRef} style={{ position:"fixed", inset:0, zIndex:0 }} />

        {/* Header */}
        <header className="header">
          <div className="logo">
            <div className="logo-dot" />
            EduHub
            <span style={{ fontWeight:300, fontSize:13, color:"rgba(140,180,255,0.45)", marginLeft:2, WebkitTextFillColor:"rgba(140,180,255,0.45)" }}>AI</span>
          </div>
          <div className="header-center">
            <div className="status-dot" />
            AI Tutor — Active Session
          </div>
          <div className="header-right">
            <button className="icon-btn"><SearchIcon size={isMobile ? 13 : 15} /></button>
            <button className="icon-btn"><BellIcon   size={isMobile ? 13 : 15} /></button>
            <div className="avatar">AK</div>
          </div>
        </header>

        {/* Main */}
        <main className="main">
          {/* Sidebar — CSS hides on mobile */}
          <nav className="sidebar">
            {NAV_ITEMS.map(({ icon: NavIcon, label }) => (
              <div key={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => setActiveNav(label)}>
                <NavIcon size={18} />
                <span className="nav-tooltip">{label}</span>
              </div>
            ))}
            <div style={{ flex:1 }} />
            <div className="nav-item"><SettingsIcon size={18} /><span className="nav-tooltip">Settings</span></div>
          </nav>

          {/* Chat */}
          <div className="content">
            <div className="thread-label">
              <span className="thread-title">Quantum Physics</span>
              <div className="thread-line" />
              <span className="thread-badge">GRADE 11 · PHYSICS</span>
            </div>

            <div className="messages-wrap">
              {messages.map((msg, i) => (
                <div key={msg.id} className={`msg-row ${msg.role}`} style={{ animationDelay:`${i*0.04}s` }}>
                  <div className={`msg-avatar ${msg.role}`}>{msg.role === "ai" ? "AI" : "AK"}</div>
                  <div className="msg-body">
                    <div className={`msg-bubble ${msg.role}`}>{msg.text}</div>
                    {msg.tags && <div className="msg-tags">{msg.tags.map(tag => <span key={tag} className="msg-tag">{tag}</span>)}</div>}
                    <span className="msg-time">{msg.time}</span>
                  </div>
                </div>
              ))}
              {typing && (
                <div className="typing-row">
                  <div className="msg-avatar ai">AI</div>
                  <div className="typing-bubble">
                    <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="input-area">
              <div className={`input-wrapper ${focused ? "focused" : ""}`}>
                <div className="input-inner">
                  <button className="input-icon-btn"><AttachIcon size={16} /></button>
                  <textarea
                    className="chat-input"
                    placeholder="Ask anything about your studies…"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                    rows={1}
                    style={{ maxHeight:100, overflowY:"auto" }}
                  />
                  <div className="input-actions">
                    {!isMobile && <button className="input-icon-btn"><FormulaIcon size={15} /></button>}
                    <button className="send-btn" onClick={sendMessage}><SendIcon size={14} /></button>
                  </div>
                </div>
              </div>
              <div className="input-hint">
                <span className="hint-item"><span className="hint-key">Enter</span> to send</span>
                <span className="hint-item"><span className="hint-key">Shift</span><span className="hint-key">Enter</span> new line</span>
              </div>
            </div>
          </div>

          {/* Right panel — CSS hides on tablet+mobile */}
          <aside className="right-panel">
            <div>
              <div className="panel-section-title">Quick Topics</div>
              {[
                { icon:"⚛", bg:"rgba(0,150,255,0.12)",   label:"Quantum Physics",  sub:"12 topics" },
                { icon:"🧬", bg:"rgba(0,200,120,0.1)",    label:"DNA & Genetics",   sub:"8 topics"  },
                { icon:"∑",  bg:"rgba(160,100,255,0.12)", label:"Calculus II",       sub:"15 topics" },
                { icon:"⚡", bg:"rgba(255,160,0,0.1)",    label:"Electromagnetism", sub:"10 topics" },
              ].map(tp => (
                <div key={tp.label} className="topic-card" style={{ marginBottom:6 }}>
                  <div className="topic-icon" style={{ background:tp.bg }}>{tp.icon}</div>
                  <div><div className="topic-text">{tp.label}</div><div className="topic-sub">{tp.sub}</div></div>
                </div>
              ))}
            </div>
            <div>
              <div className="panel-section-title" style={{ marginTop:8 }}>Today's Progress</div>
              {[{ label:"Physics",pct:72 },{ label:"Mathematics",pct:48 },{ label:"Chemistry",pct:91 }].map(p => (
                <div key={p.label} className="progress-item" style={{ marginBottom:10 }}>
                  <div className="progress-label"><span>{p.label}</span><span style={{ color:"rgba(100,200,255,0.5)" }}>{p.pct}%</span></div>
                  <div className="progress-bar"><div className="progress-fill" style={{ width:`${p.pct}%` }} /></div>
                </div>
              ))}
            </div>
          </aside>
        </main>

        {/* Mobile bottom nav — CSS shows only on < 640px */}
        <nav className="mobile-nav">
          {NAV_ITEMS.map(({ icon: NavIcon, label }) => (
            <button key={label} className={`mobile-nav-item ${activeNav === label ? "active" : ""}`} onClick={() => setActiveNav(label)}>
              <NavIcon size={19} />
              {label.split(" ")[0]}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}
