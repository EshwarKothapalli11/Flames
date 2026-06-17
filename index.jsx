import React, { useState, useEffect, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";

/* ---------- FLAMES core logic ---------- */

const RESULTS = {
  F: { label: "Friends", color: "#3aa0ff", glow: "rgba(58,160,255,0.55)", emoji: "🤝", desc: "Strong friendship and trust." },
  L: { label: "Lovers", color: "#ff5c8a", glow: "rgba(255,92,138,0.55)", emoji: "❤️", desc: "A deep romantic connection." },
  A: { label: "Affection", color: "#b07cff", glow: "rgba(176,124,255,0.55)", emoji: "💜", desc: "A caring and meaningful bond." },
  M: { label: "Marriage", color: "#ffcf4d", glow: "rgba(255,207,77,0.55)", emoji: "💍", desc: "A promising future together." },
  E: { label: "Enemies", color: "#ff9248", glow: "rgba(255,146,72,0.55)", emoji: "⚡", desc: "A challenging relationship dynamic." },
  S: { label: "Siblings", color: "#5fe3a1", glow: "rgba(95,227,161,0.55)", emoji: "🌿", desc: "A bond like family." },
};

function computeFlames(nameA, nameB) {
  const a = nameA.toLowerCase().replace(/[^a-z]/g, "").split("");
  const b = nameB.toLowerCase().replace(/[^a-z]/g, "").split("");
  if (!a.length || !b.length) return null;

  const bCopy = [...b];
  const aRemain = [];
  for (const ch of a) {
    const idx = bCopy.indexOf(ch);
    if (idx > -1) bCopy.splice(idx, 1);
    else aRemain.push(ch);
  }
  const count = aRemain.length + bCopy.length;
  if (count === 0) return { letters: ["F", "L", "A", "M", "E", "S"], result: "S", count: 0 };

  let letters = ["F", "L", "A", "M", "E", "S"];
  let pointer = 0;
  const eliminationOrder = [];
  while (letters.length > 1) {
    const idx = (pointer + count - 1) % letters.length;
    eliminationOrder.push(letters[idx]);
    letters.splice(idx, 1);
    pointer = idx % (letters.length || 1);
  }
  return { result: letters[0], count, eliminationOrder };
}

/* ---------- Floating particles background ---------- */

function Particles({ mouse }) {
  const particles = useRef(
    Array.from({ length: 26 }, (_, i) => ({
      id: i,
      kind: ["heart", "sparkle", "star", "orb"][i % 4],
      size: 10 + Math.random() * 22,
      x: Math.random() * 100,
      y: Math.random() * 100,
      duration: 14 + Math.random() * 16,
      delay: Math.random() * -20,
      drift: (Math.random() - 0.5) * 40,
    }))
  ).current;

  const glyph = { heart: "♥", sparkle: "✦", star: "✧", orb: "●" };

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 1 }}>
      {particles.map((p) => (
        <div
          key={p.id}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: p.size,
            color: "rgba(255,255,255,0.5)",
            textShadow: "0 0 12px rgba(255,255,255,0.4)",
            transform: `translate(${mouse.x * 10}px, ${mouse.y * 10}px)`,
            transition: "transform 0.6s ease-out",
            animation: `floatY ${p.duration}s ease-in-out ${p.delay}s infinite, fadePulse ${6 + (p.id % 5)}s ease-in-out infinite`,
            "--drift": `${p.drift}px`,
          }}
        >
          {glyph[p.kind]}
        </div>
      ))}
    </div>
  );
}

/* ---------- Animated blobs ---------- */

function Blobs() {
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", zIndex: 0 }}>
      <div className="blob blob1" />
      <div className="blob blob2" />
      <div className="blob blob3" />
    </div>
  );
}

/* ---------- Circular progress ---------- */

function CircularProgress({ pct, color }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const [animated, setAnimated] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(pct), 200);
    return () => clearTimeout(t);
  }, [pct]);
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
      <circle
        cx="70"
        cy="70"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (animated / 100) * c}
        transform="rotate(-90 70 70)"
        style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(0.22,1,0.36,1)", filter: `drop-shadow(0 0 8px ${color})` }}
      />
      <text x="70" y="76" textAnchor="middle" fontSize="28" fontWeight="700" fill="#fff">
        {Math.round(animated)}%
      </text>
    </svg>
  );
}

/* ---------- Main App ---------- */

export default function FlamesApp() {
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [stage, setStage] = useState("input"); // input | wheel | elimination | pause | result
  const [eliminated, setEliminated] = useState([]);
  const [resultKey, setResultKey] = useState(null);
  const [score, setScore] = useState(0);
  const [history, setHistory] = useState([]);
  const [dark, setDark] = useState(true);
  const [sound, setSound] = useState(false);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [showShare, setShowShare] = useState(false);
  const [toast, setToast] = useState("");
  const containerRef = useRef(null);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    try {
      const h = JSON.parse(window.localStorage ? window.localStorage.getItem("flames_history") : null);
      if (Array.isArray(h)) setHistory(h);
    } catch (e) {}
  }, []);

  const playTone = useCallback((freq, dur = 0.15) => {
    if (!sound) return;
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) {}
  }, [sound]);

  const handleMouseMove = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setMouse({ x, y });
  };

  const saveHistory = (entry) => {
    const next = [entry, ...history].slice(0, 12);
    setHistory(next);
    try {
      window.localStorage && window.localStorage.setItem("flames_history", JSON.stringify(next));
    } catch (e) {}
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      window.localStorage && window.localStorage.removeItem("flames_history");
    } catch (e) {}
  };

  const deleteHistoryItem = (idx) => {
    const next = history.filter((_, i) => i !== idx);
    setHistory(next);
    try {
      window.localStorage && window.localStorage.setItem("flames_history", JSON.stringify(next));
    } catch (e) {}
  };

  const reveal = () => {
    const a = nameA.trim();
    const b = nameB.trim();
    if (!a || !b) {
      setToast("Enter both names to reveal your destiny");
      setTimeout(() => setToast(""), 2200);
      return;
    }
    const computed = computeFlames(a, b);
    if (!computed) {
      setToast("Names need at least one letter");
      setTimeout(() => setToast(""), 2200);
      return;
    }
    playTone(440);
    setEliminated([]);
    setResultKey(null);
    setStage("wheel");

    setTimeout(() => {
      setStage("elimination");
      const order = computed.eliminationOrder || [];
      order.forEach((letter, i) => {
        setTimeout(() => {
          setEliminated((prev) => [...prev, letter]);
          playTone(300 + i * 40, 0.1);
        }, i * 480);
      });

      setTimeout(() => {
        setStage("pause");
        setTimeout(() => {
          const pct = 40 + Math.floor(Math.random() * 56);
          setScore(pct);
          setResultKey(computed.result);
          setStage("result");
          playTone(660, 0.3);
          saveHistory({
            a,
            b,
            result: computed.result,
            date: new Date().toLocaleDateString(),
          });
        }, 1100);
      }, order.length * 480 + 500);
    }, 1500);
  };

  const restart = () => {
    setStage("input");
    setResultKey(null);
    setEliminated([]);
    setShowShare(false);
  };

  const meterLabel = (pct) => {
    if (pct < 35) return "Low";
    if (pct < 60) return "Medium";
    if (pct < 85) return "High";
    return "Soul connection";
  };

  const shareText = resultKey
    ? `${nameA} + ${nameB} = ${RESULTS[resultKey].label} ${RESULTS[resultKey].emoji} (${score}% match) — FLAMES Calculator`
    : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setToast("Copied to clipboard");
      setTimeout(() => setToast(""), 1800);
    } catch (e) {
      setToast("Could not copy");
      setTimeout(() => setToast(""), 1800);
    }
  };

  const quotes = [
    "Every connection carries a lesson worth keeping.",
    "Some bonds are written in the stars, others in the heart.",
    "Destiny introduces us to people; choice keeps them close.",
    "The best relationships are the ones that feel like home.",
    "Love finds its way, even through scattered letters.",
  ];
  const dailyQuote = quotes[new Date().getDate() % quotes.length];
  const luckyNumber = ((nameA.length + nameB.length) % 9) + 1;
  const zodiacPairs = ["Aries & Leo", "Taurus & Virgo", "Gemini & Libra", "Cancer & Pisces", "Scorpio & Cancer", "Sagittarius & Aries"];
  const zodiacMatch = zodiacPairs[(nameA.length + nameB.length) % zodiacPairs.length];

  const bg = dark
    ? "linear-gradient(125deg, #1a0a2e, #2d1155, #1a1a4a, #0a2540, #1a0a2e)"
    : "linear-gradient(125deg, #f3e8ff, #ffe4f0, #e0f0ff, #e8f5ff, #f3e8ff)";

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      style={{
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        fontFamily: "'Poppins','Segoe UI',sans-serif",
        overflow: "hidden",
        background: bg,
        backgroundSize: "300% 300%",
        animation: "gradientShift 22s ease infinite",
        color: dark ? "#fff" : "#2a1a40",
        transition: "color 0.5s ease",
      }}
    >
      <style>{`
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes floatY {
          0%, 100% { transform: translateY(0) translateX(0) rotate(0deg); opacity: 0.35; }
          50% { transform: translateY(-60px) translateX(var(--drift)) rotate(15deg); opacity: 0.85; }
        }
        @keyframes fadePulse {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 0.75; }
        }
        @keyframes blobMove1 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(80px,60px) scale(1.15); } }
        @keyframes blobMove2 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-70px,40px) scale(0.9); } }
        @keyframes blobMove3 { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(50px,-60px) scale(1.1); } }
        .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: 0.45; }
        .blob1 { width: 380px; height: 380px; background: #ff5c8a; top: -100px; left: -80px; animation: blobMove1 18s ease-in-out infinite; }
        .blob2 { width: 420px; height: 420px; background: #6a5cff; top: 30%; right: -120px; animation: blobMove2 20s ease-in-out infinite; }
        .blob3 { width: 340px; height: 340px; background: #3ad1ff; bottom: -100px; left: 20%; animation: blobMove3 16s ease-in-out infinite; }
        .glass {
          background: rgba(255,255,255,0.08);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border: 1px solid rgba(255,255,255,0.18);
          box-shadow: 0 8px 32px rgba(0,0,0,0.25);
          border-radius: 24px;
        }
        .glass-light { background: rgba(255,255,255,0.55); border: 1px solid rgba(255,255,255,0.7); }
        .glow-input {
          background: rgba(255,255,255,0.07);
          border: 1.5px solid rgba(255,255,255,0.25);
          border-radius: 16px;
          color: inherit;
          padding: 16px 18px 16px 46px;
          font-size: 16px;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          outline: none;
          transition: all 0.3s ease;
        }
        .glow-input:focus {
          border-color: #ff8ab8;
          box-shadow: 0 0 0 4px rgba(255,138,184,0.18), 0 0 20px rgba(255,138,184,0.3);
          background: rgba(255,255,255,0.12);
        }
        .reveal-btn {
          position: relative;
          overflow: hidden;
          border: none;
          border-radius: 50px;
          padding: 16px 44px;
          font-size: 17px;
          font-weight: 600;
          color: #fff;
          background: linear-gradient(135deg,#ff5c8a,#b07cff,#6a5cff);
          cursor: pointer;
          box-shadow: 0 8px 28px rgba(255,92,138,0.4);
          transition: transform 0.25s ease, box-shadow 0.25s ease;
          letter-spacing: 0.3px;
        }
        .reveal-btn:hover { transform: translateY(-3px); box-shadow: 0 12px 36px rgba(255,92,138,0.55); }
        .reveal-btn:active { transform: translateY(0) scale(0.97); }
        .reveal-btn::after {
          content: ''; position: absolute; top: 50%; left: 50%; width: 0; height: 0;
          background: rgba(255,255,255,0.4); border-radius: 100%; transform: translate(-50%,-50%);
          transition: width 0.5s, height 0.5s;
        }
        .reveal-btn:active::after { width: 260px; height: 260px; transition: 0s; }
        .icon-btn {
          background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2);
          border-radius: 12px; padding: 8px 12px; color: inherit; cursor: pointer;
          font-size: 13px; transition: all 0.2s ease;
        }
        .icon-btn:hover { background: rgba(255,255,255,0.2); transform: translateY(-1px); }
        @keyframes spinWheel { from { transform: rotate(0deg); } to { transform: rotate(900deg); } }
        @keyframes letterPop { 0% { transform: scale(0.5); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes letterFade {
          0% { opacity: 1; transform: scale(1) rotate(0); }
          100% { opacity: 0; transform: scale(0.3) rotate(180deg); filter: blur(4px); }
        }
        @keyframes resultPop {
          0% { transform: scale(0.4) translateY(40px); opacity: 0; }
          60% { transform: scale(1.08) translateY(-6px); opacity: 1; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes confettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(420px) rotate(540deg); opacity: 0; }
        }
        @keyframes titleGlow {
          0%,100% { text-shadow: 0 0 20px rgba(255,138,184,0.6), 0 0 40px rgba(176,124,255,0.4); }
          50% { text-shadow: 0 0 30px rgba(255,138,184,0.9), 0 0 60px rgba(176,124,255,0.7); }
        }
        @keyframes heartBeat { 0%,100% { transform: scale(1); } 50% { transform: scale(1.15); } }
        @keyframes fadeInUp { from { opacity:0; transform: translateY(16px); } to { opacity:1; transform: translateY(0); } }
        .fade-in { animation: fadeInUp 0.6s ease both; }
        ::placeholder { color: rgba(255,255,255,0.45); }
      `}</style>

      <Blobs />
      <Particles mouse={mouse} />

      {/* Top bar */}
      <div style={{ position: "relative", zIndex: 5, display: "flex", justifyContent: "flex-end", gap: 10, padding: "20px 24px" }}>
        <button className="icon-btn" onClick={() => setSound((s) => !s)}>{sound ? "🔊 sound on" : "🔈 sound off"}</button>
        <button className="icon-btn" onClick={() => setDark((d) => !d)}>{dark ? "☀️ light" : "🌙 dark"}</button>
      </div>

      <div style={{ position: "relative", zIndex: 5, maxWidth: 640, margin: "0 auto", padding: "10px 20px 70px", display: "flex", flexDirection: "column", alignItems: "center" }}>

        {stage === "input" && (
          <div className="fade-in" style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ fontSize: 40, animation: "heartBeat 1.8s ease-in-out infinite", marginBottom: 6 }}>💗</div>
            <h1 style={{ fontSize: "clamp(28px,6vw,42px)", fontWeight: 700, textAlign: "center", margin: "0 0 8px", animation: "titleGlow 3s ease-in-out infinite" }}>
              ✨ FLAMES Calculator ✨
            </h1>
            <p style={{ opacity: 0.75, textAlign: "center", margin: "0 0 36px", fontSize: 15 }}>Discover your relationship destiny</p>

            <div className="glass" style={{ width: "100%", maxWidth: 520, margin: "0 auto", padding: "32px 18px", display: "flex", flexDirection: "column", gap: 18, boxSizing: "border-box" }}>
              <div style={{ position: "relative", width: "100%", maxWidth: 420, margin: "0 auto" }}>
                <span style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", fontSize: 18, opacity: 0.8 }}>🧑</span>
                <input
                  className="glow-input"
                  style={{ paddingLeft: 46, paddingRight: 14 }}
                  placeholder="Your name"
                  value={nameA}
                  maxLength={24}
                  onChange={(e) => setNameA(e.target.value)}
                />
              </div>
              <div style={{ position: "relative", width: "100%", maxWidth: 420, margin: "0 auto" }}>
                <span style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", fontSize: 18, opacity: 0.8 }}>💞</span>
                <input
                  className="glow-input"
                  style={{ paddingLeft: 46, paddingRight: 14 }}
                  placeholder="Partner's name"
                  value={nameB}
                  maxLength={24}
                  onChange={(e) => setNameB(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && reveal()}
                />
              </div>
              <button className="reveal-btn" style={{ marginTop: 10, width: "100%", maxWidth: 320, alignSelf: "center" }} onClick={reveal}>Reveal Destiny</button>
              {toast && <div style={{ textAlign: "center", color: "#ffb4cc", fontSize: 13.5 }}>{toast}</div>}
            </div>

            <div className="glass fade-in" style={{ width: "100%", marginTop: 22, padding: "18px 22px", fontSize: 14, opacity: 0.9 }}>
              <strong style={{ display: "block", marginBottom: 4, fontSize: 13, opacity: 0.7, letterSpacing: 0.5 }}>QUOTE OF THE DAY</strong>
              "{dailyQuote}"
            </div>

            {history.length > 0 && (
              <div className="glass fade-in" style={{ width: "100%", marginTop: 18, padding: "20px 22px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <strong style={{ fontSize: 14, opacity: 0.85 }}>Recent calculations</strong>
                  <button className="icon-btn" style={{ padding: "4px 10px", fontSize: 12 }} onClick={clearHistory}>clear all</button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                  {history.map((h, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, padding: "8px 10px", background: "rgba(255,255,255,0.06)", borderRadius: 10 }}>
                      <span>{h.a} & {h.b} → <strong>{RESULTS[h.result]?.emoji} {RESULTS[h.result]?.label}</strong></span>
                      <span style={{ opacity: 0.6, display: "flex", gap: 8, alignItems: "center" }}>
                        {h.date}
                        <button onClick={() => deleteHistoryItem(i)} style={{ background: "none", border: "none", color: "inherit", opacity: 0.6, cursor: "pointer", fontSize: 14 }}>✕</button>
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 14, display: "flex", gap: 16, fontSize: 12.5, opacity: 0.75 }}>
                  <span>Total: {history.length}</span>
                  <span>Most common: {RESULTS[mostCommon(history)]?.label || "—"}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {stage === "wheel" && (
          <div className="fade-in" style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 80 }}>
            <div
              style={{
                width: 180,
                height: 180,
                borderRadius: "50%",
                position: "relative",
                animation: "spinWheel 1.5s cubic-bezier(0.3,0,0.4,1) forwards",
                background: "conic-gradient(#3aa0ff,#ff5c8a,#b07cff,#ffcf4d,#ff9248,#5fe3a1,#3aa0ff)",
                boxShadow: "0 0 50px rgba(255,138,184,0.5)",
              }}
            >
              <div style={{ position: "absolute", inset: 14, borderRadius: "50%", background: dark ? "#1a0a2e" : "#fdf2f8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>
                💫
              </div>
            </div>
            <p style={{ marginTop: 28, opacity: 0.8, fontSize: 15 }}>Spinning the wheel of fate...</p>
          </div>
        )}

        {stage === "elimination" && (
          <div className="fade-in" style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 70 }}>
            <p style={{ marginBottom: 28, opacity: 0.75, fontSize: 14 }}>Eliminating possibilities...</p>
            <div style={{ display: "flex", gap: 14 }}>
              {["F", "L", "A", "M", "E", "S"].map((letter) => {
                const isEliminated = eliminated.includes(letter);
                return (
                  <div
                    key={letter}
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 16,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 22,
                      fontWeight: 700,
                      background: isEliminated ? "rgba(255,255,255,0.04)" : `${RESULTS[letter].color}33`,
                      border: `1.5px solid ${isEliminated ? "rgba(255,255,255,0.1)" : RESULTS[letter].color}`,
                      color: isEliminated ? "rgba(255,255,255,0.25)" : RESULTS[letter].color,
                      animation: isEliminated ? "letterFade 0.5s ease forwards" : "letterPop 0.4s ease",
                      boxShadow: isEliminated ? "none" : `0 0 16px ${RESULTS[letter].glow}`,
                    }}
                  >
                    {letter}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {stage === "pause" && (
          <div className="fade-in" style={{ paddingTop: 110, textAlign: "center" }}>
            <div style={{ fontSize: 36, animation: "heartBeat 0.8s ease-in-out infinite" }}>💓</div>
            <p style={{ marginTop: 18, opacity: 0.7, fontSize: 15 }}>Your destiny is revealing itself...</p>
          </div>
        )}

        {stage === "result" && resultKey && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
            <Confetti color={RESULTS[resultKey].color} />
            <div
              className="glass"
              style={{
                width: "100%",
                padding: "40px 28px",
                textAlign: "center",
                animation: "resultPop 0.7s cubic-bezier(0.22,1,0.36,1)",
                border: `1.5px solid ${RESULTS[resultKey].color}66`,
                boxShadow: `0 0 60px ${RESULTS[resultKey].glow}`,
              }}
            >
              <div style={{ fontSize: 56, marginBottom: 6 }}>{RESULTS[resultKey].emoji}</div>
              <h2 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 6px", color: RESULTS[resultKey].color }}>
                {RESULTS[resultKey].label}
              </h2>
              <p style={{ opacity: 0.85, fontSize: 15, margin: "0 0 28px" }}>{RESULTS[resultKey].desc}</p>
              <p style={{ opacity: 0.6, fontSize: 13.5, margin: "0 0 28px" }}>
                {nameA} & {nameB}
              </p>

              <div style={{ display: "flex", justifyContent: "center", marginBottom: 22 }}>
                <CircularProgress pct={score} color={RESULTS[resultKey].color} />
              </div>
              <div style={{ fontSize: 13.5, opacity: 0.8, marginBottom: 6 }}>Compatibility score</div>
              <div
                style={{
                  display: "inline-block",
                  padding: "5px 16px",
                  borderRadius: 20,
                  fontSize: 12.5,
                  fontWeight: 600,
                  background: `${RESULTS[resultKey].color}26`,
                  color: RESULTS[resultKey].color,
                  marginBottom: 30,
                  letterSpacing: 0.4,
                }}
              >
                {meterLabel(score).toUpperCase()} CONNECTION
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                <button className="reveal-btn" style={{ background: "linear-gradient(135deg,#5fe3a1,#3aa0ff)", padding: "12px 28px", fontSize: 14 }} onClick={() => setShowShare((s) => !s)}>
                  Share result
                </button>
                <button className="icon-btn" style={{ padding: "12px 26px", fontSize: 14, borderRadius: 50 }} onClick={restart}>
                  Try again
                </button>
              </div>

              {showShare && (
                <div className="fade-in" style={{ marginTop: 22, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                  <button className="icon-btn" onClick={() => openLink(`https://wa.me/?text=${encodeURIComponent(shareText)}`)}>📲 WhatsApp</button>
                  <button className="icon-btn" onClick={copyLink}>🔗 Copy</button>
                  <button className="icon-btn" onClick={() => setToast("Card download coming soon")}>⬇️ Download card</button>
                </div>
              )}
            </div>

            <div className="glass fade-in" style={{ width: "100%", marginTop: 20, padding: "20px 24px", display: "flex", gap: 24, flexWrap: "wrap", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.6 }}>Lucky number</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{luckyNumber}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.6 }}>Zodiac match</div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{zodiacMatch}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, opacity: 0.6 }}>Today's love forecast</div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>Bright & promising ✨</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function mostCommon(history) {
  const counts = {};
  history.forEach((h) => (counts[h.result] = (counts[h.result] || 0) + 1));
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}

function Confetti({ color }) {
  const pieces = useRef(
    Array.from({ length: 30 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      size: 6 + Math.random() * 6,
      hue: i % 2 === 0 ? color : "#ffcf4d",
    }))
  ).current;
  return (
    <div style={{ position: "absolute", top: -10, left: 0, right: 0, height: 0, overflow: "visible", zIndex: 6, pointerEvents: "none" }}>
      {pieces.map((p) => (
        <div
          key={p.id}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            background: p.hue,
            borderRadius: p.id % 3 === 0 ? "50%" : 2,
            animation: `confettiFall ${1.8 + Math.random()}s ease-in ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

function openLink(url) {
  if (typeof window !== "undefined") window.open(url, "_blank");
}

const rootElement = document.getElementById("root");
if (rootElement && !rootElement.dataset.flamesRootInitialized) {
  rootElement.dataset.flamesRootInitialized = "true";
  const root = createRoot(rootElement);
  root.render(<FlamesApp />);
}