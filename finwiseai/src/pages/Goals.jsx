import { Card } from "@/components/ui/card";
import { Target, Plus, Trash2, Wallet, Brain, Loader2, Pencil, AlertTriangle, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WhatIfSurplusCard } from "@/components/WhatIfSurplusCard";

const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

const DEMO_GOALS = [
  {
    _id: "demo-emergency-fund",
    name: "Emergency Fund",
    target: 180000,
    current: 45000,
    deadline: "2027-12",
    priority: "High",
    isDemo: true,
  },
  {
    _id: "demo-bike-upgrade",
    name: "Bike Upgrade",
    target: 150000,
    current: 30000,
    deadline: "2028-06",
    priority: "Medium",
    isDemo: true,
  },
];

const fmt = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

function getGoalMetrics(goal, monthlyIncome) {
  const target = Math.max(0, Number(goal.target) || 0);
  const current = Math.max(0, Number(goal.current) || 0);
  const remaining = Math.max(0, target - current);
  const progress = target > 0 ? Math.min((current / target) * 100, 100) : 0;

  let monthsLeft = null;
  if (goal.deadline && /^\d{4}-\d{2}/.test(goal.deadline)) {
    const [y, m] = goal.deadline.split("-").map(Number);
    const now = new Date();
    monthsLeft = (y - now.getFullYear()) * 12 + ((m - 1) - now.getMonth());
  }

  let status = "on_track";
  let sipNeeded = 0;

  if (remaining <= 0) {
    status = "completed";
  } else if (monthsLeft === null) {
    status = "no_deadline";
  } else if (monthsLeft < 0) {
    status = "overdue";
  } else if (monthsLeft === 0) {
    status = "due_this_month";
  } else {
    sipNeeded = Math.round(remaining / monthsLeft);
  }

  const exceedsHalfIncome =
    status === "on_track" && monthlyIncome > 0 && sipNeeded > monthlyIncome * 0.5;

  return { target, current, remaining, progress, monthsLeft, status, sipNeeded, exceedsHalfIncome };
}

function formatDeadline(deadlineStr) {
  if (!deadlineStr || !/^\d{4}-\d{2}/.test(deadlineStr)) return deadlineStr || "Not set";
  const [y, m] = deadlineStr.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export default function Goals() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [goals, setGoals] = useState([]);
  const [salary, setSalary] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingSalary, setIsSavingSalary] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);

  // Dialog states
  const [addOpen, setAddOpen] = useState(false);
  const [editGoal, setEditGoal] = useState(null);
  const [addFundsGoal, setAddFundsGoal] = useState(null);
  const [fundsAmount, setFundsAmount] = useState("");

  // New / Edit goal form state
  const emptyForm = { name: "", target: "", current: "", deadline: "", priority: "Medium" };
  const [form, setForm] = useState(emptyForm);

  const fetchData = async () => {
    if (!user) return;
    try {
      setIsLoading(true);
      const [goalsRes, savingsRes] = await Promise.all([
        fetch(`${API_URL}/api/goals?uid=${user.uid}`),
        fetch(`${API_URL}/api/savings?uid=${user.uid}`)
      ]);

      const goalsData = await goalsRes.json();
      const savingsData = await savingsRes.json();

      setGoals(Array.isArray(goalsData) ? goalsData : []);
      setSalary(Number(savingsData?.monthlySalary) || 0);
    } catch (error) {
      console.error("Fetch error:", error);
      toast.error("Failed to load data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const usingDemoGoals = goals.length === 0;
  const displayedGoals = usingDemoGoals ? DEMO_GOALS : goals;

  const monthlyIncome = Number(salary) || 0;

  const totalRequiredSip = useMemo(() => {
    return displayedGoals.reduce((sum, g) => {
      const m = getGoalMetrics(g, monthlyIncome);
      return sum + (m.status === "on_track" ? m.sipNeeded : 0);
    }, 0);
  }, [displayedGoals, monthlyIncome]);

  const handleSeedDemoGoals = async () => {
    if (!user) return;
    try {
      setIsSeedingDemo(true);
      await Promise.all(
        DEMO_GOALS.map((g) => {
          const m = getGoalMetrics(g, monthlyIncome);
          return fetch(`${API_URL}/api/goals`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              uid: user.uid,
              name: g.name,
              target: g.target,
              current: g.current,
              deadline: g.deadline,
              priority: g.priority,
              sipNeeded: m.sipNeeded,
            }),
          });
        })
      );
      toast.success("Sample goals saved to your account");
      fetchData();
    } catch {
      toast.error("Failed to save sample goals");
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const openAddDialog = () => {
    setForm(emptyForm);
    setAddOpen(true);
  };

  const openEditDialog = (goal) => {
    setEditGoal(goal);
    setForm({
      name: goal.name || "",
      target: String(goal.target ?? ""),
      current: String(goal.current ?? 0),
      deadline: goal.deadline || "",
      priority: goal.priority || "Medium",
    });
  };

  const handleAddGoal = async () => {
    if (!form.name.trim() || !form.target || !form.deadline) {
      toast.error("Please fill all required fields");
      return;
    }
    const targetNum = Number(form.target);
    const currentNum = Number(form.current) || 0;
    if (targetNum <= 0) {
      toast.error("Target amount must be greater than ₹0");
      return;
    }

    try {
      setIsSubmitting(true);
      const metrics = getGoalMetrics({ target: targetNum, current: currentNum, deadline: form.deadline }, monthlyIncome);
      const res = await fetch(`${API_URL}/api/goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          name: form.name.trim(),
          target: targetNum,
          current: currentNum,
          deadline: form.deadline,
          priority: form.priority,
          sipNeeded: metrics.sipNeeded,
        })
      });

      if (res.ok) {
        toast.success("Goal added successfully");
        setAddOpen(false);
        setForm(emptyForm);
        fetchData();
      } else {
        const errorData = await res.json();
        throw new Error(errorData.details || errorData.error || "Failed to add goal");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateGoal = async () => {
    if (!editGoal) return;
    if (!form.name.trim() || !form.target || !form.deadline) {
      toast.error("Please fill all required fields");
      return;
    }
    const targetNum = Number(form.target);
    const currentNum = Math.max(0, Number(form.current) || 0);
    if (targetNum <= 0) {
      toast.error("Target amount must be greater than ₹0");
      return;
    }
    const metrics = getGoalMetrics({ target: targetNum, current: currentNum, deadline: form.deadline }, monthlyIncome);

    // If user edits a demo goal, persist it as a real goal
    if (editGoal.isDemo) {
      try {
        setIsSubmitting(true);
        const res = await fetch(`${API_URL}/api/goals`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: user.uid,
            name: form.name.trim(),
            target: targetNum,
            current: currentNum,
            deadline: form.deadline,
            priority: form.priority,
            sipNeeded: metrics.sipNeeded,
          }),
        });
        if (res.ok) {
          toast.success("Goal saved to your account");
          setEditGoal(null);
          fetchData();
        }
      } catch {
        toast.error("Failed to save goal");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch(`${API_URL}/api/goals/${editGoal._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          target: targetNum,
          current: currentNum,
          deadline: form.deadline,
          priority: form.priority,
          sipNeeded: metrics.sipNeeded,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGoals(prev => prev.map(g => (g._id === editGoal._id ? updated : g)));
        toast.success("Goal updated");
        setEditGoal(null);
      } else {
        throw new Error("Failed to update goal");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddFunds = async () => {
    if (!addFundsGoal) return;
    const addAmount = Number(fundsAmount);
    if (!addAmount || addAmount <= 0) {
      toast.error("Enter a valid amount to add");
      return;
    }

    const newCurrent = Math.max(0, (Number(addFundsGoal.current) || 0) + addAmount);
    const metrics = getGoalMetrics({ ...addFundsGoal, current: newCurrent }, monthlyIncome);

    if (addFundsGoal.isDemo) {
      toast.info("Save sample goals to your account first to update progress permanently.");
      setAddFundsGoal(null);
      setFundsAmount("");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await fetch(`${API_URL}/api/goals/${addFundsGoal._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current: newCurrent,
          sipNeeded: metrics.sipNeeded,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGoals(prev => prev.map(g => (g._id === addFundsGoal._id ? updated : g)));
        toast.success(`Added ${fmt(addAmount)} to ${addFundsGoal.name}`);
        setAddFundsGoal(null);
        setFundsAmount("");
      } else {
        throw new Error("Failed to update saved amount");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGoal = async (goal) => {
    if (goal.isDemo) {
      toast.info("Sample goals are placeholders. Add your own goal or save them to customize.");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/goals/${goal._id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Goal deleted");
        setGoals(prev => prev.filter(g => g._id !== goal._id));
      }
    } catch {
      toast.error("Failed to delete goal");
    }
  };

  const handleSaveSalary = async () => {
    try {
      setIsSavingSalary(true);
      const res = await fetch(`${API_URL}/api/savings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          monthlySalary: Number(salary) || 0
        })
      });

      if (res.ok) {
        toast.success("Salary updated");
      }
    } catch {
      toast.error("Failed to update salary");
    } finally {
      setIsSavingSalary(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={item} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display">Financial Goals</h1>
          <p className="text-muted-foreground text-sm mt-1">Track progress and get AI-powered strategy</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Card className="flex flex-col p-3 bg-muted/40 border border-primary/20 hover:border-primary/40 transition-colors w-44">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="h-3.5 w-3.5 text-primary" />
              <span className="text-[10px] uppercase text-muted-foreground font-bold tracking-wider">Monthly Income</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold text-primary">₹</span>
              <input
                type="number"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                onBlur={handleSaveSalary}
                className="bg-transparent font-bold text-lg outline-none w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                placeholder="0"
              />
              {isSavingSalary && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />}
            </div>
          </Card>

          <Button onClick={openAddDialog} className="gap-2">
            <Plus className="h-4 w-4" /> Add Goal
          </Button>
        </div>
      </motion.div>

      {/* Demo Banner */}
      {usingDemoGoals && (
        <motion.div variants={item}>
          <Card className="p-4 bg-primary/5 border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              <p className="text-xs text-muted-foreground">
                Showing <strong className="text-foreground">sample goals</strong> with realistic future deadlines. Save them to your account or add your own!
              </p>
            </div>
            <Button size="sm" variant="outline" className="border-primary/30 text-primary shrink-0" onClick={handleSeedDemoGoals} disabled={isSeedingDemo}>
              {isSeedingDemo ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save Sample Goals
            </Button>
          </Card>
        </motion.div>
      )}

      {/* Overall Feasibility Summary */}
      {monthlyIncome > 0 && totalRequiredSip > monthlyIncome * 0.5 && (
        <motion.div variants={item}>
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Combined active SIPs require <strong>{fmt(totalRequiredSip)}/mo</strong>, which exceeds <strong>50%</strong> of your monthly income ({fmt(monthlyIncome)}). Consider extending deadlines or adjusting targets.
            </p>
          </div>
        </motion.div>
      )}

      {/* Goal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {displayedGoals.map((g) => {
          const m = getGoalMetrics(g, monthlyIncome);
          return (
            <motion.div key={g._id} variants={item}>
              <Card className="p-5 glass-card hover:shadow-md transition-shadow relative h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <Target className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold truncate">{g.name}</h3>
                          {g.isDemo && <Badge variant="outline" className="text-[10px] py-0">Sample</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">Deadline: {formatDeadline(g.deadline)}</p>
                      </div>
                    </div>
                    <Badge variant={g.priority === "High" ? "destructive" : "secondary"} className="text-xs shrink-0">
                      {g.priority}
                    </Badge>
                  </div>

                  {/* Status / Feasibility Badges */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {m.status === "completed" && (
                      <Badge className="text-[10px] gap-1 bg-success/15 text-success border-success/30 hover:bg-success/15">
                        <CheckCircle2 className="h-3 w-3" /> Goal Reached
                      </Badge>
                    )}
                    {m.status === "overdue" && (
                      <Badge variant="destructive" className="text-[10px] gap-1">
                        <Clock className="h-3 w-3" /> Overdue — extend deadline
                      </Badge>
                    )}
                    {m.status === "due_this_month" && (
                      <Badge className="text-[10px] gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/15">
                        <Clock className="h-3 w-3" /> Due this month
                      </Badge>
                    )}
                    {m.exceedsHalfIncome && (
                      <Badge className="text-[10px] gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/15">
                        <AlertTriangle className="h-3 w-3" /> Exceeds 50% of income — consider extending deadline
                      </Badge>
                    )}
                  </div>

                  {/* Progress */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{fmt(m.current)}</span>
                      <span className="font-medium">{fmt(m.target)}</span>
                    </div>
                    <Progress value={m.progress} className="h-2.5" />
                    <div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
                      <span>{m.progress.toFixed(0)}% complete</span>
                      {m.status === "completed" && <span className="text-success font-medium">Target achieved!</span>}
                      {m.status === "overdue" && (
                        <span className="text-destructive font-medium">Remaining: {fmt(m.remaining)}</span>
                      )}
                      {m.status === "due_this_month" && (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">Remaining: {fmt(m.remaining)}</span>
                      )}
                      {m.status === "on_track" && (
                        <span>
                          SIP needed: <strong className="text-foreground">{fmt(m.sipNeeded)}/mo</strong> ({m.monthsLeft} mo left)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Actions (always visible for mobile friendliness) */}
                <div className="mt-4 pt-3 border-t border-border/50 flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/10"
                    onClick={() => {
                      setAddFundsGoal(g);
                      setFundsAmount("");
                    }}
                  >
                    <Plus className="h-3 w-3" /> Update Saved (+₹)
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" onClick={() => openEditDialog(g)}>
                      <Pencil className="h-3 w-3" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive/80"
                      onClick={() => handleDeleteGoal(g)}
                      aria-label={`Delete ${g.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* What-If Surplus Helper */}
      <motion.div variants={item}>
        <WhatIfSurplusCard currentPage="goals" />
      </motion.div>

      {/* AI Strategy CTA */}
      <motion.div variants={item}>
        <Card className="p-6 bg-primary/5 border-primary/20 border-dashed flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Brain className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Get AI Strategy</h3>
              <p className="text-muted-foreground text-sm">Let our AI analyze your income and goals to provide a custom strategy.</p>
            </div>
          </div>
          <Button onClick={() => navigate("/ai-advisor", { state: { initialQuery: `Based on my monthly salary of ${fmt(monthlyIncome)} and my financial goals, what should be my emergency fund strategy and investment allocation?` } })} className="shrink-0 gap-2">
            Ask AI Advisor
          </Button>
        </Card>
      </motion.div>

      {/* Add / Edit Goal Dialog */}
      <Dialog open={addOpen || !!editGoal} onOpenChange={(open) => { if (!open) { setAddOpen(false); setEditGoal(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editGoal ? "Edit Financial Goal" : "Add New Financial Goal"}</DialogTitle>
            <DialogDescription>Set a realistic target and future deadline to calculate your monthly SIP.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="goal-name">Goal Name</Label>
              <Input id="goal-name" placeholder="e.g. Emergency Fund" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="goal-target">Target Amount (₹)</Label>
                <Input id="goal-target" type="number" placeholder="180000" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="goal-current">Current Savings (₹)</Label>
                <Input id="goal-current" type="number" placeholder="0" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="goal-deadline">Deadline (Month & Year)</Label>
                <Input id="goal-deadline" type="month" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(val) => setForm({ ...form, priority: val })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.target && form.deadline && (() => {
              const preview = getGoalMetrics({ target: form.target, current: form.current, deadline: form.deadline }, monthlyIncome);
              return (
                <div className="p-3 rounded-lg bg-muted/40 border border-dashed text-xs text-muted-foreground">
                  {preview.status === "completed" && "🎉 This goal is already reached!"}
                  {preview.status === "overdue" && "⚠️ This deadline is in the past. Pick a future month to calculate a realistic SIP."}
                  {preview.status === "due_this_month" && `⏳ Due this month — remaining amount: ${fmt(preview.remaining)}`}
                  {preview.status === "on_track" && (
                    <>
                      Required monthly SIP: <strong className="text-foreground">{fmt(preview.sipNeeded)}/mo</strong> over {preview.monthsLeft} months.
                      {preview.exceedsHalfIncome && <span className="block text-amber-600 dark:text-amber-400 mt-1">⚠️ Exceeds 50% of your monthly income ({fmt(monthlyIncome)}).</span>}
                    </>
                  )}
                </div>
              );
            })()}
          </div>
          <DialogFooter>
            <Button onClick={editGoal ? handleUpdateGoal : handleAddGoal} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editGoal ? "Save Changes" : "Create Goal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Saved Amount (+₹) Dialog */}
      <Dialog open={!!addFundsGoal} onOpenChange={(open) => { if (!open) setAddFundsGoal(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Update Saved Amount</DialogTitle>
            <DialogDescription>
              Add a contribution to <strong>{addFundsGoal?.name}</strong> (currently {fmt(addFundsGoal?.current || 0)} of {fmt(addFundsGoal?.target || 0)}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid gap-2">
              <Label htmlFor="add-funds">Amount to Add (₹)</Label>
              <Input
                id="add-funds"
                type="number"
                min="1"
                placeholder="e.g. 5000"
                value={fundsAmount}
                onChange={(e) => setFundsAmount(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[2000, 5000, 10000, 25000].map((preset) => (
                <Button key={preset} type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setFundsAmount(String(preset))}>
                  +{fmt(preset)}
                </Button>
              ))}
            </div>
            {Number(fundsAmount) > 0 && addFundsGoal && (
              <p className="text-xs text-muted-foreground">
                New saved balance: <strong className="text-primary">{fmt((Number(addFundsGoal.current) || 0) + Number(fundsAmount))}</strong>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleAddFunds} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Add Funds
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
