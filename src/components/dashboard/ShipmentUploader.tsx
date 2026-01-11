"use client";

import { useState, useRef } from "react";
import { Camera, Check, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verifyShipmentAction } from "@/app/actions/logistics";
import { motion, AnimatePresence } from "framer-motion";

interface ShipmentUploaderProps {
    poId: string;
}

export function ShipmentUploader({ poId }: ShipmentUploaderProps) {
    const [status, setStatus] = useState<"IDLE" | "SCANNING" | "VERIFIED" | "DISCREPANCY">("IDLE");
    const [reasoning, setReasoning] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setStatus("SCANNING");
        setReasoning(null);

        // Convert to Base64
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = async () => {
            const base64 = reader.result as string;

            try {
                const response = await verifyShipmentAction(poId, base64);

                if (response.success && response.result) {
                    if (!response.result.discrepancyFound) {
                        setStatus("VERIFIED");
                    } else {
                        setStatus("DISCREPANCY");
                        setReasoning(response.result.reasoning);
                    }
                } else {
                    setStatus("DISCREPANCY"); // Treat error as discrepancy for safety
                    setReasoning("Verification failed. Please check the logs.");
                }
            } catch (error) {
                console.error("Upload failed", error);
                setStatus("DISCREPANCY");
            }
        };
    };

    return (
        <div className="mt-4">
            <input
                type="file"
                accept="image/*"
                capture="environment"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
            />

            <AnimatePresence mode="wait">
                {status === "IDLE" && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <Button
                            onClick={() => fileInputRef.current?.click()}
                            variant="outline"
                            className="w-full h-12 border-dashed border-white/20 bg-black/40 hover:bg-white/5 text-white/60 hover:text-cyan-400 transition-all group"
                        >
                            <Camera className="w-5 h-5 mr-2 group-hover:scale-110 transition-transform" />
                            Verify Shipment
                        </Button>
                    </motion.div>
                )}

                {status === "SCANNING" && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        className="h-12 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center relative overflow-hidden"
                    >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-500/20 to-transparent w-[200%] animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                        <span className="flex items-center gap-2 text-amber-400 font-mono text-sm relative z-10">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            ANALYZING PHOTONS...
                        </span>
                    </motion.div>
                )}

                {status === "VERIFIED" && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="h-12 rounded-md bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                    >
                        <span className="flex items-center gap-2 text-emerald-400 font-medium tracking-wide">
                            <Check className="w-5 h-5" />
                            Verified & Stocked
                        </span>
                    </motion.div>
                )}

                {status === "DISCREPANCY" && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-left"
                    >
                        <div className="flex items-center gap-2 text-red-400 font-medium tracking-wide mb-1">
                            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                            Discrepancy Detected
                        </div>
                        {reasoning && (
                            <p className="text-xs text-red-300/80 leading-relaxed pl-7">
                                "{reasoning}"
                            </p>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Global Shimmer Keyframes (if not already in globals.css, adding inline style for safety/portability) */}
            <style jsx global>{`
                @keyframes shimmer {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(50%); }
                }
                .animate-shimmer {
                    animation: shimmer 1.5s infinite linear;
                }
            `}</style>
        </div>
    );
}
