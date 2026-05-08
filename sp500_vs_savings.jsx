import { useState, useEffect, useRef } from "react";

// ── 계산 로직 ──────────────────────────────────────────────────────────────────
function calcStockInvestment(monthly, annualReturn, dividendYield, taxRate, years) {
  const mr = annualReturn / 12;
  let principal = 0;
  let portfolioValue = 0;
  let totalTaxPaid = 0;
  const data = [];

  for (let y = 1; y <= years; y++) {
    for (let m = 1; m <= 12; m++) {
      principal += monthly;
      portfolioValue = portfolioValue * (1 + mr) + monthly;
    }

    const annualDividend = portfolioValue * dividendYield;
    const dividendTax = annualDividend * taxRate;
    portfolioValue -= dividendTax;
    totalTaxPaid += dividendTax;

    data.push({
      year: y,
      principal,
      portfolioValue: Math.round(portfolioValue),
      totalTaxPaid: Math.round(totalTaxPaid),
      gain: Math.round(portfolioValue - principal),
    });
  }
  return data;
}

function calcSavings(monthly, annualReturn, taxRate, years) {
  const mr = annualReturn / 12;
  let principal = 0;
  let portfolioValue = 0;
  let totalTaxPaid = 0;
  const data = [];

  for (let y = 1; y <= years; y++) {
    for (let m = 1; m <= 12; m++) {
      principal += monthly;
      portfolioValue = portfolioValue * (1 + mr) + monthly;
    }

    const annualInterest = portfolioValue * annualReturn;
    const interestTax = annualInterest * taxRate;
    portfolioValue -= interestTax;
    totalTaxPaid += interestTax;

    data.push({
      year: y,
      principal,
      portfolioValue: Math.round(portfolioValue),
      totalTaxPaid: Math.round(totalTaxPaid),
      gain: Math.round(portfolioValue - principal),
    });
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

// ── 차트 ───────────────────────────────────────────────────────────────────────
function CompareChart({ stockData, savingsData, selectedYear }) {
  const [hov, setHov] = useState(null);
  const W = 700, H = 210, PL = 58, PR = 14, PT = 14, PB = 28;
  const cW = W - PL - PR, cH = H - PT - PB;

  const maxY = Math.max(...stockData.map(d => d.portfolioValue), ...savingsData.map(d => d.portfolioValue), 1);
  const xS = y => PL + ((y - 1) / (stockData.length - 1 || 1)) * cW;
  const yS = v => PT + cH - (v / maxY) * cH;

  const vis = arr => arr.filter(d => d.year <= selectedYear);
  const toPath = (arr, key) => arr.map((d, i) => `${i === 0 ? "M" : "L"}${xS(d.year)},${yS(d[key])}`).join(" ");
  const toArea = (arr, key) => arr.length < 2 ? "" :
    `${toPath(arr, key)} L${xS(arr.at(-1).year)},${yS(0)} L${xS(arr[0].year)},${yS(0)} Z`;

  const ticks = [0, 0.5, 1].map(f => Math.round(maxY * f));
  const vS = vis(stockData), vSa = vis(savingsData);
  const hovS = hov !== null ? stockData[hov] : null;
  const hovSa = hov !== null ? savingsData[hov] : null;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}
        onMouseLeave={() => setHov(null)}>
        <defs>
          <linearGradient id="sG2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="saG2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dc2626" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map(t => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={yS(t)} y2={yS(t)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 5} y={yS(t) + 3.5} textAnchor="end" fill="#9ca3af" fontSize="9">{formatKRW(t)}</text>
          </g>
        ))}
        {stockData.map(d => (
          <text key={d.year} x={xS(d.year)} y={H - 7} textAnchor="middle"
            fill={d.year <= selectedYear ? "#9ca3af" : "#d1d5db"} fontSize="8.5">{d.year}년</text>
        ))}

        {vS.length > 1 && <>
          <path d={toArea(vS, "portfolioValue")} fill="url(#sG2)" />
          <path d={toPath(vS, "portfolioValue")} fill="none" stroke="#16a34a" strokeWidth="2.5" />
        </>}
        {vSa.length > 1 && <>
          <path d={toArea(vSa, "portfolioValue")} fill="url(#saG2)" />
          <path d={toPath(vSa, "portfolioValue")} fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 3" />
        </>}

        {stockData.map((d, i) => (
          <rect key={i} x={xS(d.year) - cW / (stockData.length * 2)} y={PT}
            width={cW / stockData.length} height={cH} fill="transparent"
            onMouseEnter={() => d.year <= selectedYear && setHov(i)} />
        ))}

        {hovS && hovS.year <= selectedYear && <>
          <line x1={xS(hovS.year)} x2={xS(hovS.year)} y1={PT} y2={PT + cH} stroke="#d1d5db" strokeWidth="1" />
          <circle cx={xS(hovS.year)} cy={yS(hovS.portfolioValue)} r="4.5" fill="#16a34a" stroke="white" strokeWidth="2" />
          {hovSa && <circle cx={xS(hovSa.year)} cy={yS(hovSa.portfolioValue)} r="4.5" fill="#dc2626" stroke="white" strokeWidth="2" />}
        </>}
      </svg>

      {hovS && hovS.year <= selectedYear && (
        <div style={{
          position: "absolute", top: 8, right: 8,
          background: "white", border: "1px solid #e5e7eb",
          borderRadius: 8, padding: "10px 14px", fontSize: 12, lineHeight: 2,
          boxShadow: "0 4px 16px rgba(0,0,0,0.1)", pointerEvents: "none",
        }}>
          <div style={{ color: "#374151", fontWeight: 700, marginBottom: 2 }}>{hovS.year}년차</div>
          <div style={{ color: "#16a34a" }}>📈 주식: {formatKRW(hovS.portfolioValue)}원</div>
          {hovSa && <div style={{ color: "#dc2626" }}>🏦 저축: {formatKRW(hovSa.portfolioValue)}원</div>}
          {hovSa && (
            <div style={{
              fontSize: 11, color: hovS.portfolioValue > hovSa.portfolioValue ? "#16a34a" : "#dc2626",
              borderTop: "1px solid #f3f4f6", paddingTop: 3, marginTop: 2, fontWeight: 600,
            }}>
              {hovS.portfolioValue > hovSa.portfolioValue
                ? `주식 +${formatKRW(hovS.portfolioValue - hovSa.portfolioValue)}원` 
                : `저축 +${formatKRW(hovSa.portfolioValue - hovS.portfolioValue)}원`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── 메인 ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [monthly, setMonthly] = useState(500000);
  const [annualReturn, setAnnualReturn] = useState(10);
  const [dividendYield, setDividendYield] = useState(1.5);
  const [savingsRate, setSavingsRate] = useState(3.5);
  const [years, setYears] = useState(20);

  const stockData = calcStockInvestment(monthly, annualReturn / 100, dividendYield / 100, 0.154, years);
  const savingsData = calcSavings(monthly, savingsRate / 100, 0.154, years);
  const lastStock = stockData.find(d => d.year === years) || stockData.at(-1);
  const lastSavings = savingsData.find(d => d.year === years) || savingsData.at(-1);

  const stockWins = (lastStock?.portfolioValue || 0) > (lastSavings?.portfolioValue || 0);
  const diff = Math.abs((lastStock?.portfolioValue || 0) - (lastSavings?.portfolioValue || 0));

  const GREEN = "#16a34a";
  const RED = "#dc2626";

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #f0fdf4 0%, #fef2f2 100%)",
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
        .year-btn:hover { border-color: #16a34a; color: #16a34a; }
        .year-btn.active { background: #16a34a; border-color: #16a34a; color: white; font-weight: 700; }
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
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "#16a34a", marginBottom: 8, textTransform: "uppercase", fontWeight: 600 }}>
            ◆ Investment vs Savings ◆
          </div>
          <h1 style={{
            fontFamily: "'Playfair Display', serif", fontWeight: 900,
            fontSize: "clamp(22px, 4.5vw, 40px)", margin: "0 0 6px",
            color: "#111827", lineHeight: 1.2,
          }}>
            S&P500 vs <span style={{ color: GREEN }}>저축</span> 수익률 비교
          </h1>
          <p style={{ color: "#6b7280", fontSize: 13, margin: 0 }}>
            주식 투자와 예적금 중 어느 것이 더 유리할까요?
          </p>
        </div>

        {/* 기간 선택 */}
        <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 20, flexWrap: "wrap" }}>
          {[5, 10, 15, 20, 25, 30].map(y => (
            <button key={y} className={`year-btn ${years === y ? "active" : ""}`} onClick={() => setYears(y)}>{y}년</button>
          ))}
        </div>

        {/* 설정 패널 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 16 }}>

          {/* 주식 설정 */}
          <div className="card" style={{ borderTop: `3px solid ${GREEN}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>📈</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: GREEN, letterSpacing: "0.05em" }}>주식 투자</span>
            </div>
            <Slider label="월 납입액" value={monthly}
              min={100000} max={2000000} step={100000}
              format={v => `${formatKRW(v)}원`} color={GREEN}
              hint="매월 주식에 투자하는 금액" onChange={setMonthly} />
            <Slider label="연 투자 수익률" value={annualReturn}
              min={3} max={15} step={0.5}
              format={v => `${v}%`} color={GREEN}
              hint="S&P500 역사적 평균 약 10%" onChange={setAnnualReturn} />
            <Slider label="배당 수익률" value={dividendYield}
              min={0} max={3} step={0.1}
              format={v => `${v}%`} color={GREEN}
              hint="S&P500 현재 약 1.5%" onChange={setDividendYield} />
          </div>

          {/* 저축 설정 */}
          <div className="card" style={{ borderTop: `3px solid ${RED}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>🏦</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: RED, letterSpacing: "0.05em" }}>예적금</span>
            </div>
            <Slider label="월 저축액" value={monthly}
              min={100000} max={2000000} step={100000}
              format={v => `${formatKRW(v)}원`} color={RED}
              hint="매월 예적금에 저축하는 금액" onChange={setMonthly} />
            <Slider label="연 이자율" value={savingsRate}
              min={1} max={7} step={0.1}
              format={v => `${v}%`} color={RED}
              hint="현재 예적금 금리" onChange={setSavingsRate} />
            <div className="insight-box" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
              <div style={{ color: "#991b1b" }}>
                💡 세후 수익률: <strong style={{ color: RED }}>{(savingsRate * 0.846).toFixed(1)}%</strong><br />
                (이자소득세 15.4% 적용)
              </div>
            </div>
          </div>

          {/* 비교 분석 */}
          <div className="card" style={{ borderTop: `3px solid #6b7280` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 20 }}>⚖️</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#6b7280", letterSpacing: "0.05em" }}>비교 분석</span>
            </div>
            <div className="insight-box" style={{ background: "#f9fafb", border: "1px solid #e5e7eb", marginBottom: 12 }}>
              <div style={{ color: "#374151", fontSize: 12, lineHeight: 1.6 }}>
                <strong style={{ color: GREEN }}>📈 주식 투자:</strong> 높은 수익률 기대<br />
                <strong style={{ color: RED }}>🏦 예적금:</strong> 안정적인 수익 보장<br />
                <strong style={{ color: "#6b7280" }}>⚖️ 세금:</strong> 주식 배당세 15.4%, 저축 이자세 15.4%
              </div>
            </div>
            <div className="insight-box" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
              <div style={{ color: "#166534" }}>
                📊 <strong style={{ color: GREEN }}>{annualReturn}%</strong> vs <strong style={{ color: RED }}>{savingsRate}%</strong><br />
                수익률 차이: <strong style={{ color: GREEN }}>{(annualReturn - savingsRate).toFixed(1)}%</strong>
              </div>
            </div>
          </div>
        </div>

        {/* KPI */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <div className="card" style={{ borderTop: `3px solid ${GREEN}`, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#14532d", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
              📈 주식 {years}년 후 자산
            </div>
            <div style={{ fontSize: "clamp(20px, 3.5vw, 30px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: GREEN }}>
              <AnimatedNumber value={lastStock?.portfolioValue || 0} />
            </div>
            <div style={{ fontSize: 11, color: "#14532d", marginTop: 5, background: "#f0fdf4", borderRadius: 6, padding: "4px 8px", display: "inline-block" }}>
              원금 {fmtFull(monthly * 12 * years)} + 수익 {fmtFull(lastStock?.gain || 0)}
            </div>
          </div>
          <div className="card" style={{ borderTop: `3px solid ${RED}`, textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "#7f1d1d", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
              🏦 저축 {years}년 후 자산
            </div>
            <div style={{ fontSize: "clamp(20px, 3.5vw, 30px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: RED }}>
              <AnimatedNumber value={lastSavings?.portfolioValue || 0} />
            </div>
            <div style={{ fontSize: 11, color: "#7f1d1d", marginTop: 5, background: "#fef2f2", borderRadius: 6, padding: "4px 8px", display: "inline-block" }}>
              원금 {fmtFull(monthly * 12 * years)} + 이자 {fmtFull(lastSavings?.gain || 0)}
            </div>
          </div>
        </div>

        {/* 판정 */}
        <div className="card" style={{
          marginBottom: 14,
          borderLeft: `5px solid ${stockWins ? GREEN : RED}`,
          background: stockWins ? "#f0fdf4" : "#fef2f2",
          borderRadius: "0 12px 12px 0",
          padding: "16px 20px",
        }}>
          <div style={{ fontSize: 15, color: stockWins ? GREEN : RED, fontWeight: 800, marginBottom: 6 }}>
            {stockWins ? "📈 주식 투자가 더 유리합니다!" : "🏦 저축이 더 안정적입니다!"}
            <span className="tag" style={{
              marginLeft: 10, background: stockWins ? GREEN : RED, color: "white",
            }}>{years}년 기준</span>
          </div>
          <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.8 }}>
            {years}년 후 자산 기준 <strong style={{ color: stockWins ? GREEN : RED }}>
              {stockWins ? "주식" : "저축"}이 약 {fmtFull(diff)} 더 많습니다.
            </strong>
            <br />
            <span style={{ color: "#6b7280", fontSize: 12 }}>
              연 수익률: 주식 {annualReturn}% vs 저축 {savingsRate}%
            </span>
          </div>
        </div>

        {/* 차트 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 10, letterSpacing: "0.08em" }}>
            연도별 자산 비교 (hover로 확인)
          </div>
          <div style={{ display: "flex", gap: 18, justifyContent: "center", marginBottom: 10 }}>
            {[[GREEN, "주식 투자", false], [RED, "예적금", true]].map(([c, l, d]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#374151" }}>
                <svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke={c} strokeWidth="2.5" strokeDasharray={d ? "5 3" : ""} /></svg>
                {l}
              </div>
            ))}
          </div>
          <CompareChart stockData={stockData} savingsData={savingsData} selectedYear={years} />
        </div>

        {/* 위험 분석 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 14, letterSpacing: "0.08em" }}>
            ◆ 위험성 분석 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            {[
              { icon: "📈", title: "주식 투자", value: "높음", sub: "변동성 크고 원금 손실 가능", color: GREEN, bg: "#f0fdf4" },
              { icon: "🏦", title: "예적금", value: "낮음", sub: "원금 보장 및 안정적 수익", color: RED, bg: "#fef2f2" },
              { icon: "⏰", title: "투자 기간", value: "중요", sub: "장기투자일수록 주식 유리", color: "#6b7280", bg: "#f9fafb" },
              { icon: "🎯", title: "분산 투자", value: "권장", sub: "주식+저축 균형 추천", color: "#2563eb", bg: "#eff6ff" },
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
            ◆ 투자 원리 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="insight-box" style={{ background: "#f0fdf4", border: "1.5px solid #bbf7d0" }}>
              <div style={{ color: GREEN, fontWeight: 700, marginBottom: 5, fontSize: 13 }}>📈 주식의 힘</div>
              <div style={{ color: "#14532d", fontSize: 12, lineHeight: 1.7 }}>
                복리 효과로 장기간 큰 수익<br />
                기업 성장에 따른 자산 증가<br />
                배당으로 추가 수익 창출
              </div>
            </div>
            <div className="insight-box" style={{ background: "#fef2f2", border: "1.5px solid #fecaca" }}>
              <div style={{ color: RED, fontWeight: 700, marginBottom: 5, fontSize: 13 }}>🏦 저축의 안정</div>
              <div style={{ color: "#7f1d1d", fontSize: 12, lineHeight: 1.7 }}>
                원금 손실 없는 안전성<br />
                예측 가능한 수익률<br />
                심리적 안정감 제공
              </div>
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", fontSize: 10.5, color: "#d1d5db", lineHeight: 1.7 }}>
          ※ 과거 수익률이 미래를 보장하지 않습니다. 세금·인플레이션 등은 미반영.<br />
          본 계산기는 참고용이며 투자 결정은 본인 책임입니다.
        </div>
      </div>
    </div>
  );
}
