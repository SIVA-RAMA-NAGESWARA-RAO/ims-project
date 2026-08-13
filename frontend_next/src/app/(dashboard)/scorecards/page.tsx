"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Star, CheckCircle2, ChevronRight, FileText, Send, User } from "lucide-react";
import clsx from "clsx";

const competencies = [
  { id: "tech", name: "Technical Proficiency", description: "Knowledge of required programming languages and frameworks." },
  { id: "prob", name: "Problem Solving", description: "Ability to break down complex problems and design elegant solutions." },
  { id: "comms", name: "Communication", description: "Clarity in explaining technical concepts to non-technical stakeholders." },
  { id: "cult", name: "Culture Add", description: "Alignment with core values and team dynamics." },
];

export default function ScorecardsPage() {
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [overallRecommendation, setOverallRecommendation] = useState<string>("definitely_hire");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Mock API delay
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
    }, 1500);
  };

  if (isSuccess) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full max-w-2xl mx-auto">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-panel p-10 rounded-3xl flex flex-col items-center text-center border-emerald-500/30"
        >
          <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="w-10 h-10 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Scorecard Submitted!</h2>
          <p className="text-[var(--color-text-muted)] mb-8">
            Your evaluation has been recorded blindly. You'll be able to see other interviewers' feedback once everyone has submitted.
          </p>
          <button 
            onClick={() => setIsSuccess(false)}
            className="px-6 py-3 bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-border)] text-white font-medium rounded-xl transition-colors"
          >
            Evaluate Another Candidate
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-12">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-muted)] mb-2">
            <span className="hover:text-white cursor-pointer transition-colors">Interviews</span>
            <ChevronRight className="w-4 h-4" />
            <span className="text-[var(--color-primary)] font-medium">Evaluate Candidate</span>
          </div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <FileText className="w-8 h-8 text-[var(--color-primary)]" />
            Interview Scorecard
          </h1>
        </div>
        <div className="flex items-center gap-4 px-5 py-3 rounded-2xl glass-panel">
          <div className="w-10 h-10 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-center">
            <User className="w-5 h-5 text-[var(--color-text-muted)]" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Alex Johnson</p>
            <p className="text-xs text-[var(--color-primary)]">Senior Frontend Engineer</p>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-8 rounded-3xl"
        >
          <h2 className="text-xl font-bold text-white mb-6 border-b border-[var(--color-border)] pb-4">
            Competency Ratings
          </h2>
          
          <div className="space-y-10">
            {competencies.map((comp) => (
              <div key={comp.id} className="flex flex-col md:flex-row gap-6">
                <div className="md:w-1/3">
                  <h3 className="font-semibold text-white text-lg">{comp.name}</h3>
                  <p className="text-sm text-[var(--color-text-muted)] mt-1 leading-relaxed">
                    {comp.description}
                  </p>
                </div>
                
                <div className="md:w-2/3 space-y-4">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatings({ ...ratings, [comp.id]: star })}
                        className={clsx(
                          "w-12 h-12 rounded-xl flex items-center justify-center transition-all",
                          ratings[comp.id] >= star 
                            ? "bg-gradient-primary text-white shadow-lg shadow-primary/20 scale-105" 
                            : "bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-primary)]/50"
                        )}
                      >
                        <Star className={clsx("w-6 h-6", ratings[comp.id] >= star ? "fill-white" : "")} />
                      </button>
                    ))}
                    <span className="ml-4 text-sm font-medium text-[var(--color-text-muted)]">
                      {ratings[comp.id] === 1 ? "Poor" :
                       ratings[comp.id] === 2 ? "Fair" :
                       ratings[comp.id] === 3 ? "Good" :
                       ratings[comp.id] === 4 ? "Very Good" :
                       ratings[comp.id] === 5 ? "Excellent" : "Unrated"}
                    </span>
                  </div>
                  
                  <textarea
                    placeholder="Provide specific examples and observations..."
                    value={notes[comp.id] || ""}
                    onChange={(e) => setNotes({ ...notes, [comp.id]: e.target.value })}
                    className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl p-4 text-white text-sm outline-none transition-all shadow-inner placeholder-[var(--color-text-muted)] min-h-[100px] resize-y"
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-panel p-8 rounded-3xl"
        >
          <h2 className="text-xl font-bold text-white mb-6 border-b border-[var(--color-border)] pb-4">
            Overall Recommendation
          </h2>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { id: "definitely_not", label: "Strong No", color: "hover:border-red-500 hover:bg-red-500/10", active: "border-red-500 bg-red-500/20 text-red-200" },
              { id: "no", label: "No", color: "hover:border-orange-500 hover:bg-orange-500/10", active: "border-orange-500 bg-orange-500/20 text-orange-200" },
              { id: "yes", label: "Yes", color: "hover:border-emerald-500 hover:bg-emerald-500/10", active: "border-emerald-500 bg-emerald-500/20 text-emerald-200" },
              { id: "definitely_hire", label: "Strong Yes", color: "hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)]/10", active: "border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-white shadow-[0_0_15px_rgba(94,106,210,0.3)]" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setOverallRecommendation(option.id)}
                className={clsx(
                  "p-4 rounded-xl border font-bold text-sm transition-all",
                  overallRecommendation === option.id 
                    ? option.active 
                    : `border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] ${option.color}`
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          
          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={isSubmitting || Object.keys(ratings).length < competencies.length}
              className="px-8 py-4 bg-gradient-primary hover:opacity-90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/30 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
            >
              {isSubmitting ? (
                <>Processing...</>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Submit Blind Scorecard
                </>
              )}
            </button>
          </div>
        </motion.div>
      </form>
    </div>
  );
}
