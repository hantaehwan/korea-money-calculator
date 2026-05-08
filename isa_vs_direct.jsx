import { useState, useEffect, useRef } from "react";

// ─────────────────────────────────────────────────────────────────
// 세금 구조 (2025년 기준)
//
// [ISA 중개형 - 국내상장 S&P500 ETF (TIGER 미국S&P500 등)]
//   - 매매차익: 3년 만기 시 손익통산 후 비과세 200만원 (서민형 400만원)
//   - 초과분: 9.9% 분리과세 (일반 15.4% 대비 절세)
//   - 배당: 동일하게 손익통산 후 과세 (원래 15.4% → ISA에서 9.9%)
//   - 연 납입한도: 2000만원 (총 1억원)
//   - 의무보유: 3년
//   - 금융소득종합과세: 해당 없음 (분리과세로 종결)
//
// [해외 직투 - 미국 상장 SPY/VOO 등]
//   - 매매차익: 양도소득세 22% (연 250만원 비과세 공제)
//   - 배당: 미국에서 15% 원천징수 → 한국 15.4%보다 낮아 추가납부 없음
//   - 손익통산: 해외주식 간 가능
//   - 금융소득종합과세: 양도소득이므로 해당 없음
//   - 매년 5월 직접 신고 필요
// ─────────────────────────────────────────────────────────────────

// ISA: 매년 적립, 3년마다 정산 (비과세 + 9.9%)
function calcISA(monthly, annualReturn, years, isaSavingType, dividendYield) {
  const mr = annualReturn / 12; // 수익률만 복리 계산
  const nonTaxLimit = isaSavingType === "서민형" ? 4000000 : 2000000;
  const TAX_RATE = 0.099;
  const DIV_TAX = 0.099; // ISA에서도 배당은 9.9% 과세

  let principal = 0;
  let portfolioValue = 0;
  let totalTaxPaid = 0;
  let totalDividendTax = 0;
  const data = [];

  for (let y = 1; y <= years; y++) {
    // 1년간 원금 적립 및 수익 복리 운용
    for (let m = 1; m <= 12; m++) {
      principal += monthly;
      portfolioValue = portfolioValue * (1 + mr) + monthly;
    }

    // 연간 배당세 계산 (ISA에서는 배당도 9.9% 과세)
    const annualDividend = portfolioValue * dividendYield;
    const dividendTax = annualDividend * DIV_TAX;
    totalDividendTax += dividendTax;
    portfolioValue -= dividendTax;

    // 3년 주기 또는 마지막 해에만 손익통산 후 정산
    if (y % 3 === 0 || y === years) {
      const totalGain = portfolioValue - principal; // 매매차익 + 배당금 합산
      
      if (totalGain > nonTaxLimit) {
        const cycleTax = (totalGain - nonTaxLimit) * TAX_RATE;
        portfolioValue -= cycleTax; // 정산 시점에만 세금 차감
        totalTaxPaid += cycleTax;
      }
    }

    data.push({
      year: y,
      principal,
      portfolioValue: Math.round(portfolioValue),
      totalTaxPaid: Math.round(totalTaxPaid + totalDividendTax),
      gain: Math.round(portfolioValue - principal),
    });
  }
  return data;
}

// ─────────────────────────────────────────────────────────────────────────────
// 해외 직투 계산 - 두 가지 모드
//
// [모드 A: 장기보유 - 팔 때만 납부]
//   - 매년 매도 없음 → 양도세 0 (과세이연 극대화)
//   - 최종 매도 시 한번에 22% 납부 (250만원 1회만 공제)
//   - 복리 효과 극대화되지만 마지막에 세금 폭탄
//
// [모드 B: 절세 전략 - 매년 250만원 공제 활용]
//   - 매년 말 "수익 250만원치" 매도 후 즉시 재매수 (Tax-Loss/Gain Harvesting)
//   - 250만원 비과세 공제를 매년 사용 → 세금 0원
//   - 250만원 초과 수익 발생분은 22% 납부
//   - 장기적으로 취득가액이 올라가 나중에 낼 세금이 줄어드는 효과
// ─────────────────────────────────────────────────────────────────────────────
function calcDirect(monthly, annualReturn, years, dividendYield, useHarvesting) {
  const mr = annualReturn / 12;
  const TAX_RATE = 0.22;
  const ANNUAL_DEDUCTION = 2500000;
  const DIV_TAX = 0.15;

  let principal = 0;
  let portfolioValue = 0;
  let costBasis = 0;       // 세금 계산용 취득가액
  let totalTaxPaid = 0;
  let totalDividendTax = 0;
  const data = [];

  for (let y = 1; y <= years; y++) {
    // 월별 복리 적립
    for (let m = 1; m <= 12; m++) {
      principal += monthly;
      costBasis += monthly;
      portfolioValue = portfolioValue * (1 + mr) + monthly;
    }

    // 배당세 (미국 15% 원천징수)
    const annualDividend = portfolioValue * dividendYield;
    const dividendTax = annualDividend * DIV_TAX;
    totalDividendTax += dividendTax;
    portfolioValue -= dividendTax;

    // ── 절세 전략: 매년 연말에 전체 포지션을 팔았다 재매수 ──
    // 핵심: 전체 매도 → 양도세 정산 → 재매수로 취득가액을 현재가로 리셋
    // 이렇게 하면 250만원까지는 비과세, 초과분은 22% 납부하지만
    // 취득가액이 현재 시가로 올라가서 다음 해부터 쌓이는 미실현수익이 줄어듦
    if (useHarvesting) {
      const totalGain = portfolioValue - costBasis;
      if (totalGain > 0) {
        // 250만원 공제 후 세금 납부
        const taxableGain = Math.max(totalGain - ANNUAL_DEDUCTION, 0);
        const yearTax = taxableGain * TAX_RATE;
        totalTaxPaid += yearTax;
        portfolioValue -= yearTax;
        // 재매수: 취득가액을 현재 포트폴리오 가치로 리셋
        costBasis = portfolioValue;
      }
    }

    data.push({
      year: y,
      principal,
      portfolioValue: Math.round(portfolioValue),
      costBasis: Math.round(costBasis),
      totalTaxPaid: Math.round(totalTaxPaid + totalDividendTax),
      gain: Math.round(portfolioValue - principal),
    });
  }

  // 최종 매도 시 잔여 양도세
  const lastD = data[data.length - 1];
  const finalGain = lastD.portfolioValue - lastD.costBasis;

  // harvesting 전략: 연중 250만 공제를 이미 매년 썼으므로 잔여분에 공제 없이 22%
  // 장기보유: 공제 1회(250만) 후 22%
  const finalTaxable = useHarvesting
    ? Math.max(finalGain, 0)
    : Math.max(finalGain - ANNUAL_DEDUCTION, 0);
  const finalTax = finalTaxable * TAX_RATE;

  lastD.finalTax = Math.round(finalTax);
  lastD.afterTaxValue = Math.round(lastD.portfolioValue - finalTax);
  lastD.totalTaxPaid = Math.round(lastD.totalTaxPaid + finalTax);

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
  if (Math.abs(v) >= 1e8) return `${(v / 1e8).toFixed(2)}억원`;
  if (Math.abs(v) >= 1e4) return `${Math.round(v / 1e4)}만원`;
  return `${v.toLocaleString()}원`;
}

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

function Slider({ label, value, min, max, step, onChange, format, color, hint }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: "#555", fontWeight: 500 }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 700, color }}>{format(value)}</span>
      </div>
      <div style={{ position: "relative", height: 6, background: "#e5e7eb", borderRadius: 3 }}>
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: "100%", background: color, borderRadius: 3 }} />
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(Number(e.target.value))}
          style={{ position: "absolute", top: "50%", left: 0, width: "100%", transform: "translateY(-50%)", appearance: "none", background: "transparent", cursor: "pointer", margin: 0 }} />
      </div>
      {hint && <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

// ── 차트 ───────────────────────────────────────────────────────────
function CompareChart({ isaData, directData, holdData, selectedYear }) {
  const [hov, setHov] = useState(null);
  const W = 700, H = 220, PL = 58, PR = 14, PT = 14, PB = 28;
  const cW = W - PL - PR, cH = H - PT - PB;

  const allD = holdData || directData;
  const allVals = [...isaData.map(d => d.portfolioValue), ...directData.map(d => d.portfolioValue), ...allD.map(d => d.portfolioValue)];
  const maxY = Math.max(...allVals, 1);
  const xS = i => PL + (i / (isaData.length - 1)) * cW;
  const yS = v => PT + cH - (v / maxY) * cH;

  const visI = isaData.filter(d => d.year <= selectedYear);
  const visD = directData.filter(d => d.year <= selectedYear);
  const visH = allD.filter(d => d.year <= selectedYear);

  const toPath = (arr, key) => arr.map((d, i) => `${i === 0 ? "M" : "L"}${xS(d.year - 1)},${yS(d[key])}`).join(" ");
  const toArea = (arr, key) => arr.length < 2 ? "" :
    `${toPath(arr, key)} L${xS(arr.at(-1).year - 1)},${yS(0)} L${xS(arr[0].year - 1)},${yS(0)} Z`;

  const ticks = [0, 0.5, 1].map(f => Math.round(maxY * f));

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}
        onMouseLeave={() => setHov(null)}>
        <defs>
          <linearGradient id="iG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="dG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map(t => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={yS(t)} y2={yS(t)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 5} y={yS(t) + 4} textAnchor="end" fill="#9ca3af" fontSize="9">{formatKRW(t)}</text>
          </g>
        ))}
        {isaData.filter((_, i) => i % 4 === 3 || i === 0).map(d => (
          <text key={d.year} x={xS(d.year - 1)} y={H - 7} textAnchor="middle"
            fill={d.year <= selectedYear ? "#9ca3af" : "#e5e7eb"} fontSize="8.5">{d.year}년</text>
        ))}

        {visI.length > 1 && <>
          <path d={toArea(visI, "portfolioValue")} fill="url(#iG)" />
          <path d={toPath(visI, "portfolioValue")} fill="none" stroke="#16a34a" strokeWidth="2.5" />
        </>}
        {visH.length > 1 && <>
          <path d={toPath(visH, "portfolioValue")} fill="none" stroke="#2563eb" strokeWidth="1.5" strokeDasharray="5 3" />
        </>}
        {visD.length > 1 && <>
          <path d={toArea(visD, "portfolioValue")} fill="url(#dG)" />
          <path d={toPath(visD, "portfolioValue")} fill="none" stroke="#7c3aed" strokeWidth="2" />
        </>}

        {isaData.map((d, i) => (
          <rect key={i} x={xS(i) - cW / (isaData.length * 2)} y={PT}
            width={cW / isaData.length} height={cH} fill="transparent"
            onMouseEnter={() => d.year <= selectedYear && setHov(i)} />
        ))}

        {hov !== null && isaData[hov]?.year <= selectedYear && (() => {
          const id = isaData[hov], dd = directData[hov], dh = allD[hov];
          return <>
            <line x1={xS(hov)} x2={xS(hov)} y1={PT} y2={PT + cH} stroke="#d1d5db" strokeWidth="1" />
            <circle cx={xS(hov)} cy={yS(id.portfolioValue)} r="4" fill="#16a34a" stroke="white" strokeWidth="2" />
            <circle cx={xS(hov)} cy={yS(dh.portfolioValue)} r="4" fill="#2563eb" stroke="white" strokeWidth="2" />
            <circle cx={xS(hov)} cy={yS(dd.portfolioValue)} r="4" fill="#7c3aed" stroke="white" strokeWidth="2" />
          </>;
        })()}
      </svg>

      {hov !== null && isaData[hov]?.year <= selectedYear && (() => {
        const id = isaData[hov], dd = directData[hov], dh = allD[hov];
        return (
          <div style={{
            position: "absolute", top: 8, right: 8,
            background: "white", border: "1px solid #e5e7eb",
            borderRadius: 8, padding: "10px 14px", fontSize: 11, lineHeight: 2,
            boxShadow: "0 4px 16px rgba(0,0,0,0.1)", pointerEvents: "none",
          }}>
            <div style={{ color: "#374151", fontWeight: 700, marginBottom: 2 }}>{id.year}년차</div>
            <div style={{ color: "#16a34a" }}>🏦 ISA: {formatKRW(id.portfolioValue)}원</div>
            <div style={{ color: "#2563eb" }}>🌏 직투(장기): {formatKRW(dh.portfolioValue)}원</div>
            <div style={{ color: "#7c3aed" }}>🌏 직투(절세): {formatKRW(dd.portfolioValue)}원</div>
          </div>
        );
      })()}
    </div>
  );
}

// ── 세금 비교 바 ───────────────────────────────────────────────────
function TaxBar({ label, tax, total, color }) {
  const pct = total > 0 ? (tax / total) * 100 : 0;
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
        <span style={{ color: "#374151" }}>{label}</span>
        <span style={{ color, fontWeight: 700 }}>세금 {fmtFull(tax)} ({pct.toFixed(1)}%)</span>
      </div>
      <div style={{ height: 10, background: "#f3f4f6", borderRadius: 5, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 5, transition: "width 0.5s ease" }} />
      </div>
    </div>
  );
}

// ── 메인 ──────────────────────────────────────────────────────────
const MONTHLY_OPTIONS = [100000, 200000, 300000, 500000, 700000, 1000000];
const YEAR_OPTIONS = [5, 10, 15, 20, 30];

function Pill({ active, label, onClick, color }) {
  return (
    <button onClick={onClick} style={{
      background: active ? (color || "#16a34a") : "white",
      border: `1.5px solid ${active ? (color || "#16a34a") : "#e5e7eb"}`,
      color: active ? "white" : "#6b7280",
      padding: "6px 12px", borderRadius: 6, cursor: "pointer",
      fontFamily: "inherit", fontSize: 12.5, fontWeight: active ? 700 : 400,
      transition: "all 0.15s", whiteSpace: "nowrap",
    }}>{label}</button>
  );
}

export default function App() {
  const [monthly, setMonthly]           = useState(300000);
  const [annualReturn, setAnnualReturn]   = useState(10);
  const [dividendYield, setDividendYield] = useState(1.5);
  const [isaType, setIsaType]             = useState("일반형");
  const [years, setYears]                 = useState(20);

  const isaData        = calcISA(monthly, annualReturn / 100, 30, isaType, dividendYield / 100);
  const directDataHold = calcDirect(monthly, annualReturn / 100, 30, dividendYield / 100, false);
  const directDataHarv = calcDirect(monthly, annualReturn / 100, 30, dividendYield / 100, true);

  const lastISA  = isaData.find(d => d.year === years) || isaData.at(-1);
  const lastHold = directDataHold.find(d => d.year === years) || directDataHold.at(-1);
  const lastHarv = directDataHarv.find(d => d.year === years) || directDataHarv.at(-1);

  const isaAfterTax  = lastISA.portfolioValue;
  const holdAfterTax = lastHold.afterTaxValue ?? Math.round(lastHold.portfolioValue - Math.max((lastHold.portfolioValue - lastHold.costBasis) - 2500000, 0) * 0.22);
  const harvAfterTax = lastHarv.afterTaxValue ?? Math.round(lastHarv.portfolioValue - Math.max((lastHarv.portfolioValue - lastHarv.costBasis) - 2500000, 0) * 0.22);

  const maxVal = Math.max(isaAfterTax, holdAfterTax, harvAfterTax);
  const winner = maxVal === isaAfterTax ? "ISA" : maxVal === harvAfterTax ? "직투(절세전략)" : "직투(장기보유)";
  const totalInvested = monthly * 12 * years;

  const fmtM = v => `${v / 10000}만원`;
  const nonTaxLimit = isaType === "서민형" ? 400 : 200;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%)",
      fontFamily: "'Georgia', serif",
      color: "#1f2937",
      padding: "28px 14px 48px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Noto+Serif+KR:wght@400;600&display=swap');
        * { box-sizing: border-box; }
        input[type=range] { -webkit-appearance: none; appearance: none; }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%;
          background: currentColor; border: 2.5px solid white; cursor: pointer;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
        .card { background: white; border-radius: 12px; padding: 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04); }
        .tax-tag { display: inline-block; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 99px; }
      `}</style>

      <div style={{ maxWidth: 820, margin: "0 auto" }}>

        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "#16a34a", marginBottom: 7, textTransform: "uppercase", fontWeight: 600 }}>
            ◆ Tax-Efficient Investing ◆
          </div>
          <h1 style={{
            fontFamily: "'Playfair Display', serif", fontWeight: 900,
            fontSize: "clamp(20px, 4vw, 38px)", margin: "0 0 6px", color: "#111827", lineHeight: 1.2,
          }}>
            ISA 계좌 vs 해외 직투 <span style={{ color: "#16a34a" }}>세금 비교</span>
          </h1>
          <p style={{ color: "#6b7280", fontSize: 12.5, margin: 0 }}>
            S&P500 투자 시 어느 방식이 세후 수익이 더 많을까? (2025년 세법 기준)
          </p>
        </div>

        {/* 세금 구조 요약 배너 */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <div className="card" style={{ borderTop: "3px solid #16a34a", padding: "14px 16px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#16a34a", marginBottom: 8 }}>🏦 ISA 중개형 (국내상장 ETF)</div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: 1.9 }}>
              <span className="tax-tag" style={{ background: "#dcfce7", color: "#16a34a" }}>비과세</span>{" "}
              매매차익 {nonTaxLimit}만원까지 0%<br />
              <span className="tax-tag" style={{ background: "#fef9c3", color: "#92400e" }}>분리과세</span>{" "}
              초과분 <strong>9.9%</strong> (일반 15.4%)<br />
              <span className="tax-tag" style={{ background: "#fee2e2", color: "#dc2626" }}>종합과세 없음</span>{" "}
              분리과세로 종결<br />
              <span style={{ color: "#9ca3af", fontSize: 10.5 }}>연 납입한도 2,000만원 / 의무보유 3년</span>
            </div>
          </div>
          <div className="card" style={{ borderTop: "3px solid #2563eb", padding: "14px 16px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", marginBottom: 8 }}>🌏 해외 직투 (미국 상장 SPY/VOO)</div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: 1.9 }}>
              <span className="tax-tag" style={{ background: "#dbeafe", color: "#1e40af" }}>양도소득세</span>{" "}
              연 250만원 공제 후 <strong>22%</strong><br />
              <span className="tax-tag" style={{ background: "#fce7f3", color: "#9d174d" }}>배당소득세</span>{" "}
              미국 15% 원천징수<br />
              <span className="tax-tag" style={{ background: "#dcfce7", color: "#16a34a" }}>종합과세 없음</span>{" "}
              양도소득 = 분류과세<br />
              <span style={{ color: "#9ca3af", fontSize: 10.5 }}>매년 5월 홈택스 직접 신고 필요</span>
            </div>
          </div>
        </div>

        {/* 컨트롤 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 10, marginBottom: 16 }}>
          <div className="card">
            <div style={{ fontSize: 10, letterSpacing: "0.15em", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: 12 }}>⚙️ 투자 설정</div>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: "#555", fontWeight: 500, marginBottom: 6 }}>💰 월 납입액</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {MONTHLY_OPTIONS.map(v => <Pill key={v} active={monthly===v} label={`${v/10000}만`} onClick={()=>setMonthly(v)} />)}
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: "#555", fontWeight: 500, marginBottom: 6 }}>📅 투자 기간</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {YEAR_OPTIONS.map(y => <Pill key={y} active={years===y} label={`${y}년`} onClick={()=>setYears(y)} />)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "#555", fontWeight: 500, marginBottom: 6 }}>🏦 ISA 유형</div>
              <div style={{ display: "flex", gap: 5 }}>
                {["일반형", "서민형"].map(t => (
                  <Pill key={t} active={isaType===t} label={t + (t==="일반형" ? " (200만)" : " (400만)")} onClick={()=>setIsaType(t)} color="#16a34a" />
                ))}
              </div>
              <div style={{ fontSize: 10, color: "#aaa", marginTop: 4 }}>서민형: 총급여 5천만원 이하</div>
            </div>
          </div>

          <div className="card">
            <div style={{ fontSize: 10, letterSpacing: "0.15em", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: 12 }}>📈 수익률 설정</div>
            <Slider label="연 투자 수익률" value={annualReturn} min={3} max={15} step={0.5}
              format={v => `${v}%`} color="#16a34a" hint="S&P500 역사적 평균 약 10%" onChange={setAnnualReturn} />
            <Slider label="배당 수익률 (S&P500 ~1.5%)" value={dividendYield} min={0} max={3} step={0.1}
              format={v => `${v}%`} color="#f59e0b" hint="S&P500 현재 배당 수익률 약 1.3~1.5%" onChange={setDividendYield} />

            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 8, padding: "10px 12px", fontSize: 11.5, color: "#166534", lineHeight: 1.7 }}>
              💡 <strong>직투 주의:</strong> 배당은 미국에서 15% 원천징수되며,<br/>
              매도 시 연 250만원 공제 후 22% 양도세 납부<br/>
              (매년 5월 홈택스 직접 신고)
            </div>
          </div>
        </div>

        {/* KPI - 3자 비교 */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 12 }}>
          {/* ISA */}
          <div className="card" style={{ borderTop: "3px solid #16a34a", textAlign: "center", position: "relative" }}>
            {winner === "ISA" && <div style={{ position: "absolute", top: -1, right: 10, background: "#16a34a", color: "white", fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: "0 0 6px 6px" }}>🏆 최고</div>}
            <div style={{ fontSize: 10, color: "#166534", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>🏦 ISA</div>
            <div style={{ fontSize: "clamp(15px, 2.5vw, 24px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: "#16a34a" }}>
              <AnimatedNumber value={isaAfterTax} />
            </div>
            <div style={{ fontSize: 10, color: "#166534", marginTop: 4, background: "#dcfce7", borderRadius: 5, padding: "3px 8px", display: "inline-block" }}>
              세금 {fmtFull(lastISA.totalTaxPaid)}
            </div>
          </div>
          {/* 직투 - 장기보유 */}
          <div className="card" style={{ borderTop: "3px solid #2563eb", textAlign: "center", position: "relative" }}>
            {winner === "직투(장기보유)" && <div style={{ position: "absolute", top: -1, right: 10, background: "#2563eb", color: "white", fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: "0 0 6px 6px" }}>🏆 최고</div>}
            <div style={{ fontSize: 10, color: "#1e40af", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>🌏 직투 (장기보유)</div>
            <div style={{ fontSize: "clamp(15px, 2.5vw, 24px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: "#2563eb" }}>
              <AnimatedNumber value={holdAfterTax} />
            </div>
            <div style={{ fontSize: 10, color: "#1e40af", marginTop: 4, background: "#dbeafe", borderRadius: 5, padding: "3px 8px", display: "inline-block" }}>
              세금 {fmtFull(lastHold.totalTaxPaid)}
            </div>
          </div>
          {/* 직투 - 매년 250만 활용 */}
          <div className="card" style={{ borderTop: "3px solid #7c3aed", textAlign: "center", position: "relative" }}>
            {winner === "직투(절세전략)" && <div style={{ position: "absolute", top: -1, right: 10, background: "#7c3aed", color: "white", fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: "0 0 6px 6px" }}>🏆 최고</div>}
            <div style={{ fontSize: 10, color: "#5b21b6", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>🌏 직투 (매년 250만 활용)</div>
            <div style={{ fontSize: "clamp(15px, 2.5vw, 24px)", fontFamily: "'Playfair Display', serif", fontWeight: 900, color: "#7c3aed" }}>
              <AnimatedNumber value={harvAfterTax} />
            </div>
            <div style={{ fontSize: 10, color: "#5b21b6", marginTop: 4, background: "#ede9fe", borderRadius: 5, padding: "3px 8px", display: "inline-block" }}>
              세금 {fmtFull(lastHarv.totalTaxPaid)}
            </div>
          </div>
        </div>

        {/* 직투 전략 차이 설명 */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          <div style={{ background: "#eff6ff", border: "1.5px solid #bfdbfe", borderRadius: 8, padding: "10px 14px", fontSize: 11.5, color: "#1e3a5f", lineHeight: 1.7 }}>
            <strong style={{ color: "#2563eb" }}>🌏 직투 - 장기보유 전략</strong><br/>
            팔지 않으면 양도세 없음 (과세이연).<br/>
            <strong>최종 매도 시에만</strong> 250만원 공제 1회 후 22% 납부.<br/>
            <span style={{ color: "#6b7280", fontSize: 10.5 }}>복리 극대화 / 단, 마지막에 세금 폭탄 가능성</span>
          </div>
          <div style={{ background: "#f5f3ff", border: "1.5px solid #c4b5fd", borderRadius: 8, padding: "10px 14px", fontSize: 11.5, color: "#3b1e6e", lineHeight: 1.7 }}>
            <strong style={{ color: "#7c3aed" }}>🌏 직투 - 절세 전략 (매년 250만 활용)</strong><br/>
            매년 말 수익 250만원치 <strong>팔았다 재매수</strong>.<br/>
            250만원 비과세 공제를 매년 소진 → 취득가액↑ → 나중에 낼 세금↓.<br/>
            <span style={{ color: "#6b7280", fontSize: 10.5 }}>번거롭지만 장기적으로 절세 효과 큼</span>
          </div>
        </div>

        {/* 판정 */}
        <div className="card" style={{
          marginBottom: 14,
          borderLeft: `5px solid ${winner === "ISA" ? "#16a34a" : winner === "직투(절세전략)" ? "#7c3aed" : "#2563eb"}`,
          background: winner === "ISA" ? "#f0fdf4" : winner === "직투(절세전략)" ? "#f5f3ff" : "#eff6ff",
          borderRadius: "0 12px 12px 0", padding: "14px 18px",
        }}>
          <div style={{ fontSize: 14, color: winner === "ISA" ? "#16a34a" : winner === "직투(절세전략)" ? "#7c3aed" : "#2563eb", fontWeight: 800, marginBottom: 5 }}>
            🏆 {years}년 기준 세후 최고: <strong>{winner}</strong>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, fontSize: 11.5 }}>
            {[
              { label: "ISA", val: isaAfterTax, color: "#16a34a" },
              { label: "직투(장기보유)", val: holdAfterTax, color: "#2563eb" },
              { label: "직투(절세전략)", val: harvAfterTax, color: "#7c3aed" },
            ].map(item => (
              <div key={item.label} style={{ textAlign: "center", color: "#6b7280" }}>
                <div style={{ fontSize: 10, marginBottom: 2 }}>{item.label}</div>
                <div style={{ fontWeight: 700, color: item.color, fontSize: 13 }}>₩{formatKRW(item.val)}</div>
                <div style={{ fontSize: 10, color: "#9ca3af" }}>
                  수익률 {totalInvested > 0 ? (((item.val - totalInvested) / totalInvested) * 100).toFixed(0) : 0}%
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 차트 - 3선 비교 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 10 }}>
            연도별 자산 성장 비교 (세전, hover 확인)
          </div>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 8, flexWrap: "wrap" }}>
            {[["#16a34a", "ISA", false], ["#2563eb", "직투(장기보유)", true], ["#7c3aed", "직투(절세전략)", false]].map(([c, l, d]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#374151" }}>
                <svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke={c} strokeWidth="2.5" strokeDasharray={d ? "5 3" : ""} /></svg>{l}
              </div>
            ))}
          </div>
          <CompareChart isaData={isaData} directData={directDataHarv} holdData={directDataHold} selectedYear={years} />
        </div>

        {/* 세금 부담 비교 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 14 }}>
            {years}년 후 세금 부담 비교 (납부 세금 / 총 수익 기준)
          </div>
          <TaxBar label="🏦 ISA 납부 세금" tax={lastISA.totalTaxPaid}
            total={Math.max(lastISA.portfolioValue + lastISA.totalTaxPaid - totalInvested, 1)} color="#16a34a" />
          <TaxBar label="🌏 직투 장기보유 납부 세금" tax={lastHold.totalTaxPaid}
            total={Math.max(lastHold.portfolioValue + lastHold.totalTaxPaid - totalInvested, 1)} color="#2563eb" />
          <TaxBar label="🌏 직투 절세전략 납부 세금 (매년 250만 활용)" tax={lastHarv.totalTaxPaid}
            total={Math.max(lastHarv.portfolioValue + lastHarv.totalTaxPaid - totalInvested, 1)} color="#7c3aed" />

          <div style={{ marginTop: 12, background: "#fef9c3", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#78350f", lineHeight: 1.7 }}>
            💡 <strong>핵심:</strong> 직투 절세전략(매년 250만 활용)은 취득가액을 매년 올려 최종 매도 시 과세표준을 낮춥니다.
            ISA는 연 2,000만원 한도 내에서 9.9% 분리과세 혜택이 강력합니다.
            <strong style={{ color: "#92400e" }}> 월 납입액이 {Math.round(20000000/12/10000)}만원 이하라면 ISA 한도 내에서 해결 가능.</strong>
          </div>
        </div>

        {/* 상세 비교표 */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 12 }}>
            ◆ 핵심 차이 비교 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", fontSize: 11.5 }}>
            {[
              ["", "🏦 ISA 중개형", "🌏 해외 직투"],
              ["투자 방법", "국내상장 S&P500 ETF\n(TIGER/KODEX 미국S&P500)", "미국 상장 ETF\n(SPY, VOO, IVV)"],
              ["매매차익 세율", `비과세 ${nonTaxLimit}만원\n초과분 9.9%`, "연 250만원 공제\n초과분 22%"],
              ["배당세", "손익통산 후 9.9%", "미국 15% 원천징수"],
              ["종합과세", "❌ 해당 없음", "❌ 해당 없음\n(양도소득=분류과세)"],
              ["납입 한도", "연 2,000만원\n(총 1억원)", "제한 없음"],
              ["세금 신고", "자동 (증권사 처리)", "매년 5월 직접 신고"],
              ["의무 보유", "3년 (중도해지 불이익)", "없음 (언제든 매도)"],
              ["환전 필요", "❌ 원화 거래", "✅ 달러 환전 필요"],
            ].map((row, ri) =>
              row.map((cell, ci) => (
                <div key={`${ri}-${ci}`} style={{
                  padding: "8px 10px",
                  background: ri === 0 ? "rgba(0,0,0,0.03)" : ri % 2 === 0 ? "rgba(0,0,0,0.015)" : "transparent",
                  borderBottom: ri < 8 ? "1px solid #f3f4f6" : "none",
                  color: ri === 0
                    ? (ci === 1 ? "#16a34a" : ci === 2 ? "#2563eb" : "#6b7280")
                    : ci === 0 ? "#6b7280" : ci === 1 ? "#166534" : "#1e40af",
                  fontWeight: ri === 0 ? 700 : 400,
                  textAlign: ci === 0 ? "left" : "center",
                  fontSize: ri === 0 ? 12 : 11,
                  whiteSpace: "pre-line",
                  lineHeight: 1.5,
                }}>
                  {cell}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 전략 가이드 */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, textAlign: "center", marginBottom: 12 }}>
            ◆ 실전 절세 전략 ◆
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            {[
              { icon: "1️⃣", title: "ISA 먼저 채우기", desc: "연 2,000만원 한도 내에서는 ISA 우선. 비과세+9.9% 혜택 극대화.", color: "#dcfce7", border: "#16a34a" },
              { icon: "2️⃣", title: "초과분은 직투로", desc: "2,000만원 초과 여유 자금은 SPY/VOO 직투. 250만원 공제 활용.", color: "#dbeafe", border: "#2563eb" },
              { icon: "3️⃣", title: "ISA → 연금 전환", desc: "3년 만기 후 연금계좌로 이전 시 최대 300만원 추가 세액공제 혜택!", color: "#fef9c3", border: "#f59e0b" },
              { icon: "4️⃣", title: "직투 손실 활용", desc: "직투에서 손실 난 해에 이익 실현 → 손익통산으로 세금 줄이기.", color: "#fce7f3", border: "#9d174d" },
            ].map((item, i) => (
              <div key={i} style={{ background: item.color, border: `1.5px solid ${item.border}30`, borderRadius: 8, padding: "12px 14px" }}>
                <div style={{ fontSize: 18, marginBottom: 5 }}>{item.icon}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1f2937", marginBottom: 4 }}>{item.title}</div>
                <div style={{ fontSize: 11, color: "#374151", lineHeight: 1.6 }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ textAlign: "center", fontSize: 10, color: "#9ca3af", lineHeight: 1.7 }}>
          ※ 2025년 세법 기준. 세법은 정부 정책에 따라 변경될 수 있습니다.<br />
          본 계산기는 참고용이며 실제 세금은 개인 상황에 따라 다를 수 있습니다. 투자 결정은 본인 책임입니다.
        </div>
      </div>
    </div>
  );
}
