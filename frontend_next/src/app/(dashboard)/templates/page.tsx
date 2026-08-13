"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { LayoutTemplate, Plus, Search, MoreVertical, FileText, CheckCircle2 } from "lucide-react";
import clsx from "clsx";

const mockTemplates = [
  { id: 1, name: "Senior Engineering Technical Screen", jobFamily: "Engineering", round: 1, competencies: 4, questions: 8, updatedAt: "2 days ago" },
  { id: 2, name: "Product Manager System Design", jobFamily: "Product", round: 2, competencies: 5, questions: 6, updatedAt: "1 week ago" },
  { id: 3, name: "Executive Culture Fit", jobFamily: "Leadership", round: 3, competencies: 3, questions: 10, updatedAt: "3 weeks ago" },
];

export default function TemplatesPage() {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <div className="max-w-6xl mx-auto pb-12">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3 mb-2">
            <LayoutTemplate className="w-8 h-8 text-[var(--color-primary)]" />
            Interview Templates
          </h1>
          <p className="text-[var(--color-text-muted)]">
            Manage standardized evaluation kits (competencies & questions) across your organization.
          </p>
        </div>
        
        <button className="px-5 py-2.5 bg-gradient-primary hover:opacity-90 text-white rounded-xl font-medium transition-all shadow-lg shadow-primary/20 flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Create Template
        </button>
      </header>

      <div className="glass-panel p-6 rounded-3xl mb-8">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
            <input 
              type="text" 
              placeholder="Search templates by name or job family..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] focus:border-[var(--color-primary)] rounded-xl pl-12 pr-4 py-3 text-white text-sm outline-none transition-all"
            />
          </div>
          <div className="hidden md:flex items-center gap-2">
            <span className="text-sm text-[var(--color-text-muted)]">Filter by:</span>
            <select className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl px-4 py-3 text-white text-sm outline-none">
              <option>All Departments</option>
              <option>Engineering</option>
              <option>Product</option>
              <option>Leadership</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mockTemplates.map((template, idx) => (
          <motion.div
            key={template.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="glass-panel rounded-2xl overflow-hidden group hover:border-[var(--color-primary)]/50 transition-colors flex flex-col"
          >
            <div className="p-6 flex-1">
              <div className="flex justify-between items-start mb-4">
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-primary-light)] text-[var(--color-primary)] border border-[var(--color-primary)]/20">
                  {template.jobFamily}
                </span>
                <button className="text-[var(--color-text-muted)] hover:text-white transition-colors">
                  <MoreVertical className="w-5 h-5" />
                </button>
              </div>
              
              <h3 className="text-lg font-bold text-white mb-2 leading-tight group-hover:text-[var(--color-primary)] transition-colors">
                {template.name}
              </h3>
              
              <div className="flex items-center gap-4 mt-6">
                <div className="flex items-center gap-1.5 text-sm text-[var(--color-text-muted)]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {template.competencies} Comp.
                </div>
                <div className="flex items-center gap-1.5 text-sm text-[var(--color-text-muted)]">
                  <FileText className="w-4 h-4 text-blue-400" />
                  {template.questions} Q's
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs text-[var(--color-text-muted)]">Updated {template.updatedAt}</span>
              <button className="text-sm font-medium text-[var(--color-primary)] hover:underline">
                Edit Template
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
