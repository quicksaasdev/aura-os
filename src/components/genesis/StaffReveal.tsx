"use client";

import { motion } from "framer-motion";
import { BrainCircuit, Coins, Sparkles, Eye, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StaffRevealProps {
    onLaunch: () => void;
    intent: string;
    blueprint?: any;
}

export function StaffReveal({ onLaunch, intent, blueprint }: StaffRevealProps) {
    // Dynamic Blueprint Logic (Derived from Sourcing Agent if available)
    const category = blueprint?.productName || intent.split(" ").slice(-2).join(" ") || "Product Line";
    const budget = blueprint?.initialBudget ? blueprint.initialBudget.toLocaleString() : "Pending Audit";
    const recoupDays = blueprint?.recoupDays || "TBD";
    const isMigration = blueprint?.isMigration;

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.8 // Slow, dramatic reveal
            }
        }
    };

    const item = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0, transition: { duration: 0.8 } }
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-6 relative z-10">
            <motion.div
                variants={container}
                initial="hidden"
                animate="show"
                className="space-y-12"
            >
                {/* Header */}
                <motion.div variants={item} className="text-center mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-cyan-900/10 border border-cyan-500/20 mb-6 backdrop-blur-md">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span className="text-xs uppercase tracking-[0.2em] text-cyan-200">{isMigration ? "Vessel Imported" : "Blueprint Generated"}</span>
                    </div>
                    <h2 className="text-3xl md:text-5xl font-light text-white mb-4">The Swarm is Active.</h2>
                    <p className="text-white/40 max-w-2xl mx-auto">
                        Your staff has {isMigration ? "audited the existing vessel" : "analyzed \"" + intent + "\""} and prepared the blueprint. Review below.
                    </p>
                </motion.div>

                {/* The Grid of Agents */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

                    {/* Sourcing */}
                    <motion.div variants={item} className="group relative p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500/0 via-blue-500/50 to-blue-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-12 h-12 mb-6 rounded-lg bg-blue-900/10 flex items-center justify-center border border-blue-500/20">
                            <BrainCircuit className="w-6 h-6 text-blue-400" />
                        </div>
                        <h3 className="text-xl font-light text-white mb-2">The Oracle</h3>
                        <p className="text-xs font-mono text-blue-400/60 uppercase tracking-widest mb-4">Sourcing Agent</p>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">
                            {isMigration
                                ? <>"Analysis complete. I have mapped your components for <span className="text-blue-200">{category}</span>. I can replace your current supplier with a sovereign node to improve margins."</>
                                : <>"Synthesis complete. I have scouted 3 Grade-A suppliers for your <span className="text-blue-200">{category}</span> line in the void. Ignoring supplier claims and calibrating to real-world delivery history."</>
                            }
                        </p>
                        <div className="flex items-center gap-2 text-xs text-white/30 border-t border-white/5 pt-4">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>{isMigration ? "Supply Chain Audited" : "Supply Chain Calibrated"}</span>
                        </div>
                    </motion.div>

                    {/* Logistics (The Inspector) */}
                    <motion.div variants={item} className="group relative p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500/0 via-amber-500/50 to-amber-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-12 h-12 mb-6 rounded-lg bg-amber-900/10 flex items-center justify-center border border-amber-500/20">
                            <Eye className="w-6 h-6 text-amber-400" />
                        </div>
                        <h3 className="text-xl font-light text-white mb-2">The Inspector</h3>
                        <p className="text-xs font-mono text-amber-400/60 uppercase tracking-widest mb-4">Logistics Agent</p>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">
                            "Global fulfillment matrix mapped. I am standing by to perform a <span className="text-amber-200">Phone-to-Box vision audit</span> on your first arrival. Discrepancies will trigger auto-disputes."
                        </p>
                        <div className="flex items-center gap-2 text-xs text-white/30 border-t border-white/5 pt-4">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Vision Audit Ready</span>
                        </div>
                    </motion.div>

                    {/* Finance */}
                    <motion.div variants={item} className="group relative p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500/0 via-emerald-500/50 to-emerald-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-12 h-12 mb-6 rounded-lg bg-emerald-900/10 flex items-center justify-center border border-emerald-500/20">
                            <Coins className="w-6 h-6 text-emerald-400" />
                        </div>
                        <h3 className="text-xl font-light text-white mb-2">The Treasurer</h3>
                        <p className="text-xs font-mono text-emerald-400/60 uppercase tracking-widest mb-4">Finance Agent</p>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">
                            {isMigration
                                ? <>"Optimization Audit: Current unit cost structure is inefficient. I can reduce verified COGS by <span className="text-emerald-200">{blueprint?.optimizationPotential || 12}%</span> via autonomous negotiation."</>
                                : <>"Safe-to-Spend audit cleared. Market entry requires <span className="text-emerald-200">{budget}</span>. Projected capital recoup: <span className="text-emerald-200">{recoupDays} days</span> based on current burn rate."</>
                            }
                        </p>
                        <div className="flex items-center gap-2 text-xs text-white/30 border-t border-white/5 pt-4">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>{isMigration ? "Optimization Active" : "Fiscal Firewall Active"}</span>
                        </div>
                    </motion.div>

                    {/* Creative */}
                    <motion.div variants={item} className="group relative p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500/0 via-purple-500/50 to-purple-500/0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="w-12 h-12 mb-6 rounded-lg bg-purple-900/10 flex items-center justify-center border border-purple-500/20">
                            <Sparkles className="w-6 h-6 text-purple-400" />
                        </div>
                        <h3 className="text-xl font-light text-white mb-2">The Architect</h3>
                        <p className="text-xs font-mono text-purple-400/60 uppercase tracking-widest mb-4">Creative Agent</p>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">
                            "Visual Chapter 'Eternal Minimalism' is now staged for arrival. 'Coming Soon' campaign assets are generated and ready for your approval."
                        </p>
                        <div className="flex items-center gap-2 text-xs text-white/30 border-t border-white/5 pt-4">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Campaign Staged</span>
                        </div>
                    </motion.div>

                </div>

                {/* Action Threshold */}
                <motion.div
                    variants={item}
                    className="flex justify-center pt-12"
                >
                    <Button
                        onClick={onLaunch}
                        size="lg"
                        className="group relative overflow-hidden bg-white text-black hover:bg-white/90 px-12 py-8 text-lg font-light tracking-[0.2em] rounded-none border border-white/20 transition-all hover:scale-105"
                    >
                        <span className="relative z-10 flex items-center gap-4">
                            Appoint Crew & Launch
                            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </span>
                        {/* Button Glow Effect */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                    </Button>
                </motion.div>

                <motion.p variants={item} className="text-center text-xs text-white/20 font-mono mt-4">
                    By launching, you authorize the staff to generate revenue. Aura remains your partner with a 2% success fee on all AI-driven growth.
                </motion.p>
            </motion.div>
        </div>
    );
}
