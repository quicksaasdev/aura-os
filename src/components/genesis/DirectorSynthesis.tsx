"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Terminal, RefreshCw, Globe, Sparkles } from "lucide-react";

interface DirectorSynthesisProps {
    onComplete: (name: string, blueprint?: any, source?: string) => void;
}

type Step = "INTRO" | "NAME" | "PATH_CHOICE" | "ADOPT_PLATFORM" | "ADOPT_CREDENTIALS" | "COMMISSION_CHOICE" | "SYNCING" | "COMPLETED";

export function DirectorSynthesis({ onComplete }: DirectorSynthesisProps) {
    const [step, setStep] = useState<Step>("INTRO");
    const [displayedText, setDisplayedText] = useState("");
    const [lineIndex, setLineIndex] = useState(0);
    const [commanderName, setCommanderName] = useState("");

    // Adopt State
    const [platform, setPlatform] = useState<'SHOPIFY' | null>(null);
    const [apiUrl, setApiUrl] = useState("");
    const [apiKey, setApiKey] = useState("");
    const [syncError, setSyncError] = useState("");

    // Commission State
    const [commissionMethod, setCommissionMethod] = useState<'ORACLE' | null>(null);

    // Dialogue Scripts
    const scripts = {
        INTRO: [
            "Synthesis initiated. The Void awaits your command.",
            "I am the Director. My agents are standing by.",
            "Identify yourself, Commander."
        ],
        PATH_CHOICE: [
            `Welcome, Commander ${commanderName}.`,
            "Shall we separate a verified Vessel (Shopify) from the old world...",
            "...or commission a Sovereign Entity from the Void?"
        ],
        ADOPT_PLATFORM: [
            "Excellent. Accessing legacy trade routes.",
            "Which vessel architecture are we commandeering?"
        ],
        ADOPT_CREDENTIALS: [
            `Initiating handshake protocol for ${platform}...`,
            "Enter the API Gateway coordinates."
        ],
        COMMISSION_CHOICE: [
            "A pure commission. Bold.",
            "The Oracle shall scout the market for high-value opportunities."
        ],
        SYNCING: [
            "Establishing neural link with external vessel...",
            " extracting_inventory_matrix...",
            " optimizing_supply_chain..."
        ]
    };

    const currentLines = scripts[step as keyof typeof scripts] || [];

    // Typewriter Effect
    useEffect(() => {
        if (step === "NAME" || step === "COMPLETED") return;

        if (lineIndex >= currentLines.length) {
            return;
        }

        // Reset text only if starting a new line
        // But we need to handle the react strict mode double-invoke or re-renders safely
        // In this simple effect, safe to just set it.
        // setDisplayedText(""); 

        let charIndex = 0;
        const currentLine = currentLines[lineIndex] || "";

        const typingInterval = setInterval(() => {
            if (charIndex <= currentLine.length) {
                setDisplayedText(currentLine.slice(0, charIndex));
                charIndex++;
            } else {
                clearInterval(typingInterval);
                setTimeout(() => {
                    if (lineIndex < currentLines.length - 1) {
                        setLineIndex(prev => prev + 1);
                        setDisplayedText(""); // Clear for next line
                    }
                }, 1500);
            }
        }, 20);

        return () => clearInterval(typingInterval);
    }, [lineIndex, step]); // Removed currentLines from dependency to avoid loop if object ref changes

    // Step Transitions
    useEffect(() => {
        setLineIndex(0);
        setDisplayedText("");
    }, [step]);


    const handleNameSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (commanderName.trim()) {
            setStep("PATH_CHOICE");
        }
    };

    const handleSync = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log("Connect button clicked");

        // Cleanup domain input
        let targetShop = apiUrl.trim();

        // Remove protocol and trailing slashes if user pasted a full URL
        targetShop = targetShop.replace(/^https?:\/\//, "").replace(/\/$/, "");

        console.log(`Target Shop: ${targetShop}, Platform: ${platform}`);

        if (platform === "SHOPIFY") {
            if (targetShop) {
                setStep("SYNCING");
                // Explicitly construct URL
                const redirectUrl = `/api/shopify/auth?shop=${targetShop}&commander=${encodeURIComponent(commanderName)}`;
                console.log(`Redirecting to: ${redirectUrl}`);
                window.location.href = redirectUrl;
            } else {
                console.log("Error: No shop domain entered");
                setSyncError("⚠️ REQUIRED: Enter your myshopify.com domain above.");
            }
        }
    };

    const handleCommissionOracle = () => {
        setCommissionMethod("ORACLE");
        onComplete(commanderName, undefined, "SCRATCH");
    };



    // Robust Completion Check
    const currentLineText = currentLines[lineIndex] || "";
    const isDialogueComplete = lineIndex === currentLines.length - 1 && displayedText.length >= currentLineText.length;

    return (
        <div className="w-full max-w-2xl mx-auto text-center relative z-10 px-6 font-mono">
            {/* Dialogue Area */}
            <div className="min-h-[160px] flex flex-col items-center justify-center space-y-4 mb-12">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={step + lineIndex}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-xl md:text-2xl font-light text-cyan-50/90 leading-relaxed tracking-wide min-h-[3rem]"
                    >
                        {displayedText || (step === "SYNCING" ? "Processing..." : "")}
                        <span className="inline-block w-2 h-6 ml-1 bg-cyan-500/50 animate-pulse align-middle" />
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Interaction Area */}
            <div className="min-h-[200px]">
                {/* 1. Name Input */}
                {step === "INTRO" && isDialogueComplete && (
                    <motion.form
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        onSubmit={handleNameSubmit}
                        className="relative max-w-md mx-auto"
                    >
                        <div className="relative flex items-center border-b border-white/10 focus-within:border-cyan-500/50 bg-white/[0.02] px-4 py-4">
                            <Terminal className="w-5 h-5 text-cyan-500/50 mr-4" />
                            <input
                                autoFocus
                                type="text"
                                value={commanderName}
                                onChange={(e) => setCommanderName(e.target.value)}
                                placeholder="Enter Commander Name..."
                                className="w-full bg-transparent border-none outline-none text-white text-lg placeholder:text-white/20"
                            />
                            <button type="submit" disabled={!commanderName.trim()} className="text-cyan-400 hover:text-cyan-300">
                                <ArrowRight className="w-5 h-5" />
                            </button>
                        </div>
                    </motion.form>
                )}

                {/* 2. Path Choice */}
                {step === "PATH_CHOICE" && isDialogueComplete && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col md:flex-row gap-6 justify-center">
                        <button
                            onClick={() => setStep("ADOPT_PLATFORM")}
                            className="group p-6 border border-white/10 hover:border-cyan-500/50 bg-white/[0.02] hover:bg-cyan-900/10 transition-all w-full md:w-64 text-left"
                        >
                            <Globe className="w-8 h-8 text-cyan-400 mb-4" />
                            <h3 className="text-lg text-white mb-2">Adopt Vessel</h3>
                            <p className="text-xs text-white/40">Migrate from Shopify.</p>
                        </button>
                        <button
                            onClick={() => setStep("COMMISSION_CHOICE")}
                            className="group p-6 border border-white/10 hover:border-purple-500/50 bg-white/[0.02] hover:bg-purple-900/10 transition-all w-full md:w-64 text-left"
                        >
                            <Sparkles className="w-8 h-8 text-purple-400 mb-4" />
                            <h3 className="text-lg text-white mb-2">Commission New</h3>
                            <p className="text-xs text-white/40">Build from the Void.</p>
                        </button>
                    </motion.div>
                )}

                {/* 3. Adopt Platform */}
                {step === "ADOPT_PLATFORM" && isDialogueComplete && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-6 justify-center">
                        <button
                            onClick={() => { setPlatform("SHOPIFY"); setStep("ADOPT_CREDENTIALS"); }}
                            className="p-6 border border-white/10 hover:border-green-500/50 bg-white/[0.02] w-48"
                        >
                            <span className="text-green-400 block text-lg mb-2">Shopify</span>
                            <span className="text-xs text-white/30">The Industry Standard</span>
                        </button>
                    </motion.div>
                )}

                {/* 4. Credentials (OAuth Style) */}
                {step === "ADOPT_CREDENTIALS" && isDialogueComplete && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center space-y-6 max-w-md mx-auto">

                        {/* Shop Domain Input - Required for OAuth Start */}
                        <div className="w-full relative">
                            <input
                                type="text"
                                placeholder="your-store.myshopify.com"
                                value={apiUrl}
                                onChange={(e) => setApiUrl(e.target.value)}
                                className="w-full bg-white/[0.05] border border-white/10 p-4 pl-12 text-white text-sm outline-none focus:border-cyan-500/50 rounded-lg transition-all"
                            />
                            <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                        </div>

                        {syncError && <p className="text-red-400 text-xs bg-red-900/10 py-1 rounded border border-red-500/20 w-full">{syncError}</p>}

                        <div className="p-1 rounded-xl bg-gradient-to-br from-white/10 to-transparent border border-white/10 w-full">
                            <button
                                onClick={handleSync}
                                className={`
                                    w-full flex items-center justify-center gap-4 px-8 py-4 rounded-lg bg-[#008060] hover:bg-[#004c3f] text-white transition-all
                                    shadow-[0_0_30px_-10px_rgba(0,128,96,0.6)] hover:shadow-[0_0_50px_-10px_rgba(0,128,96,0.8)]
                                    transform hover:scale-[1.02] active:scale-95
                                `}
                            >
                                <div className="w-8 h-8 bg-white rounded flex items-center justify-center">
                                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#008060] fill-current">
                                        <path d="M21.2 8.6c-0.2-1.7-1.4-2.1-1.4-2.1l-2.6-1.1c0 0-0.5-2.2-2.5-2.4 -2.1-0.2-3.8 1.4-3.8 1.4l-1.4 5.3c0 0-1.8 0.5-2.2-0.8 -0.3-0.8 0.2-1.8 0.2-1.8l-1.9-0.5c0 0-1.4-0.3-2.1 0.6 -0.6 0.9-0.3 2.1-0.3 2.1l1.4 5.3c0 0-2.2 0.8-2.6 3.1 -0.5 2.2 1 4.3 1 4.3l17.8 0.2c0 0 1.9-0.5 2.1-2.9C23.1 16.9 21.2 8.6 21.2 8.6z" />
                                    </svg>
                                </div>
                                <span className="text-lg font-medium tracking-wide">Connect with Shopify</span>
                            </button>
                        </div>

                        <p className="text-xs text-white/30 max-w-sm leading-relaxed">
                            Redirects to secure governance page. You will be asked to grant Aura OS permissions to read standard inventory and order velocity reports.
                        </p>
                    </motion.div>
                )}

                {/* 5. Commission Choice */}
                {step === "COMMISSION_CHOICE" && isDialogueComplete && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col md:flex-row gap-6 justify-center">
                        <button
                            onClick={handleCommissionOracle}
                            className="group p-6 border border-white/10 hover:border-cyan-500/50 bg-white/[0.02] w-full md:w-64 text-left"
                        >
                            <Sparkles className="w-8 h-8 text-cyan-400 mb-4" />
                            <h3 className="text-lg text-white mb-2">Consult Oracle</h3>
                            <p className="text-xs text-white/40">Scout a product for me.</p>
                        </button>
                    </motion.div>
                )}

                {step === "SYNCING" && (
                    <div className="flex justify-center py-12">
                        <RefreshCw className="w-8 h-8 text-cyan-500 animate-spin" />
                    </div>
                )}
            </div>
        </div>
    );
}
