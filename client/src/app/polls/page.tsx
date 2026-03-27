"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Vote,
  Plus,
  X,
  Send,
  Check,
  Lock,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";

export default function PollsPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [polls, setPolls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);

  const fetchPolls = useCallback(async () => {
    try {
      const data = await api.getPolls();
      setPolls(data.polls);
    } catch {
      toast("Failed to load polls", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (user) fetchPolls();
  }, [user, authLoading, fetchPolls, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || validOptions.length < 2) {
      toast("Need a question and at least 2 options", "error");
      return;
    }
    setSubmitting(true);
    try {
      await api.createPoll({ question: question.trim(), options: validOptions });
      setQuestion("");
      setOptions(["", ""]);
      setShowForm(false);
      toast("Poll created!");
      fetchPolls();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmitting(false);
  };

  const handleVote = async (pollId: string, optionId: string) => {
    try {
      await api.vote(pollId, optionId);
      toast("Vote recorded!");
      fetchPolls();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleClose = async (pollId: string) => {
    try {
      await api.closePoll(pollId);
      toast("Poll closed");
      fetchPolls();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleDelete = async (pollId: string) => {
    try {
      await api.deletePoll(pollId);
      toast("Poll deleted");
      fetchPolls();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const addOption = () => setOptions((prev) => [...prev, ""]);
  const removeOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };
  const updateOption = (index: number, value: string) => {
    setOptions((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 page-enter">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Polls</h1>
          <p className="mt-1 text-sm text-stone-500">Vote to help decide where to order from</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowForm((prev) => !prev)} className="btn-primary text-sm">
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? "Cancel" : "New Poll"}
          </button>
        )}
      </div>

      {/* Create Poll Form (Admin) */}
      {showForm && (
        <form onSubmit={handleCreate} className="mb-8 rounded-2xl border border-brand-200 bg-brand-50/50 p-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-stone-700">Question</label>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="input-base"
              placeholder="e.g. Where should we order from today?"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-stone-700">Options</label>
            <div className="space-y-2">
              {options.map((option, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    value={option}
                    onChange={(e) => updateOption(index, e.target.value)}
                    className="input-base flex-1"
                    placeholder={`Option ${index + 1}`}
                  />
                  {options.length > 2 && (
                    <button type="button" onClick={() => removeOption(index)} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button type="button" onClick={addOption} className="mt-2 text-sm font-medium text-brand-600 hover:text-brand-700">
              + Add option
            </button>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary text-sm">
            {submitting ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <>
                <Send className="h-4 w-4" />
                Create Poll
              </>
            )}
          </button>
        </form>
      )}

      {/* Polls List */}
      {polls.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
          <Vote className="mx-auto h-10 w-10 text-stone-300" />
          <p className="mt-3 font-medium text-stone-500">No polls yet</p>
          <p className="mt-1 text-sm text-stone-400">
            {isAdmin ? "Create a poll to get started" : "Polls will appear here when created"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {polls.map((poll) => {
            const myVote = poll.votes?.find((v: any) => v.userId === user?.id);
            const totalVotes = poll.votes?.length || 0;
            return (
              <div key={poll.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-stone-900">{poll.question}</h3>
                    <p className="mt-0.5 text-xs text-stone-400">
                      {formatDate(poll.createdAt)} · {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium",
                        poll.status === "OPEN"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-stone-100 text-stone-600"
                      )}
                    >
                      {poll.status === "OPEN" ? "Open" : "Closed"}
                    </span>
                    {isAdmin && poll.status === "OPEN" && (
                      <button onClick={() => handleClose(poll.id)} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600 transition-colors" title="Close poll">
                        <Lock className="h-4 w-4" />
                      </button>
                    )}
                    {isAdmin && (
                      <button onClick={() => handleDelete(poll.id)} className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-500 transition-colors" title="Delete poll">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {poll.options.map((opt: any) => {
                    const votes = opt._count.votes;
                    const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                    const isMyVote = myVote?.optionId === opt.id;

                    return poll.status === "CLOSED" ? (
                      <div
                        key={opt.id}
                        className={cn(
                          "relative w-full rounded-xl border px-4 py-3 text-left overflow-hidden",
                          isMyVote ? "border-brand-300 bg-brand-50" : "border-stone-200"
                        )}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-brand-100/60 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-medium text-stone-800">
                            {isMyVote && <Check className="h-4 w-4 text-brand-600" />}
                            {opt.name}
                          </span>
                          <span className="text-xs font-semibold text-stone-500">
                            {votes} vote{votes !== 1 ? "s" : ""} ({Math.round(pct)}%)
                          </span>
                        </div>
                      </div>
                    ) : (
                      <button
                        key={opt.id}
                        onClick={() => handleVote(poll.id, opt.id)}
                        className={cn(
                          "relative w-full rounded-xl border px-4 py-3 text-left transition-all overflow-hidden",
                          isMyVote
                            ? "border-brand-300 bg-brand-50"
                            : "border-stone-200 hover:border-brand-200 hover:bg-brand-50/50"
                        )}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-brand-100/60 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-medium text-stone-800">
                            {isMyVote && <Check className="h-4 w-4 text-brand-600" />}
                            {opt.name}
                          </span>
                          <span className="text-xs font-semibold text-stone-500">
                            {votes} vote{votes !== 1 ? "s" : ""} ({Math.round(pct)}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
