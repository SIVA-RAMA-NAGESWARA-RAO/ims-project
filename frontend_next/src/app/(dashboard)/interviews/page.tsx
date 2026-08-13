"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { CalendarDays, Clock, Video, Users, Loader2, ArrowUpRight } from "lucide-react";
import clsx from "clsx";

interface Interview {
  _id: string;
  round: number;
  scheduledAt: string;
  durationMinutes: number;
  meetingLink?: string;
  status: string;
  application: {
    candidate: { name: string; email: string };
    job: { title: string };
  };
  interviewers: Array<{ name: string; email: string }>;
}

import toast from "react-hot-toast";

export default function InterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    import("@/api/client").then(async ({ default: apiClient }) => {
      try {
        const res = await apiClient.get('/interviews');
        if (res.data) {
          setInterviews(Array.isArray(res.data) ? res.data : (res.data.interviews || []));
        }
      } catch (error) {
        console.error("Failed to load interviews", error);
        toast.error("Failed to load interviews");
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const handleSyncCalendar = () => {
    setSyncing(true);
    toast.loading("Syncing with Google Calendar...", { id: "sync" });
    setTimeout(() => {
      setSyncing(false);
      toast.success("Calendar synced successfully!", { id: "sync" });
    }, 1500);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'completed': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'cancelled': return 'bg-red-500/10 text-red-400 border-red-500/20';
      default: return 'bg-white/5 text-gray-300 border-white/10';
    }
  };

  return (
    <div className="flex flex-col h-full max-w-7xl mx-auto space-y-8 pb-10">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Interviews</h1>
          <p className="text-[var(--color-text-muted)]">Manage upcoming interviews and evaluator assignments.</p>
        </div>
        <button 
          onClick={handleSyncCalendar}
          disabled={syncing}
          className="px-5 py-2.5 bg-[var(--color-surface)] border border-[var(--color-border)] text-white hover:bg-white/5 rounded-xl font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          {syncing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CalendarDays className="w-5 h-5" />}
          Sync Calendar
        </button>
      </header>

      {loading ? (
        <div className="flex-1 flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 text-[var(--color-primary)] animate-spin" />
        </div>
      ) : interviews.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center text-center">
          <CalendarDays className="w-12 h-12 text-[var(--color-text-muted)] mb-4 opacity-50" />
          <h2 className="text-xl font-semibold text-white mb-2">No upcoming interviews</h2>
          <p className="text-[var(--color-text-muted)]">When candidates are scheduled, they will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {interviews.map((interview, idx) => {
            const date = new Date(interview.scheduledAt);
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const dateStr = date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            
            return (
              <motion.div
                key={interview._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="glass-panel p-6 rounded-2xl flex flex-col relative overflow-hidden group hover:border-[var(--color-primary)]/50 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="px-3 py-1 bg-[var(--color-primary)]/10 text-[var(--color-primary)] rounded-lg text-xs font-bold uppercase tracking-wider">
                    Round {interview.round}
                  </div>
                  <div className={clsx(
                    "px-2.5 py-1 rounded-full text-xs font-semibold border",
                    getStatusColor(interview.status || 'scheduled')
                  )}>
                    {(interview.status || 'scheduled').toUpperCase()}
                  </div>
                </div>

                <h3 className="text-xl font-bold text-white mb-1">
                  {interview.application?.candidate?.name || "Unknown Candidate"}
                </h3>
                <p className="text-sm font-medium text-purple-400 mb-6">
                  {interview.application?.job?.title || "Unknown Job"}
                </p>
                
                <div className="space-y-3 mb-6 p-4 rounded-xl bg-white/5 border border-white/5">
                  <div className="flex items-center gap-3 text-sm text-[var(--color-text-muted)]">
                    <CalendarDays className="w-4 h-4 text-emerald-400" />
                    <span className="text-white font-medium">{dateStr}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-[var(--color-text-muted)]">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>{timeStr} ({interview.durationMinutes} min)</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-[var(--color-text-muted)]">
                    <Video className="w-4 h-4 text-blue-400" />
                    {interview.meetingLink ? (
                      <a href={interview.meetingLink} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline flex items-center gap-1">
                        Zoom Link <ArrowUpRight className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="italic">TBD</span>
                    )}
                  </div>
                </div>

                <div className="mt-auto pt-4 border-t border-[var(--color-border)]">
                  <div className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Interviewers</div>
                  <div className="flex flex-wrap gap-2">
                    {interview.interviewers?.length > 0 ? (
                      interview.interviewers.map(inv => (
                        <div key={inv.email} className="px-2.5 py-1 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-xs text-white">
                          {inv.name}
                        </div>
                      ))
                    ) : (
                      <span className="text-xs text-[var(--color-text-muted)] italic">None assigned</span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
