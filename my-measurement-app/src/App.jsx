import { useState, useEffect, useCallback } from "react";
import "./App.css";

// ─── Constants ────────────────────────────────────────────────────────────────

const API_BASE = "http://localhost:8080";

const UNITS = {
  LENGTH:      ["FEET", "INCH", "YARDS", "CENTIMETERS"],
  WEIGHT:      ["KILOGRAM", "GRAM", "POUND"],
  VOLUME:      ["LITRE", "MILLILITRE", "GALLON"],
  TEMPERATURE: ["CELSIUS", "FAHRENHEIT", "KELVIN"],
};

const MEASUREMENT_TYPES = ["LENGTH", "WEIGHT", "VOLUME", "TEMPERATURE"];

const OPERATIONS = [
  { id: "convert",  label: "Convert",  symbol: "⇄", twoInputs: false, needsTarget: true  },
  { id: "add",      label: "Add",      symbol: "+", twoInputs: true,  needsTarget: true  },
  { id: "subtract", label: "Subtract", symbol: "−", twoInputs: true,  needsTarget: true  },
  { id: "divide",   label: "Divide",   symbol: "÷", twoInputs: true,  needsTarget: false },
  { id: "compare",  label: "Compare",  symbol: "≟", twoInputs: true,  needsTarget: false },
];

const TYPE_META = {
  LENGTH:      { color: "#6366f1", bg: "#eef2ff", icon: "📏" },
  WEIGHT:      { color: "#0ea5e9", bg: "#e0f2fe", icon: "⚖️" },
  VOLUME:      { color: "#10b981", bg: "#d1fae5", icon: "🧪" },
  TEMPERATURE: { color: "#f97316", bg: "#fff7ed", icon: "🌡️" },
};

const OP_META = {
  ADD:      { color: "#10b981", label: "Add"      },
  SUBTRACT: { color: "#6366f1", label: "Subtract" },
  DIVIDE:   { color: "#0ea5e9", label: "Divide"   },
  COMPARE:  { color: "#f59e0b", label: "Compare"  },
  CONVERT:  { color: "#8b5cf6", label: "Convert"  },
};

// ─── Auth Helpers ─────────────────────────────────────────────────────────────

function getToken()      { return localStorage.getItem("jwt_token"); }
function setToken(t)     { localStorage.setItem("jwt_token", t); }
function clearToken()    { localStorage.removeItem("jwt_token"); }
function getUserData()   { try { return JSON.parse(localStorage.getItem("user_data") || "null"); } catch { return null; } }
function setUserData(u)  { localStorage.setItem("user_data", JSON.stringify(u)); }
function clearUserData() { localStorage.removeItem("user_data"); }

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
    throw new Error(err.message || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Spinner ──────────────────────────────────────────────────────────────────

function Spinner() {
  return <span className="spinner" />;
}

// ─── Badges ───────────────────────────────────────────────────────────────────

function TypeBadge({ type }) {
  const m = TYPE_META[type] || {};
  return (
    <span
      className="badge"
      style={{ background: m.bg, color: m.color, borderColor: m.color + "33" }}
    >
      {m.icon} {type}
    </span>
  );
}

function OpBadge({ op }) {
  const m = OP_META[op] || { color: "#888", label: op };
  return (
    <span
      className="badge"
      style={{ background: m.color + "18", color: m.color, borderColor: m.color + "33" }}
    >
      {m.label}
    </span>
  );
}

// ─── Login Screen ─────────────────────────────────────────────────────────────

function LoginScreen() {
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-icon">📐</div>
        <h1 className="login-title">QuantifyIt</h1>
        <p className="login-subtitle">
          Convert, compare and calculate across<br />
          Length · Weight · Volume · Temperature
        </p>

        <a href={`${API_BASE}/api/auth/login`} className="google-btn">
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </a>

        <div className="login-features">
          <p className="login-features-title">Supported Operations</p>
          {[
            "Convert units across 4 types",
            "Add & subtract quantities",
            "Divide for ratios",
            "Compare equality",
          ].map((t) => (
            <div key={t} className="login-feature-item">
              <span className="login-feature-check">✓</span> {t}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Quantity Input ───────────────────────────────────────────────────────────

function QuantityInput({ label, qty, onChange, measurementType, disabled }) {
  const units = UNITS[measurementType] || [];
  return (
    <div className="qty-input-wrap">
      <label className="field-label">{label}</label>
      <div className="qty-input-inner">
        <input
          type="number"
          placeholder="0.0"
          value={qty.value}
          disabled={disabled}
          onChange={(e) => onChange({ ...qty, value: e.target.value })}
          className="qty-number-input"
        />
        <select
          value={qty.unit}
          disabled={disabled}
          onChange={(e) => onChange({ ...qty, unit: e.target.value })}
          className="qty-unit-select"
        >
          {units.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ─── Result Display ───────────────────────────────────────────────────────────

function ResultDisplay({ result, loading, error }) {
  if (loading) {
    return (
      <div className="result-loading">
        <Spinner /> <span>Calculating…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="result-error">
        <span className="result-error-icon">⚠️</span>
        <div>
          <div className="result-error-label">Error</div>
          <div className="result-error-msg">{error}</div>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const isCompare = result.unit === "BOOLEAN";
  const isDivide  = result.unit === "SCALAR";
  const isEqual   = result.value === 1;

  return (
    <div className="result-success">
      <div className="result-label">Result</div>

      {isCompare ? (
        <div className="result-compare">
          <span className="result-compare-icon">{isEqual ? "✅" : "❌"}</span>
          <div>
            <div className="result-compare-text">{isEqual ? "Equal" : "Not Equal"}</div>
            <div className="result-compare-sub">
              The two quantities are {isEqual ? "" : "not "}equivalent
            </div>
          </div>
        </div>
      ) : (
        <div className="result-value-row">
          <span className="result-value">
            {Number(result.value).toFixed(6).replace(/\.?0+$/, "")}
          </span>
          {!isDivide && <span className="result-unit">{result.unit}</span>}
          {isDivide  && <span className="result-ratio-label">(dimensionless ratio)</span>}
          {result.measurementType && (
            <TypeBadge type={result.measurementType.replace(/Unit$/i, "").toUpperCase()} />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Calculator ───────────────────────────────────────────────────────────────

function Calculator() {
  const [measurementType, setMeasurementType] = useState("LENGTH");
  const [operation, setOperation]             = useState(OPERATIONS[0]);
  const [q1, setQ1]                           = useState({ value: "", unit: "FEET" });
  const [q2, setQ2]                           = useState({ value: "", unit: "INCH" });
  const [targetUnit, setTargetUnit]           = useState("CENTIMETERS");
  const [result, setResult]                   = useState(null);
  const [loading, setLoading]                 = useState(false);
  const [error, setError]                     = useState(null);

  // Reset units when measurement type changes
  useEffect(() => {
    const units = UNITS[measurementType];
    setQ1((q) => ({ ...q, unit: units[0] }));
    setQ2((q) => ({ ...q, unit: units[1] || units[0] }));
    setTargetUnit(units[2] || units[0]);
    setResult(null);
    setError(null);
  }, [measurementType]);

  // Reset result when operation changes
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [operation]);

  const handleCalculate = async () => {
    setLoading(true);
    setResult(null);
    setError(null);

    const thisQty = { value: parseFloat(q1.value), unit: q1.unit, measurementType };
    const thatQty = { value: parseFloat(q2.value), unit: q2.unit, measurementType };

    const body = {
      thisQuantityDTO: thisQty,
      ...(operation.twoInputs  ? { thatQuantityDTO: thatQty } : {}),
      ...(operation.needsTarget ? { targetUnit }               : {}),
    };

    try {
      const data = await apiFetch(`/api/v1/quantities/${operation.id}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const units        = UNITS[measurementType] || [];
  const canCalculate = q1.value !== "" && (!operation.twoInputs || q2.value !== "");

  return (
    <div>
      {/* Measurement Type */}
      <div>
        <div className="field-label" style={{ marginBottom: 10 }}>Measurement Type</div>
        <div className="type-grid">
          {MEASUREMENT_TYPES.map((t) => {
            const m      = TYPE_META[t];
            const active = measurementType === t;
            return (
              <button
                key={t}
                onClick={() => setMeasurementType(t)}
                className={`type-btn ${active ? "active" : ""}`}
                style={active ? { borderColor: m.color, background: m.bg, color: m.color } : {}}
              >
                <div className="type-btn-icon">{m.icon}</div>
                {t}
              </button>
            );
          })}
        </div>
      </div>

      {/* Operation */}
      <div>
        <div className="field-label" style={{ marginBottom: 10 }}>Operation</div>
        <div className="op-bar">
          {OPERATIONS.map((op) => (
            <button
              key={op.id}
              onClick={() => setOperation(op)}
              className={`op-btn ${operation.id === op.id ? "active" : ""}`}
            >
              <span className="op-btn-symbol">{op.symbol}</span>
              {op.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inputs */}
      <div className="inputs-row">
        <QuantityInput
          label={operation.twoInputs ? "First Quantity" : "Quantity"}
          qty={q1}
          onChange={setQ1}
          measurementType={measurementType}
        />
        {operation.twoInputs && (
          <>
            <div className="op-divider">{operation.symbol}</div>
            <QuantityInput
              label="Second Quantity"
              qty={q2}
              onChange={setQ2}
              measurementType={measurementType}
            />
          </>
        )}
      </div>

      {/* Target Unit */}
      {operation.needsTarget && (
        <div className="target-unit-wrap">
          <label className="field-label">Target Unit</label>
          <select
            value={targetUnit}
            onChange={(e) => setTargetUnit(e.target.value)}
            className="target-unit-select"
          >
            {units.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>
      )}

      {/* Calculate Button */}
      <button
        onClick={handleCalculate}
        disabled={loading || !canCalculate}
        className={`calc-btn ${canCalculate && !loading ? "ready" : "disabled"}`}
      >
        {loading ? <><Spinner /> Calculating…</> : `${operation.symbol} Calculate`}
      </button>

      <ResultDisplay result={result} loading={false} error={error} />
    </div>
  );
}

// ─── History Panel ────────────────────────────────────────────────────────────

function HistoryPanel() {
  const [history, setHistory]       = useState([]);
  const [filter, setFilter]         = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let path = "/api/v1/quantities/history";
      if (filter !== "ALL")     path = `/api/v1/quantities/history/operation/${filter}`;
      if (typeFilter !== "ALL") path = `/api/v1/quantities/history/type/${typeFilter}`;
      const data = await apiFetch(path);
      setHistory(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filter, typeFilter]);

  useEffect(() => { load(); }, [load]);

  const ops   = ["ALL", "ADD", "SUBTRACT", "DIVIDE", "COMPARE", "CONVERT"];
  const types = ["ALL", ...MEASUREMENT_TYPES];

  return (
    <div>
      {/* Operation filter */}
      <div className="filter-section">
        <div className="filter-label">Operation</div>
        <div className="filter-row">
          {ops.map((op) => (
            <button
              key={op}
              onClick={() => { setFilter(op); setTypeFilter("ALL"); }}
              className={`filter-btn ${filter === op && typeFilter === "ALL" ? "active" : ""}`}
            >
              {op}
            </button>
          ))}
        </div>
      </div>

      {/* Type filter */}
      <div className="filter-row" style={{ marginBottom: 20 }}>
        {types.map((t) => {
          const m      = TYPE_META[t];
          const active = typeFilter === t && filter === "ALL";
          return (
            <button
              key={t}
              onClick={() => { setTypeFilter(t); setFilter("ALL"); }}
              className="filter-btn"
              style={active && m ? { borderColor: m.color, background: m.bg, color: m.color } :
                     active     ? { borderColor: "#6366f1", background: "#eef2ff", color: "#6366f1" } : {}}
            >
              {t === "ALL" ? "All Types" : `${m?.icon} ${t}`}
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="history-toolbar">
        <span className="history-count">
          {loading ? "Loading…" : `${history.length} record${history.length !== 1 ? "s" : ""}`}
        </span>
        <button onClick={load} className="refresh-btn">↺ Refresh</button>
      </div>

      {error && <div className="history-error">{error}</div>}

      {/* List */}
      {loading ? (
        <div className="history-loading"><Spinner /></div>
      ) : history.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-icon">📭</div>
          <div className="history-empty-title">No history found</div>
          <div className="history-empty-sub">Try a calculation first!</div>
        </div>
      ) : (
        <div className="history-list">
          {history.map((item, i) => {
            const typeClean = (item.measurementType || "").replace(/Unit$/i, "").toUpperCase();
            return (
              <div key={item.id || i} className="history-item">
                <div className="history-badges">
                  <OpBadge op={item.operationType} />
                  {typeClean && <TypeBadge type={typeClean} />}
                </div>

                <div>
                  <div className="history-operands">
                    {item.operand1Value} {item.operand1Unit}
                    {item.operand2Value != null && item.operand2Unit && item.operand2Unit !== "ERROR" && (
                      <span className="history-operand2">
                        {" → "}{item.operand2Value} {item.operand2Unit}
                      </span>
                    )}
                  </div>
                  {item.resultUnit && item.resultUnit !== "ERROR" && (
                    <div className="history-result">
                      = {item.resultValue != null
                          ? Number(item.resultValue).toFixed(4).replace(/\.?0+$/, "")
                          : "—"}{" "}
                      {item.resultUnit}
                    </div>
                  )}
                  {item.error && (
                    <div className="history-err-msg">⚠ {item.errorMessage}</div>
                  )}
                </div>

                <div className="history-timestamp">
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                    : ""}
                  <br />
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })
                    : ""}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── App Root ─────────────────────────────────────────────────────────────────

export default function App() {
  const [user, setUser]               = useState(getUserData());
  const [tab, setTab]                 = useState("calc");
  const [authChecked, setAuthChecked] = useState(false);

  // Parse JWT from URL after OAuth2 redirect
  useEffect(() => {
    const params  = new URLSearchParams(window.location.search);
    const token   = params.get("token");
    const email   = params.get("email");
    const name    = params.get("name");
    const picture = params.get("picture");

    if (token) {
      setToken(token);
      const userData = { email, name, picture };
      setUserData(userData);
      setUser(userData);
      window.history.replaceState({}, "", window.location.pathname);
    }
    setAuthChecked(true);
  }, []);

  const handleLogout = () => {
    clearToken();
    clearUserData();
    setUser(null);
  };

  if (!authChecked) return null;
  if (!getToken())  return <LoginScreen />;

  return (
    <div>
      {/* Header */}
      <header className="app-header">
        <div className="app-logo">
          <span className="app-logo-icon">📐</span>
          <span className="app-logo-text">QuantifyIt</span>
        </div>

        <div className="tab-bar">
          {[
            { id: "calc",    label: "Calculator" },
            { id: "history", label: "History"    },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`tab-btn ${tab === t.id ? "active" : "inactive"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="user-section">
          {user?.picture ? (
            <img src={user.picture} alt={user.name || "User"} className="user-avatar-img" />
          ) : (
            <div className="user-avatar-initials">
              {(user?.name || user?.email || "U")[0].toUpperCase()}
            </div>
          )}
          <span className="user-name">{user?.name || user?.email || "User"}</span>
          <button onClick={handleLogout} className="signout-btn">Sign out</button>
        </div>
      </header>

      {/* Main */}
      <main className="app-main">
        {tab === "calc" ? (
          <div>
            <div className="section-heading">
              <h2 className="section-title">Measurement Calculator</h2>
              <p className="section-subtitle">
                Convert, add, subtract, divide, or compare measurements across units
              </p>
            </div>
            <div className="panel-card">
              <Calculator />
            </div>
          </div>
        ) : (
          <div>
            <div className="section-heading">
              <h2 className="section-title">Calculation History</h2>
              <p className="section-subtitle">
                Filter your past operations by type or measurement category
              </p>
            </div>
            <div className="panel-card">
              <HistoryPanel />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
