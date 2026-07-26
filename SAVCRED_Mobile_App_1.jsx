import React, { useState, useRef } from "react";
import {
  Home, PiggyBank, Landmark, History, User, Plus, ArrowUpRight,
  ArrowDownRight, Lock, Unlock, X, Check, ChevronRight, Camera,
  TrendingUp, ShieldCheck, Clock, RotateCcw, Smartphone, Pencil,
  Settings, AlertCircle, Target, Wallet
} from "lucide-react";

/* ---------------------------------------------------------
   DESIGN TOKENS — SAVCRED
   Deep emerald (trust, growth, savings) + warm amber accent
   (the moment savings "unlock" into credit).
--------------------------------------------------------- */
const C = {
  bg: "#F3F6F3",
  surface: "#FFFFFF",
  primary: "#0F5132",
  primaryDark: "#0A3B24",
  primaryLight: "#E6F0EA",
  accent: "#E8A33D",
  accentLight: "#FCF1DD",
  text: "#1C2B24",
  textMuted: "#6E7C74",
  border: "#E3E9E4",
  danger: "#B54B3A",
  dangerLight: "#F7E9E6",
};

const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
`;

const CURRENCIES = {
  ZMW: { symbol: "K", label: "Zambian Kwacha" },
  USD: { symbol: "$", label: "US Dollar" },
  GBP: { symbol: "£", label: "British Pound" },
  EUR: { symbol: "€", label: "Euro" },
};

const fmt = (n, currency = "ZMW") =>
  `${CURRENCIES[currency].symbol} ${Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const todayLabel = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/* ---------------------------------------------------------
   CONSTANTS (business rules)
--------------------------------------------------------- */
const SERVICE_CHARGE_RATE = 0.02;      // 2% service fee on deposits
const ELIGIBILITY_THRESHOLD = 0.3;     // 30% of savings target unlocks borrowing
const MAX_BORROW_RATIO = 0.5;          // borrow up to 50% of total saved
const SAVCRED_FEE_SHARE = 0.05;        // 5% of interest -> platform
const PROVIDER_EARN_SHARE = 0.95;      // 95% of interest -> finance provider
const MIN_RATE = 0.01;                 // 1% monthly minimum interest
const MAX_RATE = 0.1;                  // 10% monthly maximum interest

const initialState = () => ({
  name: "Chileshe Banda",
  accountId: "SC-10432",
  photo: null,
  currency: "ZMW",
  annualTarget: 12000,
  monthlyTarget: 1000,
  totalSaved: 4200,
  borrowedPrincipal: 0,
  interestOwed: 0,
  loanRateLocked: null,
  interestRate: 0.05, // adjustable rate the user sets before taking a loan
  mobileMoney: { linked: false, provider: "MTN", number: "" },
  transactions: [
    { id: 5, type: "deposit", amount: 1000, note: "Monthly savings", date: todayLabel(-2) },
    { id: 4, type: "deposit", amount: 1000, note: "Monthly savings", date: todayLabel(-33) },
    { id: 3, type: "deposit", amount: 1100, note: "Monthly savings", date: todayLabel(-64) },
    { id: 2, type: "deposit", amount: 1100, note: "Monthly savings", date: todayLabel(-95) },
  ],
});

export default function App() {
  const [screen, setScreen] = useState("home");
  const [data, setData] = useState(initialState);
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const fileInputRef = useRef(null);

  // ---- derived / computed values (recalculated every render = always live) ----
  const progressPct = Math.min(100, (data.totalSaved / data.annualTarget) * 100 || 0);
  const eligible = data.totalSaved / data.annualTarget >= ELIGIBILITY_THRESHOLD;
  const maxBorrow = Math.max(0, data.totalSaved * MAX_BORROW_RATIO);
  const hasActiveLoan = data.borrowedPrincipal > 0;
  const totalRepayable = data.borrowedPrincipal + data.interestOwed;
  const availableBalance = Math.max(0, data.totalSaved - data.borrowedPrincipal);
  const expectedBalance = data.totalSaved - data.interestOwed;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const updateData = (patch) => setData((d) => ({ ...d, ...patch }));

  const handlePhotoPick = () => fileInputRef.current && fileInputRef.current.click();
  const handlePhotoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateData({ photo: reader.result });
      showToast("Profile picture updated");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const makeDeposit = (amount) => {
    const charge = amount * SERVICE_CHARGE_RATE;
    const net = amount - charge;
    setData((d) => ({
      ...d,
      totalSaved: +(d.totalSaved + net).toFixed(2),
      transactions: [
        { id: Date.now(), type: "deposit", amount: net, note: "Savings deposit", date: todayLabel() },
        ...d.transactions,
      ],
    }));
    setModal(null);
    showToast(`Saved ${fmt(net, data.currency)} (after ${fmt(charge, data.currency)} service fee)`);
  };

  const makeBorrow = (amount, rate) => {
    const interestPayable = +(amount * rate).toFixed(2);
    setData((d) => ({
      ...d,
      borrowedPrincipal: +amount.toFixed(2),
      interestOwed: interestPayable,
      loanRateLocked: rate,
      transactions: [
        {
          id: Date.now(), type: "borrow", amount, note: `Loan disbursed @ ${(rate * 100).toFixed(1)}%/mo`,
          date: todayLabel(),
        },
        ...d.transactions,
      ],
    }));
    setModal(null);
    showToast(`${fmt(amount, data.currency)} sent to your linked mobile money`);
  };

  const makeRepay = (amount) => {
    setData((d) => {
      const interestPaid = Math.min(amount, d.interestOwed);
      const principalPaid = Math.min(amount - interestPaid, d.borrowedPrincipal);
      const savcredFee = +(interestPaid * SAVCRED_FEE_SHARE).toFixed(2);
      const providerEarning = +(interestPaid * PROVIDER_EARN_SHARE).toFixed(2);
      return {
        ...d,
        interestOwed: +(d.interestOwed - interestPaid).toFixed(2),
        borrowedPrincipal: +(d.borrowedPrincipal - principalPaid).toFixed(2),
        transactions: [
          {
            id: Date.now(), type: "repayment", amount,
            note: `Repayment — Savcred fee ${fmt(savcredFee, d.currency)}, provider ${fmt(providerEarning, d.currency)}`,
            date: todayLabel(),
          },
          ...d.transactions,
        ],
      };
    });
    setModal(null);
    showToast(`Repaid ${fmt(amount, data.currency)} — nice work`);
  };

  const linkMobileMoney = (provider, number) => {
    updateData({ mobileMoney: { linked: true, provider, number } });
    setModal(null);
    showToast("Mobile money linked");
  };

  const resetDemo = () => {
    setData(initialState());
    showToast("Demo reset");
  };

  const sharedProps = {
    data, currency: data.currency, progressPct, eligible, maxBorrow,
    hasActiveLoan, totalRepayable, availableBalance, expectedBalance,
  };

  return (
    <div
      style={{
        minHeight: "100vh", background: "#DDE3DD", display: "flex",
        alignItems: "center", justifyContent: "center", padding: "28px 12px",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <style>{FONT_IMPORT}</style>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handlePhotoChange} />

      {/* PHONE FRAME */}
      <div
        style={{
          width: 390, maxWidth: "100%", height: 820, background: C.surface, borderRadius: 40,
          border: `10px solid ${C.primaryDark}`, boxShadow: "0 30px 60px -20px rgba(10,59,36,0.45)",
          overflow: "hidden", position: "relative", display: "flex", flexDirection: "column",
        }}
      >
        <div style={{ padding: "14px 24px 6px", display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, color: C.text, background: C.bg }}>
          <span>9:41</span>
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}><span>●●●</span><span>Wi‑Fi</span><span>100%</span></span>
        </div>

        <div style={{ flex: 1, overflowY: "auto", background: C.bg }}>
          {screen === "home" && (
            <HomeScreen {...sharedProps} onPickPhoto={handlePhotoPick} onDeposit={() => setModal("deposit")} onBorrow={() => setModal("borrowAmount")} onSeeAll={() => setScreen("history")} />
          )}
          {screen === "save" && (
            <SaveScreen {...sharedProps} onDeposit={() => setModal("deposit")} onUpdateTarget={(patch) => updateData(patch)} />
          )}
          {screen === "borrow" && (
            <BorrowScreen
              {...sharedProps}
              onSetRate={(r) => updateData({ interestRate: r })}
              onBorrow={() => setModal("borrowAmount")}
              onRepay={() => setModal("repay")}
              onLinkMobileMoney={() => setModal("linkMoney")}
            />
          )}
          {screen === "history" && <HistoryScreen transactions={data.transactions} currency={data.currency} />}
          {screen === "profile" && (
            <ProfileScreen
              {...sharedProps}
              onPickPhoto={handlePhotoPick}
              onReset={resetDemo}
              onSeeAll={() => setScreen("history")}
              onLinkMobileMoney={() => setModal("linkMoney")}
              onUpdate={updateData}
            />
          )}
        </div>

        <BottomNav screen={screen} setScreen={setScreen} />

        {toast && (
          <div style={{ position: "absolute", bottom: 92, left: 20, right: 20, background: C.primaryDark, color: "#fff", padding: "12px 16px", borderRadius: 14, fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 8, boxShadow: "0 10px 24px rgba(0,0,0,0.25)" }}>
            <Check size={16} />{toast}
          </div>
        )}

        {modal === "deposit" && (
          <AmountModal
            title="Add to savings"
            subtitle={`Monthly target: ${fmt(data.monthlyTarget, data.currency)}`}
            defaultValue={data.monthlyTarget}
            accent={C.primary}
            confirmLabel="Confirm deposit"
            note={(amt) => `A 2% service fee (${fmt(amt * SERVICE_CHARGE_RATE, data.currency)}) applies. You'll save ${fmt(amt * (1 - SERVICE_CHARGE_RATE), data.currency)}.`}
            validate={(amt) => (amt > 0 ? null : "Enter an amount greater than 0")}
            onConfirm={makeDeposit}
            onClose={() => setModal(null)}
          />
        )}

        {modal === "borrowAmount" && (
          <BorrowModal
            eligible={eligible}
            hasActiveLoan={hasActiveLoan}
            mobileMoneyLinked={data.mobileMoney.linked}
            maxBorrow={maxBorrow}
            rate={data.interestRate}
            currency={data.currency}
            onSetRate={(r) => updateData({ interestRate: r })}
            onLinkMoney={() => setModal("linkMoney")}
            onConfirm={makeBorrow}
            onClose={() => setModal(null)}
          />
        )}

        {modal === "repay" && (
          <RepayModal
            borrowedPrincipal={data.borrowedPrincipal}
            interestOwed={data.interestOwed}
            currency={data.currency}
            onConfirm={makeRepay}
            onClose={() => setModal(null)}
          />
        )}

        {modal === "linkMoney" && (
          <LinkMoneyModal
            existing={data.mobileMoney}
            onConfirm={linkMobileMoney}
            onClose={() => setModal(null)}
          />
        )}
      </div>
    </div>
  );
}

/* ============================================================
   AVATAR
============================================================ */
function Avatar({ photo, size = 44, onEdit }) {
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div
        style={{
          width: size, height: size, borderRadius: size / 2, background: C.primaryLight,
          display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
        }}
      >
        {photo ? (
          <img src={photo} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <User size={size * 0.45} color={C.primary} />
        )}
      </div>
      {onEdit && (
        <button
          onClick={onEdit}
          style={{
            position: "absolute", bottom: -2, right: -2, width: 20, height: 20, borderRadius: 10,
            background: C.accent, border: "2px solid #fff", display: "flex", alignItems: "center",
            justifyContent: "center", cursor: "pointer",
          }}
        >
          <Camera size={11} color="#fff" />
        </button>
      )}
    </div>
  );
}

/* ============================================================
   HOME SCREEN
============================================================ */
function HomeScreen({ data, currency, onPickPhoto, onDeposit, onBorrow, onSeeAll, eligible, maxBorrow }) {
  return (
    <div style={{ padding: "8px 20px 20px" }}>
      {/* Brand header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "6px 0 4px" }}>
        <div>
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 22, color: C.primary, letterSpacing: 0.2 }}>Savcred</div>
          <div style={{ fontSize: 11.5, color: C.textMuted, fontWeight: 500, marginTop: -2 }}>Save and borrow your own money</div>
        </div>
        <Avatar photo={data.photo} onEdit={onPickPhoto} />
      </div>

      <div style={{ fontSize: 12, color: C.textMuted, margin: "16px 0 2px" }}>Good day, {data.name.split(" ")[0]}</div>

      {/* Balance card */}
      <div style={{ background: `linear-gradient(135deg, ${C.primary}, ${C.primaryDark})`, borderRadius: 22, padding: "22px 20px", color: "#fff", marginTop: 8 }}>
        <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 500 }}>Total savings</div>
        <div style={{ fontFamily: "'Space Grotesk'", fontSize: 32, fontWeight: 700, margin: "4px 0 14px" }}>{fmt(data.totalSaved, currency)}</div>
        <div style={{ display: "flex", gap: 18, fontSize: 12, opacity: 0.9 }}>
          <div><div style={{ opacity: 0.75 }}>Loan outstanding</div><div style={{ fontWeight: 700, fontSize: 14 }}>{fmt(data.borrowedPrincipal, currency)}</div></div>
          <div><div style={{ opacity: 0.75 }}>Available to borrow</div><div style={{ fontWeight: 700, fontSize: 14 }}>{fmt(maxBorrow, currency)}</div></div>
        </div>
      </div>

      {/* Target / fee info chips */}
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <InfoChip label="Annual Target" value={fmt(data.annualTarget, currency)} />
        <InfoChip label="Monthly Target" value={fmt(data.monthlyTarget, currency)} />
        <InfoChip label="Service Fee" value="2%" />
      </div>

      {/* Quick actions */}
      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <ActionButton icon={<Plus size={18} />} label="Save" color={C.primary} bg={C.primaryLight} onClick={onDeposit} />
        <ActionButton icon={<Landmark size={18} />} label="Borrow" color={C.accent} bg={C.accentLight} onClick={onBorrow} disabled={!eligible} />
      </div>

      <div style={{ marginTop: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text }}>Recent activity</span>
          <button onClick={onSeeAll} style={{ background: "none", border: "none", fontSize: 12, color: C.primary, fontWeight: 600, display: "flex", alignItems: "center", cursor: "pointer" }}>
            See all <ChevronRight size={14} />
          </button>
        </div>
        {data.transactions.slice(0, 3).map((t) => <TransactionRow key={t.id} t={t} currency={currency} />)}
      </div>
    </div>
  );
}

function InfoChip({ label, value }) {
  return (
    <div style={{ flex: 1, background: C.surface, borderRadius: 14, padding: "10px 8px", border: `1px solid ${C.border}`, textAlign: "center" }}>
      <div style={{ fontSize: 9.5, color: C.textMuted, marginBottom: 3 }}>{label}</div>
      <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 12.5, color: C.text }}>{value}</div>
    </div>
  );
}

function ActionButton({ icon, label, color, bg, onClick, disabled }) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{
        flex: 1, background: disabled ? "#EFEFEF" : bg, border: "none", borderRadius: 16, padding: "14px 10px",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
        color: disabled ? "#A6ADA8" : color, cursor: disabled ? "not-allowed" : "pointer", fontWeight: 600, fontSize: 13,
      }}
    >
      {icon}{label}
    </button>
  );
}

function TransactionRow({ t, currency }) {
  const isIn = t.type === "deposit";
  const isRepay = t.type === "repayment";
  const icon = isIn ? <ArrowDownRight size={16} /> : isRepay ? <RotateCcw size={16} /> : <ArrowUpRight size={16} />;
  const color = isIn || isRepay ? C.primary : C.accent;
  const bg = isIn || isRepay ? C.primaryLight : C.accentLight;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
      <div style={{ width: 36, height: 36, borderRadius: 12, background: bg, color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.note}</div>
        <div style={{ fontSize: 11.5, color: C.textMuted }}>{t.date}</div>
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 700, color: isIn || isRepay ? C.primary : C.accent, fontFamily: "'Space Grotesk'", flexShrink: 0 }}>
        {isIn || isRepay ? "+" : "–"}{fmt(t.amount, currency)}
      </div>
    </div>
  );
}

/* ============================================================
   PROGRESS BAR
============================================================ */
function ProgressBar({ pct, color = C.primary }) {
  return (
    <div style={{ height: 10, borderRadius: 6, background: C.primaryLight, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.min(100, Math.max(0, pct))}%`, background: color, borderRadius: 6, transition: "width 0.4s ease" }} />
    </div>
  );
}

/* ============================================================
   SAVE SCREEN
============================================================ */
function SaveScreen({ data, currency, onDeposit, onUpdateTarget, progressPct, eligible, maxBorrow }) {
  const [annual, setAnnual] = useState(data.annualTarget);
  const [monthly, setMonthly] = useState(data.monthlyTarget);
  const [errors, setErrors] = useState({});

  const commitAnnual = (val) => {
    const n = Number(val);
    if (!n || n <= 0) { setErrors((e) => ({ ...e, annual: "Target must be greater than 0" })); return; }
    setErrors((e) => ({ ...e, annual: null }));
    onUpdateTarget({ annualTarget: n });
  };
  const commitMonthly = (val) => {
    const n = Number(val);
    if (!n || n <= 0) { setErrors((e) => ({ ...e, monthly: "Target must be greater than 0" })); return; }
    setErrors((e) => ({ ...e, monthly: null }));
    onUpdateTarget({ monthlyTarget: n });
  };

  return (
    <div style={{ padding: "20px 20px" }}>
      <ScreenHeader icon={<PiggyBank size={20} color={C.primary} />} title="Save" subtitle="Build your track record, one deposit at a time" />

      {/* Savings target editor */}
      <div style={{ background: C.surface, borderRadius: 18, padding: 18, border: `1px solid ${C.border}`, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
          <Target size={15} color={C.primary} />
          <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text }}>Savings target</span>
        </div>

        <FieldLabel text="Annual target savings" />
        <TargetInput value={annual} onChange={setAnnual} onBlur={() => commitAnnual(annual)} currency={currency} error={errors.annual} />

        <div style={{ height: 12 }} />
        <FieldLabel text="Monthly deposit target" />
        <TargetInput value={monthly} onChange={setMonthly} onBlur={() => commitMonthly(monthly)} currency={currency} error={errors.monthly} />

        <button
          onClick={onDeposit}
          style={{ width: "100%", background: C.primary, color: "#fff", border: "none", borderRadius: 12, padding: "13px", fontWeight: 600, fontSize: 14, cursor: "pointer", marginTop: 16 }}
        >
          Make a deposit
        </button>
      </div>

      {/* Progress */}
      <div style={{ background: C.surface, borderRadius: 18, padding: 18, border: `1px solid ${C.border}`, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <span style={{ fontSize: 12.5, color: C.textMuted }}>Total amount saved</span>
          <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 16, color: C.text }}>{fmt(data.totalSaved, currency)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <span style={{ fontSize: 12.5, color: C.textMuted }}>Progress toward target</span>
          <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 16, color: C.primary }}>{progressPct.toFixed(0)}% Complete</span>
        </div>
        <ProgressBar pct={progressPct} />
      </div>

      {/* Eligibility */}
      <div style={{ background: eligible ? C.primaryLight : C.accentLight, borderRadius: 18, padding: 16, marginBottom: 16, display: "flex", gap: 12, alignItems: "flex-start" }}>
        {eligible ? <Unlock size={20} color={C.primary} style={{ marginTop: 1 }} /> : <Lock size={20} color={C.accent} style={{ marginTop: 1 }} />}
        <div>
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 13.5, color: C.text }}>
            {eligible ? "Borrowing unlocked" : "Borrowing locked"}
          </div>
          <div style={{ fontSize: 12, color: C.textMuted, marginTop: 3, lineHeight: 1.5 }}>
            {eligible
              ? `You've saved at least 30% of your target. Maximum loan available: ${fmt(maxBorrow, currency)} (50% of your savings).`
              : `Save at least 30% of your annual target (${fmt(data.annualTarget * ELIGIBILITY_THRESHOLD_DISPLAY, currency)}) to unlock borrowing.`}
          </div>
        </div>
      </div>

      <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 10 }}>Why every deposit counts</div>
      {[
        { icon: <ShieldCheck size={16} />, text: "Each deposit strengthens your borrowing eligibility." },
        { icon: <TrendingUp size={16} />, text: "Your balance is the collateral — no separate asset needed." },
        { icon: <Clock size={16} />, text: "30% of your target unlocks access to credit, any time." },
      ].map((item, i) => (
        <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "10px 0", borderBottom: i < 2 ? `1px solid ${C.border}` : "none" }}>
          <div style={{ color: C.primary, marginTop: 2 }}>{item.icon}</div>
          <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>{item.text}</div>
        </div>
      ))}
    </div>
  );
}
const ELIGIBILITY_THRESHOLD_DISPLAY = 0.3;

function FieldLabel({ text }) {
  return <div style={{ fontSize: 11.5, color: C.textMuted, marginBottom: 5 }}>{text}</div>;
}

function TargetInput({ value, onChange, onBlur, currency, error }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, border: `1px solid ${error ? C.danger : C.border}`, borderRadius: 10, padding: "8px 12px" }}>
        <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, color: C.textMuted, fontSize: 14 }}>{CURRENCIES[currency].symbol}</span>
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          style={{ border: "none", outline: "none", flex: 1, fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 15, color: C.text, background: "transparent" }}
        />
      </div>
      {error && <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: C.danger, marginTop: 4 }}><AlertCircle size={12} />{error}</div>}
    </div>
  );
}

/* ============================================================
   BORROW SCREEN
============================================================ */
function BorrowScreen({ data, currency, eligible, hasActiveLoan, maxBorrow, totalRepayable, onSetRate, onBorrow, onRepay, onLinkMobileMoney }) {
  return (
    <div style={{ padding: "20px 20px" }}>
      <ScreenHeader icon={<Landmark size={20} color={C.accent} />} title="Borrow" subtitle="Credit unlocked by your own savings" />

      {/* Mobile money link status */}
      <MoneyLinkCard mobileMoney={data.mobileMoney} onLink={onLinkMobileMoney} />

      {hasActiveLoan ? (
        <>
          <div style={{ background: `linear-gradient(135deg, ${C.accent}, #C87F1F)`, borderRadius: 18, padding: 18, color: "#fff", margin: "14px 0 16px" }}>
            <div style={{ fontSize: 12, opacity: 0.85 }}>Total repayable</div>
            <div style={{ fontFamily: "'Space Grotesk'", fontSize: 26, fontWeight: 700, margin: "4px 0 12px" }}>{fmt(totalRepayable, currency)}</div>
            <button onClick={onRepay} style={{ background: "#fff", color: C.accent, border: "none", borderRadius: 12, padding: "11px", width: "100%", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
              Repay loan
            </button>
          </div>
          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            <StatCard label="Principal outstanding" value={fmt(data.borrowedPrincipal, currency)} />
            <StatCard label="Interest owed" value={fmt(data.interestOwed, currency)} />
          </div>
          <div style={{ fontSize: 11.5, color: C.textMuted, textAlign: "center", marginBottom: 8 }}>
            Locked-in rate for this loan: {(data.loanRateLocked * 100).toFixed(1)}% / month
          </div>
        </>
      ) : !eligible ? (
        <div style={{ background: C.accentLight, borderRadius: 18, padding: 18, textAlign: "center", marginTop: 14 }}>
          <Lock size={26} color={C.accent} style={{ marginBottom: 8 }} />
          <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 15, color: C.text, marginBottom: 4 }}>Not unlocked yet</div>
          <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.5 }}>Save at least 30% of your target to unlock borrowing against your balance.</div>
        </div>
      ) : (
        <>
          <div style={{ background: `linear-gradient(135deg, ${C.accent}, #C87F1F)`, borderRadius: 18, padding: 18, color: "#fff", marginTop: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 12, opacity: 0.85 }}>Available to borrow</div>
            <div style={{ fontFamily: "'Space Grotesk'", fontSize: 26, fontWeight: 700, margin: "4px 0 12px" }}>{fmt(maxBorrow, currency)}</div>
            <button onClick={onBorrow} style={{ background: "#fff", color: C.accent, border: "none", borderRadius: 12, padding: "11px", width: "100%", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>
              Borrow now
            </button>
          </div>

          {/* Interest rate settings */}
          <RateSelector rate={data.interestRate} onChange={onSetRate} />
        </>
      )}

      <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text, margin: "20px 0 10px" }}>How interest is split</div>
      <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}` }}>
        {[
          ["Savcred platform fee", "5% of interest paid"],
          ["Finance provider earnings", "95% of interest paid"],
          ["Borrowing limit", "50% of your total savings"],
          ["Credit check", "None — your savings are the collateral"],
        ].map(([k, v], i, arr) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <span style={{ fontSize: 12.5, color: C.textMuted }}>{k}</span>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: C.text, textAlign: "right" }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RateSelector({ rate, onChange }) {
  return (
    <div style={{ background: C.surface, borderRadius: 16, padding: 16, border: `1px solid ${C.border}`, marginBottom: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12.5, color: C.textMuted }}>Monthly interest rate to charge</span>
        <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 14, color: C.accent }}>{(rate * 100).toFixed(1)}%</span>
      </div>
      <input
        type="range" min={MIN_RATE} max={MAX_RATE} step={0.001} value={rate}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: C.accent }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: C.textMuted, marginTop: 2 }}>
        <span>{(MIN_RATE * 100).toFixed(0)}%</span><span>{(MAX_RATE * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}

function MoneyLinkCard({ mobileMoney, onLink }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, background: mobileMoney.linked ? C.primaryLight : C.dangerLight, borderRadius: 16, padding: 14 }}>
      <div style={{ width: 36, height: 36, borderRadius: 12, background: mobileMoney.linked ? C.primary : C.danger, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Smartphone size={17} color="#fff" />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>
          {mobileMoney.linked ? `${mobileMoney.provider} linked` : "Mobile money not linked"}
        </div>
        <div style={{ fontSize: 11.5, color: C.textMuted }}>
          {mobileMoney.linked ? mobileMoney.number : "Required to disburse or receive loans"}
        </div>
      </div>
      <button onClick={onLink} style={{ background: "none", border: `1px solid ${C.border}`, borderRadius: 10, padding: "7px 10px", fontSize: 11.5, fontWeight: 600, color: C.text, cursor: "pointer", flexShrink: 0 }}>
        {mobileMoney.linked ? "Change" : "Link"}
      </button>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div style={{ flex: 1, background: C.surface, borderRadius: 16, padding: 14, border: `1px solid ${C.border}` }}>
      <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 17, color: C.text }}>{value}</div>
    </div>
  );
}

/* ============================================================
   HISTORY SCREEN
============================================================ */
function HistoryScreen({ transactions, currency }) {
  return (
    <div style={{ padding: "20px 20px" }}>
      <ScreenHeader icon={<History size={20} color={C.primary} />} title="History" subtitle="Every deposit, loan and repayment" />
      {transactions.length === 0 ? (
        <div style={{ textAlign: "center", color: C.textMuted, fontSize: 13, marginTop: 40 }}>No activity yet.</div>
      ) : (
        transactions.map((t) => <TransactionRow key={t.id} t={t} currency={currency} />)
      )}
    </div>
  );
}

/* ============================================================
   PROFILE SCREEN
============================================================ */
function ProfileScreen({ data, currency, onPickPhoto, onReset, onSeeAll, onLinkMobileMoney, onUpdate, progressPct, availableBalance, expectedBalance }) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(data.name);

  const saveName = () => {
    if (nameDraft.trim()) onUpdate({ name: nameDraft.trim() });
    setEditingName(false);
  };

  return (
    <div style={{ padding: "20px 20px" }}>
      <ScreenHeader icon={<User size={20} color={C.primary} />} title="Profile" subtitle="Your Savcred account" />

      {/* Identity card */}
      <div style={{ background: C.surface, borderRadius: 18, padding: 18, border: `1px solid ${C.border}`, marginBottom: 16, display: "flex", alignItems: "center", gap: 14 }}>
        <Avatar photo={data.photo} size={56} onEdit={onPickPhoto} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {editingName ? (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === "Enter" && saveName()} autoFocus
                style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 15, border: `1px solid ${C.border}`, borderRadius: 8, padding: "4px 8px", flex: 1 }} />
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 16, color: C.text }}>{data.name}</span>
              <button onClick={() => setEditingName(true)} style={{ background: "none", border: "none", cursor: "pointer", padding: 2 }}><Pencil size={12} color={C.textMuted} /></button>
            </div>
          )}
          <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>Account ID: {data.accountId}</div>
        </div>
      </div>

      {/* Financial summary */}
      <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, marginBottom: 16 }}>
        {[
          ["Total balance", fmt(data.totalSaved, currency)],
          ["Amount borrowed", fmt(data.borrowedPrincipal, currency)],
          ["Available balance", fmt(availableBalance, currency)],
          ["Expected balance (loan settled)", fmt(expectedBalance, currency)],
          ["Savings target", fmt(data.annualTarget, currency)],
          ["Savings progress", `${progressPct.toFixed(0)}%`],
        ].map(([k, v], i, arr) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <span style={{ fontSize: 12.5, color: C.textMuted }}>{k}</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{v}</span>
          </div>
        ))}
      </div>

      {/* Transaction history preview */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text }}>Transaction history</span>
        <button onClick={onSeeAll} style={{ background: "none", border: "none", fontSize: 12, color: C.primary, fontWeight: 600, display: "flex", alignItems: "center", cursor: "pointer" }}>
          See all <ChevronRight size={14} />
        </button>
      </div>
      {data.transactions.slice(0, 2).map((t) => <TransactionRow key={t.id} t={t} currency={currency} />)}

      {/* Settings */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "22px 0 10px" }}>
        <Settings size={15} color={C.primary} />
        <span style={{ fontFamily: "'Space Grotesk'", fontWeight: 600, fontSize: 14, color: C.text }}>Settings</span>
      </div>

      <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 14, marginBottom: 12 }}>
        <div style={{ fontSize: 11.5, color: C.textMuted, marginBottom: 6 }}>Currency</div>
        <select
          value={currency}
          onChange={(e) => onUpdate({ currency: e.target.value })}
          style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 10, padding: "8px 10px", fontSize: 13, fontFamily: "'Inter'", color: C.text, background: C.bg }}
        >
          {Object.entries(CURRENCIES).map(([code, { label, symbol }]) => (
            <option key={code} value={code}>{symbol} — {label}</option>
          ))}
        </select>
      </div>

      <button onClick={onLinkMobileMoney} style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px", fontWeight: 600, fontSize: 13, color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
        <Smartphone size={14} /> {data.mobileMoney.linked ? "Manage mobile money" : "Link mobile money"}
      </button>

      <button onClick={onReset} style={{ width: "100%", background: "none", border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px", fontWeight: 600, fontSize: 13, color: C.textMuted, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <RotateCcw size={14} /> Reset demo data
      </button>
    </div>
  );
}

/* ============================================================
   SHARED
============================================================ */
function ScreenHeader({ icon, title, subtitle }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "8px 0 18px" }}>
      <div style={{ width: 38, height: 38, borderRadius: 12, background: C.primaryLight, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div>
      <div>
        <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 17, color: C.text }}>{title}</div>
        <div style={{ fontSize: 12, color: C.textMuted }}>{subtitle}</div>
      </div>
    </div>
  );
}

function BottomNav({ screen, setScreen }) {
  const items = [
    { key: "home", icon: Home, label: "Home" },
    { key: "save", icon: PiggyBank, label: "Save" },
    { key: "borrow", icon: Landmark, label: "Borrow" },
    { key: "history", icon: History, label: "History" },
    { key: "profile", icon: User, label: "Profile" },
  ];
  return (
    <div style={{ display: "flex", background: C.surface, borderTop: `1px solid ${C.border}`, padding: "10px 8px 16px" }}>
      {items.map(({ key, icon: Icon, label }) => {
        const active = screen === key;
        return (
          <button key={key} onClick={() => setScreen(key)} style={{ flex: 1, background: "none", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, color: active ? C.primary : C.textMuted }}>
            <Icon size={19} strokeWidth={active ? 2.4 : 2} />
            <span style={{ fontSize: 10, fontWeight: active ? 700 : 500 }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   MODALS
============================================================ */
function ModalShell({ title, subtitle, onClose, children }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "rgba(28,43,36,0.45)", display: "flex", alignItems: "flex-end", zIndex: 10 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "88%", overflowY: "auto", background: C.surface, borderRadius: "24px 24px 0 0", padding: "22px 22px 28px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: "'Space Grotesk'", fontWeight: 700, fontSize: 17, color: C.text }}>{title}</div>
            {subtitle && <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} style={{ background: C.bg, border: "none", borderRadius: 10, padding: 6, cursor: "pointer" }}><X size={16} color={C.textMuted} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AmountModal({ title, subtitle, defaultValue, max, accent, confirmLabel, note, validate, onConfirm, onClose }) {
  const [value, setValue] = useState(defaultValue);
  const clamped = max !== undefined ? Math.min(Math.max(0, value), max) : Math.max(0, value);
  const error = validate ? validate(clamped) : null;

  return (
    <ModalShell title={title} subtitle={subtitle} onClose={onClose}>
      <div style={{ margin: "4px 0 8px", textAlign: "center" }}>
        <div style={{ display: "inline-flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 20, fontWeight: 600, color: accent, fontFamily: "'Space Grotesk'" }}>K</span>
          <input type="number" value={value} onChange={(e) => setValue(Number(e.target.value))}
            style={{ fontFamily: "'Space Grotesk'", fontSize: 34, fontWeight: 700, color: C.text, border: "none", outline: "none", width: 160, textAlign: "center", background: "transparent" }} />
        </div>
        {max !== undefined && (
          <input type="range" min={0} max={max} step={10} value={clamped} onChange={(e) => setValue(Number(e.target.value))} style={{ width: "100%", marginTop: 14, accentColor: accent }} />
        )}
      </div>
      <div style={{ fontSize: 12, color: C.textMuted, textAlign: "center", lineHeight: 1.5, marginBottom: error ? 6 : 18 }}>{note(clamped || 0)}</div>
      {error && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, color: C.danger, marginBottom: 14 }}><AlertCircle size={13} />{error}</div>}
      <button onClick={() => !error && clamped > 0 && onConfirm(clamped)} disabled={!!error || clamped <= 0}
        style={{ width: "100%", background: !error && clamped > 0 ? accent : "#D9D9D9", color: "#fff", border: "none", borderRadius: 14, padding: "14px", fontWeight: 700, fontSize: 14.5, cursor: !error && clamped > 0 ? "pointer" : "not-allowed" }}>
        {confirmLabel}
      </button>
    </ModalShell>
  );
}

function BorrowModal({ eligible, hasActiveLoan, mobileMoneyLinked, maxBorrow, rate, currency, onSetRate, onLinkMoney, onConfirm, onClose }) {
  const [amount, setAmount] = useState(Math.min(500, maxBorrow));
  const clamped = Math.min(Math.max(0, amount), maxBorrow);
  const interestPayable = +(clamped * rate).toFixed(2);
  const totalRepayable = +(clamped + interestPayable).toFixed(2);
  const savcredFee = +(interestPayable * SAVCRED_FEE_SHARE).toFixed(2);
  const providerEarning = +(interestPayable * PROVIDER_EARN_SHARE).toFixed(2);

  let blockReason = null;
  if (hasActiveLoan) blockReason = "Repay your current loan before taking a new one.";
  else if (!eligible) blockReason = "You haven't reached 30% of your savings target yet.";
  else if (!mobileMoneyLinked) blockReason = "Link your mobile money to receive this loan.";
  else if (clamped <= 0) blockReason = "Enter an amount greater than 0.";

  return (
    <ModalShell title="Borrow against savings" subtitle={`Available: ${fmt(maxBorrow, currency)}`} onClose={onClose}>
      {!mobileMoneyLinked && (
        <button onClick={onLinkMoney} style={{ width: "100%", background: C.dangerLight, border: "none", borderRadius: 12, padding: "10px", fontSize: 12.5, fontWeight: 600, color: C.danger, cursor: "pointer", marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Smartphone size={14} /> Link mobile money first
        </button>
      )}

      <div style={{ margin: "4px 0 8px", textAlign: "center" }}>
        <div style={{ display: "inline-flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 20, fontWeight: 600, color: C.accent, fontFamily: "'Space Grotesk'" }}>{CURRENCIES[currency].symbol}</span>
          <input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))}
            style={{ fontFamily: "'Space Grotesk'", fontSize: 34, fontWeight: 700, color: C.text, border: "none", outline: "none", width: 160, textAlign: "center", background: "transparent" }} />
        </div>
        <input type="range" min={0} max={maxBorrow} step={10} value={clamped} onChange={(e) => setAmount(Number(e.target.value))} style={{ width: "100%", marginTop: 14, accentColor: C.accent }} />
      </div>

      <RateSelector rate={rate} onChange={onSetRate} />

      <div style={{ background: C.bg, borderRadius: 14, padding: 14, margin: "14px 0" }}>
        <BreakdownRow label="Loan amount" value={fmt(clamped, currency)} />
        <BreakdownRow label="Monthly interest rate" value={`${(rate * 100).toFixed(1)}%`} />
        <BreakdownRow label="Interest payable" value={fmt(interestPayable, currency)} />
        <BreakdownRow label="Total amount repayable" value={fmt(totalRepayable, currency)} bold />
        <div style={{ height: 1, background: C.border, margin: "8px 0" }} />
        <BreakdownRow label="Savcred fee (5%)" value={fmt(savcredFee, currency)} muted />
        <BreakdownRow label="Finance provider earnings (95%)" value={fmt(providerEarning, currency)} muted />
      </div>

      {blockReason && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.danger, marginBottom: 12, justifyContent: "center" }}>
          <AlertCircle size={13} />{blockReason}
        </div>
      )}

      <button onClick={() => !blockReason && onConfirm(clamped, rate)} disabled={!!blockReason}
        style={{ width: "100%", background: blockReason ? "#D9D9D9" : C.accent, color: "#fff", border: "none", borderRadius: 14, padding: "14px", fontWeight: 700, fontSize: 14.5, cursor: blockReason ? "not-allowed" : "pointer" }}>
        Confirm & disburse
      </button>
    </ModalShell>
  );
}

function BreakdownRow({ label, value, bold, muted }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0" }}>
      <span style={{ fontSize: 12, color: muted ? C.textMuted : C.text, fontWeight: muted ? 400 : 500 }}>{label}</span>
      <span style={{ fontSize: bold ? 14 : 12.5, fontWeight: bold ? 700 : 600, color: bold ? C.primary : C.text, fontFamily: bold ? "'Space Grotesk'" : "inherit" }}>{value}</span>
    </div>
  );
}

function RepayModal({ borrowedPrincipal, interestOwed, currency, onConfirm, onClose }) {
  const totalOutstanding = borrowedPrincipal + interestOwed;
  const [amount, setAmount] = useState(Math.min(500, totalOutstanding));
  const clamped = Math.min(Math.max(0, amount), totalOutstanding);
  const interestPaid = Math.min(clamped, interestOwed);
  const principalPaid = Math.max(0, clamped - interestPaid);
  const savcredFee = +(interestPaid * SAVCRED_FEE_SHARE).toFixed(2);
  const providerEarning = +(interestPaid * PROVIDER_EARN_SHARE).toFixed(2);

  return (
    <ModalShell title="Repay loan" subtitle={`Outstanding: ${fmt(totalOutstanding, currency)}`} onClose={onClose}>
      <div style={{ margin: "4px 0 8px", textAlign: "center" }}>
        <div style={{ display: "inline-flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 20, fontWeight: 600, color: C.primary, fontFamily: "'Space Grotesk'" }}>{CURRENCIES[currency].symbol}</span>
          <input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))}
            style={{ fontFamily: "'Space Grotesk'", fontSize: 34, fontWeight: 700, color: C.text, border: "none", outline: "none", width: 160, textAlign: "center", background: "transparent" }} />
        </div>
        <input type="range" min={0} max={totalOutstanding} step={10} value={clamped} onChange={(e) => setAmount(Number(e.target.value))} style={{ width: "100%", marginTop: 14, accentColor: C.primary }} />
      </div>

      <div style={{ background: C.bg, borderRadius: 14, padding: 14, margin: "14px 0" }}>
        <BreakdownRow label="Applied to interest" value={fmt(interestPaid, currency)} />
        <BreakdownRow label="Applied to principal" value={fmt(principalPaid, currency)} />
        <div style={{ height: 1, background: C.border, margin: "8px 0" }} />
        <BreakdownRow label="Savcred fee (5% of interest)" value={fmt(savcredFee, currency)} muted />
        <BreakdownRow label="Finance provider (95% of interest)" value={fmt(providerEarning, currency)} muted />
      </div>

      <button onClick={() => clamped > 0 && onConfirm(clamped)} disabled={clamped <= 0}
        style={{ width: "100%", background: clamped > 0 ? C.primary : "#D9D9D9", color: "#fff", border: "none", borderRadius: 14, padding: "14px", fontWeight: 700, fontSize: 14.5, cursor: clamped > 0 ? "pointer" : "not-allowed" }}>
        Confirm repayment
      </button>
    </ModalShell>
  );
}

function LinkMoneyModal({ existing, onConfirm, onClose }) {
  const [provider, setProvider] = useState(existing.provider || "MTN");
  const [number, setNumber] = useState(existing.number || "");
  const digitsOnly = number.replace(/\D/g, "");
  const valid = digitsOnly.length === 10;

  return (
    <ModalShell title="Link mobile money" subtitle="Used to send and receive loan funds" onClose={onClose}>
      <FieldLabel text="Provider" />
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {["MTN", "Airtel", "Zamtel"].map((p) => (
          <button key={p} onClick={() => setProvider(p)}
            style={{ flex: 1, padding: "10px 6px", borderRadius: 10, border: `1.5px solid ${provider === p ? C.primary : C.border}`, background: provider === p ? C.primaryLight : C.surface, color: provider === p ? C.primary : C.textMuted, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
            {p}
          </button>
        ))}
      </div>
      <FieldLabel text="Mobile money number" />
      <input
        value={number} onChange={(e) => setNumber(e.target.value)} placeholder="e.g. 0971234567"
        style={{ width: "100%", border: `1px solid ${number && !valid ? C.danger : C.border}`, borderRadius: 10, padding: "10px 12px", fontSize: 14, marginBottom: 6, boxSizing: "border-box" }}
      />
      {number && !valid && <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5, color: C.danger, marginBottom: 10 }}><AlertCircle size={12} />Enter a valid 10-digit number</div>}
      <button onClick={() => valid && onConfirm(provider, number)} disabled={!valid}
        style={{ width: "100%", background: valid ? C.primary : "#D9D9D9", color: "#fff", border: "none", borderRadius: 14, padding: "14px", fontWeight: 700, fontSize: 14.5, cursor: valid ? "pointer" : "not-allowed", marginTop: 12 }}>
        Link mobile money
      </button>
    </ModalShell>
  );
}
