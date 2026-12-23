// src/components/onboarding/OnboardingModal.tsx — First-Time User Onboarding Modal & Workspace Seeder

import { useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Layers,
  FilePlus2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react'
import { addSampleTasks } from '@/db/seed'
import { cn } from '@/lib/utils'

export const ONBOARDING_STORAGE_KEY = 'kanso_onboarding_completed'

export function isOnboardingCompleted(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true'
    }
  } catch {
    // Ignore storage restrictions
  }
  return false
}

export function markOnboardingCompleted(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true')
    }
  } catch {
    // Ignore storage restrictions
  }
}

export interface OnboardingModalProps {
  isOpen: boolean
  onComplete: () => void
  profileId: string
}

export function OnboardingModal({
  isOpen,
  onComplete,
  profileId,
}: OnboardingModalProps) {
  const [isInitializing, setIsInitializing] = useState<'demo' | 'clean' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSelectOption = useCallback(
    async (mode: 'demo' | 'clean') => {
      setIsInitializing(mode)
      try {
        // An empty start needs nothing: the workspaces exist since the database was created.
        if (mode === 'demo') await addSampleTasks(profileId)
        markOnboardingCompleted()
        onComplete()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Your browser refused to store the sample tasks.')
      } finally {
        setIsInitializing(null)
      }
    },
    [profileId, onComplete]
  )

  if (typeof document === 'undefined' || !isOpen) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-modal-title"
          aria-describedby="onboarding-modal-description"
        >
          {/* Calm Backdrop */}
          <motion.div
            key="onboarding-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Centered Modal Card */}
          <motion.div
            key="onboarding-panel"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 w-full max-w-lg',
              'bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl',
              'p-6 sm:p-8 flex flex-col text-zinc-100 overflow-hidden'
            )}
          >
            {/* Top Branding Accent */}
            <div className="flex flex-col items-center text-center space-y-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center shadow-inner">
                <img
                  src="/kanso-logo.svg"
                  alt="Kanso Logo"
                  className="w-7 h-7 object-contain"
                />
              </div>

              <div>
                <h1
                  id="onboarding-modal-title"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-white"
                >
                  Welcome to Kanso <span className="text-zinc-500 font-normal text-lg">(簡素)</span>
                </h1>
                <p
                  id="onboarding-modal-description"
                  className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-md mx-auto leading-relaxed"
                >
                  A local-first, distraction-free priority workspace built on the Eisenhower Matrix. 100% offline, stored locally in your browser.
                </p>
              </div>
            </div>

            {/* 3 Compact Concept Primers */}
            <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4 space-y-3 mb-6 text-left">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0 mt-0.5">
                  <Sparkles size={14} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-zinc-200">
                    Prioritize ruthlessly
                  </h4>
                  <p className="text-[11px] text-zinc-400 leading-normal mt-0.5">
                    Organize work across 4 distinct focus quadrants (Do First, Schedule, Delegate, Backlog).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 shrink-0 mt-0.5">
                  <ShieldCheck size={14} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-zinc-200">
                    True local privacy
                  </h4>
                  <p className="text-[11px] text-zinc-400 leading-normal mt-0.5">
                    No accounts, zero trackers. Your data lives in IndexedDB on this device.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0 mt-0.5">
                  <Zap size={14} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-zinc-200">
                    Keyboard speed
                  </h4>
                  <p className="text-[11px] text-zinc-400 leading-normal mt-0.5">
                    Press <kbd className="font-mono bg-zinc-800 px-1 py-0.5 rounded text-[10px] text-zinc-300">C</kbd> to create, <kbd className="font-mono bg-zinc-800 px-1 py-0.5 rounded text-[10px] text-zinc-300">⌘K</kbd> / <kbd className="font-mono bg-zinc-800 px-1 py-0.5 rounded text-[10px] text-zinc-300">Ctrl+K</kbd> for spotlight, and drag to reorganize.
                  </p>
                </div>
              </div>
            </div>

            {/* 2 Workspace Initialization Action Cards */}
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 text-left px-1">
                Choose your starting setup
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option 1: Demo Data */}
                <button
                  type="button"
                  disabled={isInitializing !== null}
                  onClick={() => void handleSelectOption('demo')}
                  className={cn(
                    'group relative text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3',
                    'bg-zinc-950/40 hover:bg-zinc-800/50 border-sky-500/40 hover:border-sky-400/80',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400',
                    isInitializing === 'demo' && 'opacity-60 pointer-events-none'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <Layers size={15} className="text-sky-400" />
                        <span className="text-xs font-bold text-white">
                          Load Demo Data
                        </span>
                      </div>
                      <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 shrink-0">
                        Recommended
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-normal">
                      Seeds realistic tasks across all 4 quadrants and sample collections for exploration.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400 group-hover:text-sky-300 pt-1">
                    <span>
                      {isInitializing === 'demo' ? 'Loading…' : 'Load Demo Workspace'}
                    </span>
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* Option 2: Clean Slate */}
                <button
                  type="button"
                  disabled={isInitializing !== null}
                  onClick={() => void handleSelectOption('clean')}
                  className={cn(
                    'group relative text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3',
                    'bg-zinc-950/40 hover:bg-zinc-800/50 border-zinc-800 hover:border-zinc-600',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400',
                    isInitializing === 'clean' && 'opacity-60 pointer-events-none'
                  )}
                >
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <FilePlus2 size={15} className="text-zinc-400" />
                      <span className="text-xs font-bold text-white">
                        Start Clean Slate
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-normal">
                      Opens an empty, distraction-free matrix with no sample tasks or collections.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 group-hover:text-zinc-200 pt-1">
                    <span>
                      {isInitializing === 'clean' ? 'Preparing…' : 'Start Empty Matrix'}
                    </span>
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 text-xs text-rose-300 text-center">
                Could not set up your workspace: {error}
              </p>
            )}

            {/* Footer Assurance */}
            <div className="mt-5 pt-3 border-t border-zinc-800/60 text-center text-[10px] text-zinc-500 flex items-center justify-center gap-1">
              <CheckCircle2 size={11} className="text-emerald-500" />
              <span>You can reset, export, or import data anytime from Settings.</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
