"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus, Trash2, Clock, CalendarDays, Link as LinkIcon, Copy, Check } from "lucide-react";
import clsx from "clsx";
import { format, addDays, startOfToday } from "date-fns";

export default function AvailabilityPage() {
  const [slots, setSlots] = useState([
    { id: 1, startTime: new Date(new Date().setHours(10, 0, 0, 0)), endTime: new Date(new Date().setHours(11, 0, 0, 0)), isBooked: false },
    { id: 2, startTime: new Date(new Date().setHours(14, 0, 0, 0)), endTime: new Date(new Date().setHours(15, 0, 0, 0)), isBooked: true },
    { id: 3, startTime: addDays(new Date(new Date().setHours(13, 0, 0, 0)), 1), endTime: addDays(new Date(new Date().setHours(14, 0, 0, 0)), 1), isBooked: false },
  ]);
  
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    navigator.clipboard.writeText("https://ims.ai/book/sarah-hr");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const today = startOfToday();
  const upcomingDays = Array.from({ length: 5 }).map((_, i) => addDays(today, i));

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3 mb-2">
            <Calendar className="w-8 h-8 text-[var(--color-primary)]" />
            My Availability
          </h1>
          <p className="text-[var(--color-text-muted)]">
            Manage your interview slots. Candidates can book time with you automatically.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={handleCopyLink}
            className="px-4 py-2 bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-border)] text-white font-medium rounded-xl transition-all flex items-center gap-2"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <LinkIcon className="w-4 h-4 text-[var(--color-text-muted)]" />}
            {copied ? "Copied!" : "Copy Booking Link"}
          </button>
          <button className="px-5 py-2.5 bg-gradient-primary hover:opacity-90 text-white rounded-xl font-medium transition-all shadow-lg shadow-primary/20 flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Slots
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-1 glass-panel p-6 rounded-3xl h-fit"
        >
          <h3 className="text-lg font-bold text-white mb-4">Quick Add</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--color-text-muted)] mb-2">Date</label>
              <div className="relative">
                <input 
                  type="date" 
                  className="w-full bg-[var(--color-background)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl px-4 py-3 text-white text-sm outline-none transition-all"
                  defaultValue={format(today, "yyyy-MM-dd")}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-[var(--color-text-muted)] mb-2">Start Time</label>
                <input 
                  type="time" 
                  className="w-full bg-[var(--color-background)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl px-4 py-3 text-white text-sm outline-none transition-all"
                  defaultValue="09:00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--color-text-muted)] mb-2">End Time</label>
                <input 
                  type="time" 
                  className="w-full bg-[var(--color-background)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl px-4 py-3 text-white text-sm outline-none transition-all"
                  defaultValue="10:00"
                />
              </div>
            </div>

            <button className="w-full py-3 mt-4 bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-primary)] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2">
              <Plus className="w-4 h-4 text-[var(--color-primary)]" />
              Add to Schedule
            </button>
            
            <div className="pt-6 mt-6 border-t border-[var(--color-border)]">
              <button className="w-full py-3 bg-[var(--color-background)] border border-[var(--color-border)] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 hover:bg-[var(--color-surface-hover)] text-sm">
                <CalendarDays className="w-4 h-4 text-[#4285F4]" />
                Sync with Google Calendar
              </button>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-2 space-y-6"
        >
          {upcomingDays.map((day, idx) => {
            const daySlots = slots.filter(s => format(s.startTime, "yyyy-MM-dd") === format(day, "yyyy-MM-dd"));
            
            return (
              <div key={idx} className="glass-panel p-6 rounded-3xl">
                <div className="flex items-center justify-between mb-4 border-b border-[var(--color-border)] pb-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {format(day, "EEEE, MMMM d")}
                    {format(day, "yyyy-MM-dd") === format(today, "yyyy-MM-dd") && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gradient-primary text-white uppercase tracking-wider ml-2">Today</span>
                    )}
                  </h3>
                </div>
                
                {daySlots.length > 0 ? (
                  <div className="space-y-3">
                    {daySlots.map(slot => (
                      <div 
                        key={slot.id} 
                        className={clsx(
                          "flex items-center justify-between p-4 rounded-xl border transition-all",
                          slot.isBooked 
                            ? "bg-purple-500/10 border-purple-500/30" 
                            : "bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-primary)]/50"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <div className={clsx(
                            "w-10 h-10 rounded-full flex items-center justify-center",
                            slot.isBooked ? "bg-purple-500/20 text-purple-400" : "bg-[var(--color-background)] text-[var(--color-text-muted)]"
                          )}>
                            <Clock className="w-5 h-5" />
                          </div>
                          <div>
                            <p className={clsx("font-semibold", slot.isBooked ? "text-purple-100" : "text-white")}>
                              {format(slot.startTime, "h:mm a")} - {format(slot.endTime, "h:mm a")}
                            </p>
                            <p className="text-xs mt-1 text-[var(--color-text-muted)]">
                              {slot.isBooked ? "Booked by candidate" : "Available to book"}
                            </p>
                          </div>
                        </div>
                        
                        {!slot.isBooked && (
                          <button 
                            className="p-2 text-[var(--color-text-muted)] hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                            title="Remove slot"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center border-2 border-dashed border-[var(--color-border)] rounded-xl bg-[var(--color-background)]/50">
                    <p className="text-[var(--color-text-muted)] text-sm">No slots added for this day.</p>
                  </div>
                )}
              </div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
