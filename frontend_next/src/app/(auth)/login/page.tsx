"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { User, Lock, Mail, ChevronRight, Loader2, Sparkles, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import clsx from "clsx";

export default function LoginPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"internal" | "candidate">("internal");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Internal Staff State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  // Candidate State
  const [candidateEmail, setCandidateEmail] = useState("");

  // MFA State
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");

  const handleInternalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please fill in all fields");
      return;
    }
    setLoading(true);
    try {
      const { default: apiClient } = await import("@/api/client");
      const res = await apiClient.post('/auth/login', { email, password });
      
      if (res.data.requiresOtp) {
        setTempToken(res.data.tempToken);
        setOtpEmail(email);
        setShowOtpInput(true);
        toast.success("Password correct. Please check your email for the OTP.");
      } else {
        toast.success("Welcome back!");
        router.push("/");
      }
    } catch (error: any) {
      const msg = error.response?.data?.message || "Invalid credentials";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.length !== 6) {
      toast.error("Please enter a valid 6-digit code");
      return;
    }
    setLoading(true);
    try {
      const { default: apiClient } = await import("@/api/client");
      await apiClient.post('/auth/verify-login-otp', { tempToken, code: otpCode });
      toast.success("Authentication successful!");
      router.push("/");
    } catch (error: any) {
      const msg = error.response?.data?.message || "Invalid or expired OTP";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCandidateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateEmail) {
      toast.error("Please enter your email");
      return;
    }
    setLoading(true);
    try {
      const { default: apiClient } = await import("@/api/client");
      const res = await apiClient.post('/auth/login', { email: candidateEmail });
      if (res.data.requiresOtp) {
        setTempToken(res.data.tempToken);
        setOtpEmail(candidateEmail);
        setShowOtpInput(true);
        toast.success("Verification code sent to your email.");
      } else {
        toast.success("Welcome back!");
        router.push("/");
      }
    } catch (error: any) {
      const msg = error.response?.data?.message || "Failed to send a login code";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated Background Elements */}
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ duration: 150, repeat: Infinity, ease: "linear" }}
        className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] rounded-full bg-gradient-to-br from-[var(--color-primary)]/20 to-transparent blur-[100px] -z-10 pointer-events-none"
      />
      <motion.div 
        animate={{ rotate: -360 }}
        transition={{ duration: 180, repeat: Infinity, ease: "linear" }}
        className="absolute bottom-[-20%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-gradient-to-tl from-[var(--color-secondary)]/20 to-transparent blur-[100px] -z-10 pointer-events-none"
      />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        <div className="glass-panel p-8 rounded-3xl shadow-2xl shadow-black/50 border border-white/10 relative overflow-hidden backdrop-blur-xl bg-black/40">
          
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-primary shadow-lg shadow-primary/30 mb-4">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">IMS Enterprise</h1>
            <p className="text-sm text-[var(--color-text-muted)]">Sign in to your account</p>
          </div>

          {/* Toggle Switch */}
          <div className="flex p-1 mb-8 bg-white/5 rounded-xl border border-white/10 relative">
            <motion.div 
              className="absolute top-1 bottom-1 w-[calc(50%-4px)] bg-gradient-primary rounded-lg z-0"
              initial={false}
              animate={{ x: activeTab === "internal" ? 0 : "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            />
            <button 
              type="button"
              onClick={() => {
                setActiveTab("internal");
                setShowOtpInput(false);
                setOtpCode("");
                setTempToken("");
                setOtpEmail("");
                setCandidateEmail("");
              }}
              className={clsx("flex-1 py-2 text-sm font-medium relative z-10 transition-colors", activeTab === "internal" ? "text-white" : "text-[var(--color-text-muted)] hover:text-white")}
            >
              Internal Staff
            </button>
            <button 
              type="button"
              onClick={() => {
                setActiveTab("candidate");
                setShowOtpInput(false);
                setOtpCode("");
                setTempToken("");
                setOtpEmail("");
                setEmail("");
                setPassword("");
              }}
              className={clsx("flex-1 py-2 text-sm font-medium relative z-10 transition-colors", activeTab === "candidate" ? "text-white" : "text-[var(--color-text-muted)] hover:text-white")}
            >
              Candidate
            </button>
          </div>

          <AnimatePresence mode="wait">
            {showOtpInput ? (
              <motion.form 
                key="otp-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleVerifyOtp}
                className="space-y-4"
              >
                <div className="text-center mb-6">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-4 text-emerald-400">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2">2-Step Verification</h3>
                  <p className="text-sm text-[var(--color-text-muted)]">
                    We sent a 6-digit verification code to <strong>{otpEmail}</strong>.
                  </p>
                </div>

                <div>
                  <input 
                    type="text" 
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                    className="block w-full text-center tracking-[1em] text-2xl py-4 border border-white/10 rounded-xl leading-5 bg-white/5 text-white placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] transition-all"
                    placeholder="------"
                  />
                </div>

                <button 
                  type="submit" 
                  disabled={loading || otpCode.length !== 6}
                  className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-gradient-primary hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--color-primary)] transition-all disabled:opacity-50 mt-6"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                    <>
                      Verify & Login
                      <ChevronRight className="ml-2 w-4 h-4" />
                    </>
                  )}
                </button>
                <button 
                  type="button"
                  onClick={() => { setShowOtpInput(false); setOtpCode(""); setTempToken(""); setOtpEmail(""); }}
                  className="w-full text-center text-xs text-[var(--color-text-muted)] hover:text-white mt-4"
                >
                  Cancel and return to login
                </button>
              </motion.form>
            ) : activeTab === "internal" ? (
              <motion.form 
                key="internal-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleInternalLogin}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-2 ml-1">Work Email</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-[var(--color-text-muted)]" />
                    </div>
                    <input 
                      type="email" 
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full pl-10 pr-3 py-3 border border-white/10 rounded-xl leading-5 bg-white/5 text-white placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] transition-all sm:text-sm"
                      placeholder="admin@ims.example.com"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2 ml-1 mr-1">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Password</label>
                    <button type="button" className="text-xs text-[var(--color-primary)] hover:text-[var(--color-primary-light)] font-medium">Forgot password?</button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-[var(--color-text-muted)]" />
                    </div>
                    <input 
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full pl-10 pr-10 py-3 border border-white/10 rounded-xl leading-5 bg-white/5 text-white placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] transition-all sm:text-sm"
                      placeholder="••••••••"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--color-text-muted)] hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-gradient-primary hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--color-primary)] transition-all disabled:opacity-50 mt-6"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                    <>
                      Sign in secure
                      <ChevronRight className="ml-2 w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.form>
            ) : (
              <motion.form 
                key="candidate-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleCandidateLogin}
                className="space-y-4"
              >
                <div className="text-center mb-6">
                  <p className="text-sm text-[var(--color-text-muted)] px-4">
                    Enter the email you registered with and we'll send you a secure 6-digit sign-in code.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] mb-2 ml-1">Candidate Email</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-[var(--color-text-muted)]" />
                    </div>
                    <input 
                      type="email" 
                      required
                      value={candidateEmail}
                      onChange={(e) => setCandidateEmail(e.target.value)}
                      className="block w-full pl-10 pr-3 py-3 border border-white/10 rounded-xl leading-5 bg-white/5 text-white placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] transition-all sm:text-sm"
                      placeholder="candidate@example.com"
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:opacity-90 focus:outline-none transition-all disabled:opacity-50 mt-6"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                    <>
                      Send sign-in code
                      <ChevronRight className="ml-2 w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

        </div>
      </motion.div>
    </div>
  );
}
