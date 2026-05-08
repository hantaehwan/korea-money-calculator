import { useState } from "react";
import IsaVsDirect from "../isa_vs_direct.jsx";
import WolseVsJeonse from "../wolse_vs_jeonse.jsx";
import Sp500VsSavings from "../sp500_vs_savings.jsx";

export default function App() {
  const [activeTab, setActiveTab] = useState("isa");

  const tabs = [
    { id: "isa", name: "ISA vs 직투", icon: "🏦", color: "#16a34a" },
    { id: "wolse", name: "월세 vs 전세", icon: "🏠", color: "#b45309" },
    { id: "sp500", name: "S&P500 vs 저축", icon: "📈", color: "#2563eb" }
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%)",
      fontFamily: "'Georgia', serif",
      color: "#1f2937",
      padding: "28px 16px 48px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Noto+Serif+KR:wght@400;600&display=swap');
        * { box-sizing: border-box; }
        .tab-container {
          display: flex;
          justify-content: center;
          gap: 8px;
          margin-bottom: 24px;
          flex-wrap: wrap;
        }
        .tab-btn {
          padding: 12px 20px;
          background: white;
          border: 2px solid #e5e7eb;
          color: #6b7280;
          cursor: pointer;
          font-family: inherit;
          font-size: 14px;
          font-weight: 600;
          border-radius: 8px;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .tab-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .tab-btn.active {
          color: white;
          font-weight: 700;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        .tab-icon {
          font-size: 18px;
        }
        .tab-name {
          letter-spacing: 0.02em;
        }
      `}</style>

      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 10, letterSpacing: "0.3em", color: "#6b7280", marginBottom: 8, textTransform: "uppercase", fontWeight: 600 }}>
            ◆ Korea Money Calculator ◆
          </div>
          <h1 style={{
            fontFamily: "'Playfair Display', serif", fontWeight: 900,
            fontSize: "clamp(24px, 5vw, 42px)", margin: "0 0 6px",
            color: "#111827", lineHeight: 1.2,
          }}>
            <span style={{ color: "#16a34a" }}>한국 금융</span> 비교 계산기
          </h1>
          <p style={{ color: "#6b7280", fontSize: 14, margin: 0 }}>
            ISA, 주거, 투자 수익률을 한번에 비교해보세요
          </p>
        </div>

        {/* 탭 메뉴 */}
        <div className="tab-container">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              style={{
                borderColor: activeTab === tab.id ? tab.color : "#e5e7eb",
                backgroundColor: activeTab === tab.id ? tab.color : "white",
                color: activeTab === tab.id ? "white" : "#6b7280"
              }}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-name">{tab.name}</span>
            </button>
          ))}
        </div>

        {/* 콘텐츠 */}
        <div style={{
          background: "white",
          borderRadius: 16,
          boxShadow: "0 2px 8px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.04)",
          overflow: "hidden"
        }}>
          {activeTab === "isa" && <IsaVsDirect />}
          {activeTab === "wolse" && <WolseVsJeonse />}
          {activeTab === "sp500" && <Sp500VsSavings />}
        </div>

        {/* 푸터 */}
        <div style={{ textAlign: "center", fontSize: 11, color: "#9ca3af", marginTop: 24, lineHeight: 1.6 }}>
          <p style={{ margin: "0 0 8px 0" }}>
            💡 <strong>팁:</strong> 탭을 클릭하여 다른 금융 비교 기능을 사용해보세요
          </p>
          <p style={{ margin: 0 }}>
            ※ 본 계산기는 참고용이며 실제 투자 결정은 본인 책임입니다.<br />
            세금, 인플레이션, 시장 변동성 등 다양한 요소를 고려해야 합니다.
          </p>
        </div>
      </div>
    </div>
  );
}
