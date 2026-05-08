import { useState, useEffect, useRef } from "react";

// ── 계산 로직 ──────────────────────────────────────────────────────────────────
function calcJeonse(deposit, monthlyExtra, annualReturn, years) {
  const mr = annualReturn / 12;
  let investVal = 0;
  const data = [];
  for (let m = 1; m <= years * 12; m++) {
    investVal = investVal * (1 + mr) + monthlyExtra;
    if (m % 12 === 0) {
      const year = m / 12;
      data.push({
        year,
        totalAsset: Math.round(deposit + investVal),
        investVal: Math.round(investVal),
        totalPaid: Math.round(monthlyExtra * m),
      });
    }
  }
  return data;
}

function calcWolse(deposit, smallDeposit, monthlyRent, annualReturn, years) {
  const mr = annualReturn / 12;
  const lumpsum = deposit - smallDeposit;
  let lumpsumVal = lumpsum;
  let totalRentPaid = 0;
  const data = [];
  for (let m = 1; m <= years * 12; m++) {
    lumpsumVal = lumpsumVal * (1 + mr);
    totalRentPaid += monthlyRent;
    if (m % 12 === 0) {
      data.push({
        year: m / 12,
        totalAsset: Math.round(smallDeposit + lumpsumVal),
        lumpsumVal: Math.round(lumpsumVal),
        totalRentPaid: Math.round(totalRentPaid),
      });
    }
  }
  return data;
}

function formatKRW(n) {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}억`;
  if (abs >= 1e4) return `${sign}${Math.round(abs / 1e4)}만`;
  return `${sign}${abs.toLocaleString()}`;
}

function fmtFull(v) {
  if (v >= 1e8) return `${(v / 1e8).toFixed(1)}억원`;
  if (v >= 1e4) return `${Math.round(v / 1e4)}만원`;
  return `${v.toLocaleString()}원`;
}

// ── 애니메이션 숫자 ─────────────────────────────────────────────────────────────
function AnimatedNumber({ value, duration = 600 }) {
  const [disp, setDisp] = useState(value);
  const raf = useRef(null);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current, to = value;
    prev.current = value;
    if (raf.current) cancelAnimationFrame(raf.current);
    const t0 = performance.now();
    const run = (now) => {
      const p = Math.min((now - t0) / duration, 1);
      const e = 1 - Math.pow(1 - p, 3);
      setDisp(Math.round(from + (to - from) * e));
      if (p < 1) raf.current = requestAnimationFrame(run);
    };
    raf.current = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <span>₩{formatKRW(disp)}</span>;
}

// ── 슬라이더 ───────────────────────────────────────────────────────────────────
function Slider({ label, value, min, max, step, onChange, format, color, hint }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: "#555", fontWeight: 500 }}>{label}</span>
        <span style={{ fontSize: 15, fontFamily: "'Playfair Display', serif", fontWeight: 700, color }}>{format(value)}</span>
      </div>
      <div style={{ position: "relative", height: 6, background: "#e5e7eb", borderRadius: 3 }}>
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.1s" }} />
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(Number(e.target.value))}
          style={{ position: "absolute", top: "50%", left: 0, width: "100%", transform: "translateY(-50%)", appearance: "none", background: "transparent", cursor: "pointer", margin: 0 }} />
      </div>
      {hint && <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

// ── 숫자 입력 ──────────────────────────────────────────────────────────────────
function NumberInput({ label, value, onChange, min, max, step, color, hint }) {
  const raw = Math.round(value / 10000);
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: "#555", fontWeight: 500 }}>{label}</span>
        <span style={{ fontSize: 15, fontFamily: "'Playfair Display', serif", fontWeight: 700, color }}>{formatKRW(value)}원</span>
      </div>
      <input type="number" value={raw} min={min / 10000} max={max / 10000} step={step / 10000}
        onChange={e => onChange(Number(e.target.value) * 10000)}
        style={{
          width: "100%", background: "#f9fafb", border: "1.5px solid #e5e7eb",
          borderRadius: 6, padding: "8px 12px", color: "#222",
          fontFamily: "inherit", fontSize: 13, outline: "none",
          transition: "border-color 0.2s",
        }}
        onFocus={e => e.target.style.borderColor = color}
        onBlur={e => e.target.style.borderColor = "#e5e7eb"}
      />
      {hint && <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

// ── 차트 ───────────────────────────────────────────────────────────────────────
function CompareChart({ jeonseData, wolseData, selectedYear }) {
  const [hov, setHov] = useState(null);
  const W = 700, H = 210, PL = 58, PR = 14, PT = 14, PB = 28;
  const cW = W - PL - PR, cH = H - PT - PB;

  const maxY = Math.max(...jeonseData.map(d => d.totalAsset), ...wolseData.map(d => d.totalAsset), 1);
  const xS = y => PL + ((y - 1) / (jeonseData.length - 1 || 1)) * cW;
  const yS = v => PT + cH - (v / maxY) * cH;

  const vis = arr => arr.filter(d => d.year <= selectedYear);
  const toPath = (arr, key) => arr.map((d, i) => `${i === 0 ? "M" : "L"}${xS(d.year)},${yS(d[key])}`).join(" ");
  const toArea = (arr, key) => arr.length < 2 ? "" :
    `${toPath(arr, key)} L${xS(arr.at(-1).year)},${yS(0)} L${xS(arr[0].year)},${yS(0)} Z`;

  const ticks = [0, 0.5, 1].map(f => Math.round(maxY * f));
  const vJ = vis(jeonseData), vW = vis(wolseData);
  const hovJ = hov !== null ? jeonseData[hov] : null;
  const hovW = hov !== null ? wolseData[hov] : null;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}
        onMouseLeave={() => setHov(null)}>
        <defs>
          <linearGradient id="jG2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b45309" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#b45309" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="wG2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map(t => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={yS(t)} y2={yS(t)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 5} y={yS(t) + 3.5} textAnchor="end" fill="#9ca3af" fontSize="9">{formatKRW(t)}</text>
          </g>
        ))}
        {jeonseData.map(d => (
          <text key={d.year} x={xS(d.year)} y={H - 7} textAnchor="middle"
            fill={d.year <= selectedYear ? "#9ca3af" : "#d1d5db"} fontSize="8.5">{d.year}년</text>
        ))}

        {vJ.length > 1 && <>
          <path d={toArea(vJ, "totalAsset")} fill="url(#jG2)" />
          <path d={toPath(vJ, "totalAsset")} fill="none" stroke="#b45309" strokeWidth="2.5" />
        </>}
        {vW.length > 1 && <>
          <path d={toArea(vW, "totalAsset")} fill="url(#wG2)" />
          <path d={toPath(vW, "totalAsset")} fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="5 3" />
        </>}

        {jeonseData.map((d, i) => (
          <rect key={i} x={xS(d.year) - cW / (jeonseData.length * 2)} y={PT}
            width={cW / jeonseData.length} height={cH} fill="transparent"
            onMouseEnter={() => d.year <= selectedYear && setHov(i)} />
        ))}

        {hovJ && hovJ.year <= selectedYear && <>
          <line x1={xS(hovJ.year)} x2={xS(hovJ.year)} y1={PT} y2={PT + cH} stroke="#d1d5db" strokeWidth="1" />
          <circle cx={xS(hovJ.year)} cy={yS(hovJ.totalAsset)} r="4.5" fill="#b45309" stroke="white" strokeWidth="2" />
          {hovW && <circle cx={xS(hovW.year)} cy={yS(hovW.totalAsset)} r="4.5" fill="#2563eb" stroke="white" strokeWidth="2" />}
        </>}
      </svg>

      {hovJ && hovJ.year <= selectedYear && (
        <div style={{
          position: "absolute", top: 8, right: 8,
          background: "white", border: "1px solid #e5e7eb",
          borderRadius: 8, padding: "10px 14px", fontSize: 12, lineHeight: 2,
          boxShadow: "0 4px 16px rgba(0,0,0,0.1)", pointerEvents: "none",
        }}>
          <div style={{ color: "#374151", fontWeight: 700, marginBottom: 2 }}>{hovJ.year}년차</div>
          <div style={{ color: "#b45309" }}>🏠 전세: {formatKRW(hovJ.totalAsset)}원</div>
          {hovW && <div style={{ color: "#2563eb" }}>🏢 월세: {formatKRW(hovW.totalAsset)}원</div>}
          {hovW && (
            <div style={{
              fontSize: 11, color: hovJ.totalAsset > hovW.totalAsset ? "#b45309" : "#16a34a",
              borderTop: "1px solid #f3f4f6", paddingTop: 3, marginTop: 2, fontWeight: 600,
            }}>
              {hovJ.totalAsset > hovW.totalAsset
                ? `전세 +${formatKRW(hovJ.totalAsset - hovW.totalAsset)}원` 
                : `월세 +${formatKRW(hovW.totalAsset - hovJ.totalAsset)}원`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── 메인 ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [jDeposit, setJDeposit]       = useState(300000000);
  const [wDeposit, setWDeposit]       = useState(10000000);
  const [monthlyRent, setMonthlyRent] = useState(700000);
  const [monthlyExtra, setMonthlyExtra] = useState(500000);
  const [annualReturn, setAnnualReturn] = useState(10);
  const [years, setYears]             = useState(10);

  const jData = calcJeonse(jDeposit, monthlyExtra, annualReturn / 100, 30);
  const wData = calcWolse(jDeposit, wDeposit, monthlyRent, annualReturn / 100, 30);
  const lastJ = jData.find(d => d.year === years) || jData.at(-1);
  const lastW = wData.find(d => d.year === years) || wData.at(-1);

  const oppCost = Math.round(jDeposit * (Math.pow(1 + annualReturn / 100, years) - 1));
  const totalRent = monthlyRent * 12 * years;
  const monthlyOppCost = Math.round(jDeposit * (annualReturn / 100) / 12);
  const jWins = (lastJ?.totalAsset || 0) > (lastW?.totalAsset || 0);
  const diff = Math.abs((lastJ?.totalAsset || 0) - (lastW?.totalAsset || 0));

  const AMBER  = "#b45309";
  const BLUE   = "#2563eb";
  const GREEN  = "#16a34a";

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #fefce8 0%, #f0f9ff 100%)",
      fontFamily: "'Georgia', serif",
      color: "#1f2937",
      padding: "28px 16px 48px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Noto+Serif+KR:wght@400;600&display=swap');
        * { box-sizing: border-box; }
        input[type=range] { -webkit-appearance: none; appearance: none; }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%;
          background: currentColor; border: 2.5px solid white;
          cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
        input[type=number] { -moz-appearance: textfield; }
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; }
        .card {
          background: white;
          border-radius: 12px;
          padding: 20px;
          box-shadow: 0 1px 4px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04);
        }
        .year-btn {
          padding: 8px 16px; background: white;
          border: 1.5px solid #e5e7eb; color: #6b7280;
          cursor: pointer; font-family: inherit; font-size: 13px;
          border-radius: 6px; transition: all 0.15s; font-weight: 500;
        }
        .year-btn:hover { border-color: #b45309; color: #b45309; }
        .year-btn.active { background: #b45309; border-color: #b45309; color: white; font-weight: 700; }
        .insight-box {
          border-radius: 8px; padding: 12px 14px; font-size: 12px; line-height: 1.7;
        }
        .tag {
          display: inline-block; font-size: 10px; font-weight: 700;
          padding: 2px 7px; border-radius: 99px; letter-spacing: 0.05em;
        }
      `}</style>

      <div style={{ maxWidth: 820, margin: "0 auto" }}>

        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "#b45309", marginBottom: 8, textTransform: "uppercase", fontWeight: 600 }}>
            ◆ Opportunity Cost Calculator ◆
          </div>
          <h1 style={{
            fontFamily: "'Playfair Display', serif", fontWeight: 900,
            fontSize: "clamp(22px, 4.5vw, 40px)", margin: "0 0 6px",
            color: "#111827", lineHeight: 1.2,
          }}>
            전세 vs 월세 <span style={{ color: AMBER }}>기회비용</span> 계산기
          </h1>
          <p style={{ color: "#6b7280", fontSize: 13, margin: 0 }}>
            전세 보증금을 투자했다면? — 진짜 주거 비용을 계산해보세요
          </p>
        </div>

        {/* 기간 선택 */}
        <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 20, flexWrap: "wrap" }}>
          {[5, 7, 10, 15, 20, 30].map(y => (
            <button key={y} className={`year-btn ${years === y ? "active" : ""}`} onClick={() => setYears(y)}>{y}년</button>
          ))}
        </div>

        {/* 설정 패널 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 16 }}>

          {/* 전세 */}
          <div className="card" style={{ borderTop: `3px solid ${AMBER}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>🏠</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: AMBER, letterSpacing: "0.05em" }}>전세 설정</span>
            </div>
            <NumberInput label="전세 보증금" value={jDeposit} onChange={setJDeposit}
              min={10000000} max={1000000000} step={10000000} color={AMBER}
              hint="이 금액이 집주인에게 묶입니다" />
            <Slider label="매월 여유 투자금" value={monthlyExtra}
              min={0} max={2000000} step={100000}
              format={v => `${formatKRW(v)}원`} color={AMBER}
              hint="전세 거주 중 별도로 투자하는 금액" onChange={setMonthlyExtra} />
          </div>

          {/* 월세 */}
          <div className="card" style={{ borderTop: `3px solid ${BLUE}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>🏢</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: BLUE, letterSpacing: "0.05em" }}>월세 설정</span>
            </div>
            <NumberInput label="월세 보증금" value={wDeposit} onChange={setWDeposit}
              min={1000000} max={100000000} step={1000000} color={BLUE}
              hint="전세보증금과의 차액을 투자합니다" />
            <Slider label="월 임대료" value={monthlyRent}
              min={200000} max={3000000} step={50000}
              format={v => `${formatKRW(v)}원`} color={BLUE}
              onChange={setMonthlyRent} />
          </div>

          {/* 수익률 */}
          <div className="card" style={{ borderTop: `3px solid ${GREEN}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>📈</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: GREEN, letterSpacing: "0.05em" }}>투자 수익률</span>
            </div>
            <Slider label="연 투자 수익률 (S&P500 등)" value={annualReturn}
              min={3} max={15} step={0.5}
              format={v => `${v}%`} color={GREEN}
              hint="S&P500 역사적 평균 약 10%"
              onChange={setAnnualReturn} />
            <div className="insight-box" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <div style={{ color: "#166534" }}>
                💡 전세보증금 <strong style={{ color: AMBER }}>{fmtFull(jDeposit)}</strong>의<br />
                월 기회비용: <strong style={{ color: "#dc2626" }}>{fmtFull(monthlyOppCost)}</strong><br />
                {years}년 누적: <strong style={{ color: "#dc2626" }}>{fmtFull(oppCost)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* KPI */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <div className="card" style={{ borderTop: `3px solid ${AMBER}`, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#92400e", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
              🏠 전세 {years}년 후 순자산
            </div>
            <div style={{ fontSize: "clamp(20px, 3.5vw, 30px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: AMBER }}>
              <AnimatedNumber value={lastJ?.totalAsset || 0} />
            </div>
            <div style={{ fontSize: 11, color: "#92400e", marginTop: 5, background: "#fffbeb", borderRadius: 6, padding: "4px 8px", display: "inline-block" }}>
              보증금 {fmtFull(jDeposit)} + 투자수익 {fmtFull(lastJ?.investVal || 0)}
            </div>
          </div>
          <div className="card" style={{ borderTop: `3px solid ${BLUE}`, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#1e40af", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
              🏢 월세 {years}년 후 순자산
            </div>
            <div style={{ fontSize: "clamp(20px, 3.5vw, 30px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: BLUE }}>
              <AnimatedNumber value={lastW?.totalAsset || 0} />
            </div>
            <div style={{ fontSize: 11, color: "#1e40af", marginTop: 5, background: "#eff6ff", borderRadius: 6, padding: "4px 8px", display: "inline-block" }}>
              소액보증금 {fmtFull(wDeposit)} + 목돈투자 {fmtFull(lastW?.lumpsumVal || 0)}
            </div>
          </div>
        </div>

        {/* 판정 */}
        <div className="card" style={{
          marginBottom: 14,
          borderLeft: `5px solid ${jWins ? AMBER : BLUE}`,
          background: jWins ? "#fffbeb" : "#eff6ff",
          borderRadius: "0 12px 12px 0",
          padding: "16px 20px",
        }}>
          <div style={{ fontSize: 15, color: jWins ? AMBER : BLUE, fontWeight: 800, marginBottom: 6 }}>
            {jWins ? "🏠 전세가 더 유리합니다!" : "🏢 월세(+투자)가 더 유리합니다!"}
            <span className="tag" style={{
              marginLeft: 10, background: jWins ? AMBER : BLUE, color: "white",
            }}>{years}년 기준</span>
          </div>
          <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.8 }}>
            {years}년 후 순자산 기준 <strong style={{ color: jWins ? AMBER : BLUE }}>
              {jWins ? "전세" : "월세"}가 약 {fmtFull(diff)} 더 많습니다.
            </strong>
            <br />
            <span style={{ color: "#6b7280", fontSize: 12 }}>
              월세 총 지출 <strong style={{ color: "#dc2626" }}>{fmtFull(totalRent)}</strong>
              {" "} vs 전세 기회비용 <strong style={{ color: "#dc2626" }}>{fmtFull(oppCost)}</strong>
            </span>
          </div>
        </div>

        {/* 차트 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 10, letterSpacing: "0.08em" }}>
            연도별 순자산 비교 (hover로 확인)
          </div>
          <div style={{ display: "flex", gap: 18, justifyContent: "center", marginBottom: 10 }}>
            {[[AMBER, "전세 (보증금+투자)", false], [BLUE, "월세 (목돈투자 후)", true]].map(([c, l, d]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#374151" }}>
                <svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke={c} strokeWidth="2.5" strokeDasharray={d ? "5 3" : ""} /></svg>
                {l}
              </div>
            ))}
          </div>
          <CompareChart jeonseData={jData} wolseData={wData} selectedYear={years} />
        </div>

        {/* 기회비용 분석 4칸 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 14, letterSpacing: "0.08em" }}>
            ◆ 기회비용 분석 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            {[
              { icon: "💸", title: "전세 기회비용", value: fmtFull(oppCost), sub: `보증금 ${fmtFull(jDeposit)}을 ${annualReturn}% 투자 시`, color: "#dc2626", bg: "#fef2f2" },
              { icon: "🏢", title: "월세 총 지출", value: fmtFull(totalRent), sub: `월 ${fmtFull(monthlyRent)} × 12개월 × ${years}년`, color: "#dc2626", bg: "#fef2f2" },
              { icon: "📊", title: "월 기회비용", value: fmtFull(monthlyOppCost), sub: `보증금 연 ${annualReturn}% ÷ 12`, color: AMBER, bg: "#fffbeb" },
              { icon: "⚖️", title: "손익분기 월세", value: fmtFull(monthlyOppCost), sub: "이보다 낮은 월세라면 월세가 유리", color: GREEN, bg: "#f0fdf4" },
            ].map((item, i) => (
              <div key={i} style={{ background: item.bg, borderRadius: 8, padding: "14px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 22, marginBottom: 5 }}>{item.icon}</div>
                <div style={{ fontSize: 10.5, color: "#6b7280", fontWeight: 600, marginBottom: 5, letterSpacing: "0.05em" }}>{item.title}</div>
                <div style={{ fontSize: 16, fontFamily: "'Playfair Display', serif", fontWeight: 700, color: item.color, marginBottom: 4 }}>{item.value}</div>
                <div style={{ fontSize: 10, color: "#9ca3af", lineHeight: 1.5 }}>{item.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 원리 설명 */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 12, letterSpacing: "0.08em" }}>
            ◆ 이 계산기가 보여주는 것 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="insight-box" style={{ background: "#fffbeb", border: "1.5px solid #fde68a" }}>
              <div style={{ color: AMBER, fontWeight: 700, marginBottom: 5, fontSize: 13 }}>🏠 전세의 숨겨진 비용</div>
              <div style={{ color: "#78350f", fontSize: 12, lineHeight: 1.7 }}>
                보증금은 "공짜"가 아닙니다.<br />
                그 돈을 투자했다면 벌었을 수익이<br />
                바로 <strong>기회비용</strong>입니다.
              </div>
            </div>
            <div className="insight-box" style={{ background: "#eff6ff", border: "1.5px solid #bfdbfe" }}>
              <div style={{ color: BLUE, fontWeight: 700, marginBottom: 5, fontSize: 13 }}>🏢 월세의 숨겨진 기회</div>
              <div style={{ color: "#1e3a5f", fontSize: 12, lineHeight: 1.7 }}>
                전세-월세 보증금 <strong>차액을 투자</strong>하면<br />
                목돈이 복리로 굴러갑니다.<br />
                투자 수익이 월세를 상쇄할 수 있습니다.
              </div>
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", fontSize: 10.5, color: "#d1d5db", lineHeight: 1.7 }}>
          ※ 투자 수익률은 가정값이며 실제 수익을 보장하지 않습니다. 세금·관리비·이사비 등은 미반영.<br />
          본 계산기는 참고용이며 투자 결정은 본인 책임입니다.
        </div>
      </div>
    </div>
  );
}
