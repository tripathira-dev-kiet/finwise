import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, CreditCard, Landmark, Target, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const BEST_FD_RATE = 8.59; // Best available NBFC FD rate (Shriram Finance)

function fmt(v) {
  return `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
}

function simulatePayoff(remaining, annualRate, monthlyPayment) {
  if (remaining <= 0 || monthlyPayment <= 0) return { months: 0, interest: 0 };
  const r = annualRate / 12 / 100;
  let bal = remaining;
  let months = 0;
  let totalInterest = 0;
  const MAX_MONTHS = 600;
  while (bal > 0.01 && months < MAX_MONTHS) {
    const interest = bal * r;
    if (monthlyPayment <= interest) return { months: Infinity, interest: Infinity };
    totalInterest += interest;
    bal = bal + interest - monthlyPayment;
    months++;
  }
  return { months, interest: totalInterest };
}

function getMonthsUntil(deadlineStr) {
  if (!deadlineStr) return null;
  const [y, m] = deadlineStr.split("-").map(Number);
  if (!y || !m) return null;
  const now = new Date();
  return (y - now.getFullYear()) * 12 + ((m - 1) - now.getMonth());
}

export function WhatIfSurplusCard({ currentPage = "goals" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [surplus, setSurplus] = useState("5000");

  const { data: debts = [] } = useQuery({
    queryKey: ["debts", user?.uid],
    queryFn: async () => {
      const r = await fetch(`${API_URL}/api/debts?uid=${user.uid}`);
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user?.uid,
  });

  const { data: goals = [] } = useQuery({
    queryKey: ["goals", user?.uid],
    queryFn: async () => {
      const r = await fetch(`${API_URL}/api/goals?uid=${user.uid}`);
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!user?.uid,
  });

  const analysis = useMemo(() => {
    const extra = Math.max(0, Number(surplus) || 0);
    if (extra <= 0) return null;

    // 1. Highest-interest active debt
    const activeDebts = Array.isArray(debts) ? debts.filter(d => d.remainingAmount > 0) : [];
    const topDebt = [...activeDebts].sort((a, b) => b.interestRate - a.interestRate)[0] || null;
    let debtResult = null;
    if (topDebt) {
      const basePayment = Math.max(Number(topDebt.emiAmount) || 0, (topDebt.remainingAmount * (topDebt.interestRate / 12 / 100)) + 100);
      const before = simulatePayoff(topDebt.remainingAmount, topDebt.interestRate, basePayment);
      const after = simulatePayoff(topDebt.remainingAmount, topDebt.interestRate, basePayment + extra);
      const monthsSaved = before.months !== Infinity && after.months !== Infinity ? Math.max(0, before.months - after.months) : null;
      const interestSaved = before.interest !== Infinity && after.interest !== Infinity ? Math.max(0, before.interest - after.interest) : null;
      debtResult = {
        name: topDebt.name,
        rate: topDebt.interestRate,
        monthsSaved,
        interestSaved,
        effectiveReturn: topDebt.interestRate,
      };
    }

    // 2. Best FD (Recurring monthly deposit for 1 year)
    const rMonthly = BEST_FD_RATE / 12 / 100;
    let fdMaturity = 0;
    for (let i = 1; i <= 12; i++) {
      fdMaturity += extra * Math.pow(1 + rMonthly, i);
    }
    const fdInvested = extra * 12;
    const fdInterest = fdMaturity - fdInvested;

    // 3. Closest upcoming goal
    const activeGoals = Array.isArray(goals)
      ? goals
          .map(g => ({ ...g, remaining: Math.max(0, g.target - g.current), monthsLeft: getMonthsUntil(g.deadline) }))
          .filter(g => g.remaining > 0 && g.monthsLeft !== null && g.monthsLeft > 0)
          .sort((a, b) => a.monthsLeft - b.monthsLeft)
      : [];
    const closestGoal = activeGoals[0] || null;
    let goalResult = null;
    if (closestGoal) {
      const currentSip = Math.max(closestGoal.sipNeeded || Math.round(closestGoal.remaining / closestGoal.monthsLeft), 1);
      const newMonths = Math.ceil(closestGoal.remaining / (currentSip + extra));
      const monthsFaster = Math.max(0, closestGoal.monthsLeft - newMonths);
      goalResult = {
        name: closestGoal.name,
        monthsFaster,
        newMonths,
      };
    }

    // Determine best recommendation
    let recommended = "fd";
    if (debtResult && debtResult.rate > BEST_FD_RATE) {
      recommended = "debt";
    } else if (goalResult && !debtResult && goalResult.monthsFaster > 0) {
      recommended = "goal";
    }

    return { extra, debtResult, fdInvested, fdInterest, goalResult, recommended };
  }, [surplus, debts, goals]);

  return (
    <Card className="p-5 glass-card border-primary/20 bg-primary/[0.03]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-sm">What-If Monthly Surplus</h3>
            <p className="text-xs text-muted-foreground">Preview where an extra monthly saving gives the biggest impact</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Extra/mo:</span>
          <div className="relative w-32">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-primary">₹</span>
            <Input
              type="number"
              min="0"
              step="500"
              value={surplus}
              onChange={(e) => setSurplus(e.target.value)}
              className="h-8 pl-6 pr-2 text-sm font-semibold bg-background"
              placeholder="5000"
            />
          </div>
        </div>
      </div>

      {analysis && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Option 1: Debt */}
          <div className={`p-3.5 rounded-xl border transition-all ${analysis.recommended === "debt" ? "border-primary bg-background shadow-sm" : "border-border/50 bg-background/60"}`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <CreditCard className="h-3.5 w-3.5 text-primary" /> Highest-Rate Debt
              </div>
              {analysis.recommended === "debt" && <Badge className="text-[10px] py-0 px-1.5">Best Move</Badge>}
            </div>
            {analysis.debtResult ? (
              <>
                <p className="text-xs text-muted-foreground truncate">{analysis.debtResult.name} ({analysis.debtResult.rate}% p.a.)</p>
                <p className="text-sm font-bold mt-1 text-primary">
                  {analysis.debtResult.interestSaved !== null ? `Save ${fmt(analysis.debtResult.interestSaved)} interest` : "Reduces principal faster"}
                </p>
                {analysis.debtResult.monthsSaved !== null && analysis.debtResult.monthsSaved > 0 && (
                  <p className="text-[11px] text-muted-foreground">{analysis.debtResult.monthsSaved} months faster payoff</p>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">No active debts — great position to invest or save!</p>
            )}
            {currentPage !== "debt" && (
              <Button variant="ghost" size="sm" className="h-7 px-0 mt-2 text-xs text-primary gap-1" onClick={() => navigate("/debt-planner")}>
                Open Debt Planner <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>

          {/* Option 2: FD */}
          <div className={`p-3.5 rounded-xl border transition-all ${analysis.recommended === "fd" ? "border-primary bg-background shadow-sm" : "border-border/50 bg-background/60"}`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Landmark className="h-3.5 w-3.5 text-primary" /> Best FD ({BEST_FD_RATE}%)
              </div>
              {analysis.recommended === "fd" && <Badge className="text-[10px] py-0 px-1.5">Best Move</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">1-year deposits: {fmt(analysis.fdInvested)}</p>
            <p className="text-sm font-bold mt-1 text-success">+{fmt(analysis.fdInterest)} interest/yr</p>
            <p className="text-[11px] text-muted-foreground">Before tax · Low risk return</p>
            {currentPage !== "fd" && (
              <Button variant="ghost" size="sm" className="h-7 px-0 mt-2 text-xs text-primary gap-1" onClick={() => navigate("/fd-optimizer")}>
                Open FD Optimizer <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>

          {/* Option 3: Closest Goal */}
          <div className={`p-3.5 rounded-xl border transition-all ${analysis.recommended === "goal" ? "border-primary bg-background shadow-sm" : "border-border/50 bg-background/60"}`}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Target className="h-3.5 w-3.5 text-primary" /> Closest Goal
              </div>
              {analysis.recommended === "goal" && <Badge className="text-[10px] py-0 px-1.5">Best Move</Badge>}
            </div>
            {analysis.goalResult ? (
              <>
                <p className="text-xs text-muted-foreground truncate">{analysis.goalResult.name}</p>
                <p className="text-sm font-bold mt-1 text-primary">
                  {analysis.goalResult.monthsFaster > 0 ? `${analysis.goalResult.monthsFaster} months sooner` : "Reaches goal faster"}
                </p>
                <p className="text-[11px] text-muted-foreground">Est. completion in ~{analysis.goalResult.newMonths} mo</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">Add an upcoming goal to preview how much sooner you'll hit it.</p>
            )}
            {currentPage !== "goals" && (
              <Button variant="ghost" size="sm" className="h-7 px-0 mt-2 text-xs text-primary gap-1" onClick={() => navigate("/goals")}>
                Open Goals <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
