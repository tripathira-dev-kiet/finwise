import { useState, useMemo, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { MetricCard } from "@/components/MetricCard";
import { Landmark, TrendingUp, Plus, Pencil, Trash2, Calculator, ArrowUpRight, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { WhatIfSurplusCard } from "@/components/WhatIfSurplusCard";

const MARKET_FDS = [
  { bank: "Shriram Finance", rate: 8.59, tenure: "1 Year", minAmount: 5000, special: true },
  { bank: "Bajaj Finance", rate: 8.25, tenure: "1 Year", minAmount: 15000, special: true },
  { bank: "Post Office", rate: 7.5, tenure: "1 Year", minAmount: 1000, special: true },
  { bank: "HDFC Bank", rate: 7.25, tenure: "1 Year", minAmount: 10000, special: false },
  { bank: "SBI", rate: 7.1, tenure: "1 Year", minAmount: 10000, special: false },
  { bank: "ICICI Bank", rate: 7.0, tenure: "1 Year", minAmount: 10000, special: false },
];

const TAX_SLABS = [0, 5, 10, 15, 20, 30];

const DEFAULT_FDS = [
  { id: "seed-hdfc", bank: "HDFC Bank", amount: 100000, rate: 7.0, maturity: "2027-09", isSample: true },
  { id: "seed-sbi", bank: "SBI", amount: 100000, rate: 6.8, maturity: "2027-12", isSample: true },
];

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

const fmt = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

function formatMaturity(maturityStr) {
  if (!maturityStr) return "—";
  if (/^\d{4}-\d{2}$/.test(maturityStr)) {
    const [y, m] = maturityStr.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }
  return maturityStr;
}

// Quarterly compounding interest (standard Indian bank FD formula)
function calcFDInterest(principal, annualRate, years) {
  const n = 4; // quarterly compounding
  const r = annualRate / 100;
  const maturity = principal * Math.pow(1 + r / n, n * years);
  return Math.max(0, maturity - principal);
}

export default function FDOptimizer() {
  const { user } = useAuth();
  const storageKey = `finwise_fds_${user?.uid || "guest"}`;

  const [myFDs, setMyFDs] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFD, setEditingFD] = useState(null);
  const [form, setForm] = useState({ bank: "", amount: "", rate: "", maturity: "" });

  // Interactive Re-Investment & Post-Tax Return Calculator state
  const [calcAmount, setCalcAmount] = useState("100000");
  const [calcTenure, setCalcTenure] = useState("1");
  const [calcUnit, setCalcUnit] = useState("years"); // "months" | "years"
  const [taxSlab, setTaxSlab] = useState(10);

  // Load FDs from localStorage (pre-seed only if never set)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setMyFDs(parsed);
          return;
        }
      }
      setMyFDs(DEFAULT_FDS);
      localStorage.setItem(storageKey, JSON.stringify(DEFAULT_FDS));
    } catch {
      setMyFDs(DEFAULT_FDS);
    }
  }, [storageKey]);

  const persistFDs = (next) => {
    setMyFDs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const openAdd = () => {
    setEditingFD(null);
    setForm({ bank: "", amount: "", rate: "", maturity: "" });
    setModalOpen(true);
  };

  const openEdit = (fd) => {
    setEditingFD(fd);
    setForm({
      bank: fd.bank || "",
      amount: String(fd.amount ?? ""),
      rate: String(fd.rate ?? ""),
      maturity: fd.maturity || "",
    });
    setModalOpen(true);
  };

  const handleSaveFD = (e) => {
    e.preventDefault();
    if (!form.bank.trim() || !Number(form.amount) || !Number(form.rate)) {
      toast.error("Please fill bank name, amount, and interest rate");
      return;
    }

    const entry = {
      id: editingFD ? editingFD.id : `fd-${Date.now()}`,
      bank: form.bank.trim(),
      amount: Math.max(0, Number(form.amount)),
      rate: Math.max(0, Number(form.rate)),
      maturity: form.maturity || "2027-12",
      isSample: false,
    };

    if (editingFD) {
      persistFDs(myFDs.map(f => (f.id === editingFD.id ? entry : f)));
      toast.success("Fixed deposit updated");
    } else {
      persistFDs([...myFDs, entry]);
      toast.success("Fixed deposit added");
    }
    setModalOpen(false);
    setEditingFD(null);
  };

  const handleDeleteFD = (id) => {
    persistFDs(myFDs.filter(f => f.id !== id));
    toast.success("Fixed deposit removed");
  };

  // Summary Metrics
  const summary = useMemo(() => {
    const totalValue = myFDs.reduce((s, f) => s + (Number(f.amount) || 0), 0);
    const annualInterest = myFDs.reduce((s, f) => s + calcFDInterest(Number(f.amount) || 0, Number(f.rate) || 0, 1), 0);
    const lowestRateFD = [...myFDs].sort((a, b) => Number(a.rate) - Number(b.rate))[0] || null;
    return { totalValue, annualInterest, lowestRateFD };
  }, [myFDs]);

  // Interactive Comparison + Post-Tax Return Calculations
  const comparison = useMemo(() => {
    const principal = Math.max(0, Number(calcAmount) || 0);
    const tenureNum = Math.max(0.1, Number(calcTenure) || 1);
    const years = calcUnit === "months" ? tenureNum / 12 : tenureNum;
    const taxFactor = 1 - taxSlab / 100;

    const rows = MARKET_FDS.map((fd) => {
      const preTaxInterest = calcFDInterest(principal, fd.rate, years);
      const postTaxInterest = preTaxInterest * taxFactor;
      const postTaxYield = fd.rate * taxFactor;
      const postTaxMaturity = principal + postTaxInterest;
      return {
        ...fd,
        preTaxInterest,
        postTaxInterest,
        postTaxYield,
        postTaxMaturity,
      };
    }).sort((a, b) => b.postTaxInterest - a.postTaxInterest);

    const bestOption = rows[0];

    let switchGain = null;
    if (summary.lowestRateFD && bestOption) {
      const lowestPreTax = calcFDInterest(summary.lowestRateFD.amount, summary.lowestRateFD.rate, years);
      const bestPreTaxForLowest = calcFDInterest(summary.lowestRateFD.amount, bestOption.rate, years);
      const preTaxGain = Math.max(0, bestPreTaxForLowest - lowestPreTax);
      const postTaxGain = preTaxGain * taxFactor;
      if (preTaxGain > 0) {
        switchGain = {
          fromBank: summary.lowestRateFD.bank,
          fromRate: summary.lowestRateFD.rate,
          fromAmount: summary.lowestRateFD.amount,
          toBank: bestOption.bank,
          toRate: bestOption.rate,
          preTaxGain,
          postTaxGain,
          tenureLabel: `${tenureNum} ${calcUnit}`,
        };
      }
    }

    return { rows, bestOption, switchGain, years };
  }, [calcAmount, calcTenure, calcUnit, taxSlab, summary.lowestRateFD]);

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={item} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">FD Optimizer</h1>
          <p className="text-muted-foreground text-sm mt-1">Compare rates and maximize your post-tax fixed deposit returns</p>
        </div>
        <Button onClick={openAdd} className="gap-2 self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Add Fixed Deposit
        </Button>
      </motion.div>

      {/* Summary Cards */}
      <motion.div variants={item} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard title="Total FD Value" value={fmt(summary.totalValue)} change={`${myFDs.length} active ${myFDs.length === 1 ? "FD" : "FDs"}`} changeType="neutral" icon={Landmark} />
        <MetricCard title="Expected Annual Interest" value={fmt(summary.annualInterest)} change="Compounded quarterly" changeType="positive" icon={TrendingUp} />
        <MetricCard
          title="Best Post-Tax Yield"
          value={comparison.bestOption ? `${comparison.bestOption.postTaxYield.toFixed(2)}%` : "—"}
          change={`${comparison.bestOption?.bank || ""} @ ${taxSlab}% slab`}
          changeType="positive"
          icon={TrendingUp}
        />
      </motion.div>

      {/* My Fixed Deposits */}
      <motion.div variants={item}>
        <Card className="p-5 glass-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold">My Fixed Deposits</h3>
            {myFDs.some(f => f.isSample) && (
              <Badge variant="outline" className="text-[10px]">Includes editable sample FDs</Badge>
            )}
          </div>
          {myFDs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl">
              <Landmark className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No active fixed deposits yet.</p>
              <Button variant="outline" size="sm" className="mt-3 gap-1" onClick={openAdd}>
                <Plus className="h-3.5 w-3.5" /> Add Your First FD
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {myFDs.map((fd) => {
                const annualInt = calcFDInterest(fd.amount, fd.rate, 1);
                return (
                  <div key={fd.id} className="p-4 rounded-xl border border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold">{fd.bank}</h4>
                        {fd.isSample && <Badge variant="outline" className="text-[10px] py-0">Sample</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{fd.rate}% p.a. · Matures {formatMaturity(fd.maturity)}</p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-left sm:text-right">
                        <p className="font-bold font-display">{fmt(fd.amount)}</p>
                        <p className="text-xs text-success">Interest: {fmt(annualInt)}/yr</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(fd)} aria-label={`Edit ${fd.bank}`}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive/80" onClick={() => handleDeleteFD(fd.id)} aria-label={`Delete ${fd.bank}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </motion.div>

      {/* Switch Gain Highlight */}
      {comparison.switchGain && (
        <motion.div variants={item}>
          <Card className="p-4 border-primary/25 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <ArrowUpRight className="h-4 w-4 text-primary" />
              </div>
              <div className="text-xs sm:text-sm">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  Switch Gain Opportunity <Sparkles className="h-3.5 w-3.5 text-primary" />
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Moving your lowest-rate FD (<strong>{comparison.switchGain.fromBank}</strong> {fmt(comparison.switchGain.fromAmount)} @ {comparison.switchGain.fromRate}%) to <strong>{comparison.switchGain.toBank}</strong> ({comparison.switchGain.toRate}%) over {comparison.switchGain.tenureLabel} earns an extra <strong className="text-success">{fmt(comparison.switchGain.postTaxGain)} post-tax</strong> ({fmt(comparison.switchGain.preTaxGain)} pre-tax).
                </p>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Comparison & Interactive Post-Tax Return Calculator */}
      <motion.div variants={item}>
        <Card className="glass-card overflow-hidden">
          <div className="p-5 border-b border-border/50 space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold">FD Re-Investment &amp; Post-Tax Return Calculator</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="grid gap-1.5">
                <Label className="text-xs">Investment Amount (₹)</Label>
                <Input
                  type="number"
                  min="1000"
                  step="5000"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  className="bg-muted/30"
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs">Tenure</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="1"
                    value={calcTenure}
                    onChange={(e) => setCalcTenure(e.target.value)}
                    className="bg-muted/30"
                  />
                  <Select value={calcUnit} onValueChange={setCalcUnit}>
                    <SelectTrigger className="w-28 bg-muted/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="months">Months</SelectItem>
                      <SelectItem value="years">Years</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs">Your Tax Slab</Label>
                <div className="flex flex-wrap gap-1.5">
                  {TAX_SLABS.map((slab) => (
                    <button
                      key={slab}
                      type="button"
                      onClick={() => setTaxSlab(slab)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-all ${
                        taxSlab === slab
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-muted/30 text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      {slab}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">Institution</th>
                  <th className="text-right p-3 font-medium">Rate</th>
                  <th className="text-right p-3 font-medium">Post-Tax Yield*</th>
                  <th className="text-right p-3 font-medium">Post-Tax Interest</th>
                  <th className="text-right p-3 font-medium">Maturity Value</th>
                  <th className="text-center p-3 font-medium">Type</th>
                </tr>
              </thead>
              <tbody>
                {comparison.rows.map((fd, idx) => {
                  const isBest = idx === 0;
                  return (
                    <tr key={fd.bank} className={`border-b border-border/50 transition-colors ${isBest ? "bg-primary/5" : "hover:bg-muted/30"}`}>
                      <td className="p-3 font-medium">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{fd.bank}</span>
                          {isBest && <Badge className="text-[10px] py-0 px-1.5">Best Pick</Badge>}
                        </div>
                        <p className="text-[10px] text-muted-foreground">Min: {fmt(fd.minAmount)}</p>
                      </td>
                      <td className="p-3 text-right text-success font-semibold">{fd.rate}%</td>
                      <td className="p-3 text-right font-medium">{fd.postTaxYield.toFixed(2)}%</td>
                      <td className="p-3 text-right text-success font-semibold">{fmt(fd.postTaxInterest)}</td>
                      <td className="p-3 text-right font-bold">{fmt(fd.postTaxMaturity)}</td>
                      <td className="p-3 text-center">
                        <Badge variant={fd.special ? "default" : "secondary"} className="text-xs">
                          {fd.special ? "NBFC/Govt" : "Bank"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-3 text-xs text-muted-foreground">
            *Post-tax yield &amp; returns calculated using your selected <strong>{taxSlab}%</strong> tax slab with quarterly compounding over {calcTenure} {calcUnit}.
          </div>
        </Card>
      </motion.div>

      {/* What-If Surplus Helper */}
      <motion.div variants={item}>
        <WhatIfSurplusCard currentPage="fd" />
      </motion.div>

      {/* Add / Edit FD Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[430px]">
          <DialogHeader>
            <DialogTitle>{editingFD ? "Edit Fixed Deposit" : "Add Fixed Deposit"}</DialogTitle>
            <DialogDescription>Track your active FDs to calculate switch gains accurately.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFD} className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="fd-bank">Bank / NBFC Name *</Label>
              <Input
                id="fd-bank"
                placeholder="e.g. HDFC Bank, SBI, Bajaj Finance"
                value={form.bank}
                onChange={(e) => setForm({ ...form, bank: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="fd-amount">Amount (₹) *</Label>
                <Input
                  id="fd-amount"
                  type="number"
                  min="1000"
                  placeholder="100000"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="fd-rate">Interest Rate (%) *</Label>
                <Input
                  id="fd-rate"
                  type="number"
                  step="0.01"
                  min="0.1"
                  placeholder="7.25"
                  value={form.rate}
                  onChange={(e) => setForm({ ...form, rate: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fd-maturity">Maturity Month</Label>
              <Input
                id="fd-maturity"
                type="month"
                value={form.maturity}
                onChange={(e) => setForm({ ...form, maturity: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit">{editingFD ? "Save Changes" : "Add FD"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
