"use client";

import { useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { getRegistrationOptions, verifyRegistration, getProvisionalRegistrationOptions, verifyProvisionalRegistration } from "@/app/actions/auth";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface SovereignSealProps {
    merchantId: string;
    commanderName: string;
    mode?: 'standard' | 'provisional';
    provisionalData?: {
        accessToken: string;
        shop: string;
        email: string;
    };
}

export function SovereignSeal({ merchantId, commanderName, mode = 'standard', provisionalData }: SovereignSealProps) {
    const [status, setStatus] = useState<"IDLE" | "SCANNING" | "SEALING" | "SEALED" | "ERROR">("IDLE");
    const [errorMsg, setErrorMsg] = useState("");
    const router = useRouter();

    const initiateSeal = async () => {
        try {
            setErrorMsg("");
            setStatus("SCANNING");

            let options;

            // 1. Get Challenge from Server (Strategy Pattern)
            if (mode === 'provisional' && provisionalData) {
                // PROVISIONAL: We map to the shop domain directly provided in params
                options = await getProvisionalRegistrationOptions(provisionalData.shop);
            } else {
                // STANDARD: We map to the existing merchant record
                options = await getRegistrationOptions(merchantId);
            }

            setStatus("SEALING");

            // 2. Browser Verification (TouchID / FaceID)
            const registrationResponse = await startRegistration({ optionsJSON: options });

            // 3. Verify on Server (Transactional Commit)
            let verification;
            if (mode === 'provisional' && provisionalData) {
                verification = await verifyProvisionalRegistration(registrationResponse, {
                    ...provisionalData,
                    commanderName
                });
            } else {
                verification = await verifyRegistration(registrationResponse, merchantId);
            }

            if (verification.success) {
                setStatus("SEALED");
                setTimeout(() => {
                    // Redirect to dashboard with explicit merchant context if new
                    const finalMerchantId = verification.merchantId || merchantId;
                    router.push(`/?commander=${commanderName}&merchant_id=${finalMerchantId}`);
                }, 1500);
            } else {
                setStatus("ERROR");
                setErrorMsg("Sovereign Seal Rejected");
            }

        } catch (error: any) {
            console.error("Seal verification failed", error);
            setStatus("ERROR");
            setErrorMsg(error.message || "Biometric handshake failed");
        }
    };

    return (
        <div className="flex flex-col items-center justify-center p-8">
            <AnimatePresence mode="wait">
                {status === "IDLE" && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="text-center space-y-6"
                    >
                        <div className="relative w-32 h-32 mx-auto mb-4 group cursor-pointer" onClick={initiateSeal}>
                            <div className="absolute inset-0 rounded-full border border-cyan-500/30 group-hover:border-cyan-400/60 transition-colors" />
                            <div className="absolute inset-0 rounded-full border border-cyan-500/10 scale-125 animate-pulse-slow" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.2-2.858.59-4.18" />
                                </svg>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <h2 className="text-2xl font-light tracking-widest text-white uppercase">Initialize Seal</h2>
                            <p className="text-cyan-400/60 text-sm font-mono tracking-wider">
                                {mode === 'provisional' ? "BINDING VESSEL TO COMMANDER" : "BIOMETRIC CONFIRMATION REQUIRED"}
                            </p>
                        </div>
                    </motion.div>
                )}

                {status === "SCANNING" && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-center"
                    >
                        <div className="w-24 h-24 border-t-2 border-cyan-500 rounded-full animate-spin mx-auto mb-6" />
                        <p className="text-cyan-500/80 font-mono animate-pulse">Scanning Bio-Signature...</p>
                    </motion.div>
                )}

                {status === "SEALING" && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-center"
                    >
                        <div className="w-24 h-24 border-2 border-amber-500/50 rounded-full animate-ping mx-auto mb-6" />
                        <p className="text-amber-500/80 font-mono">Forging Cryptographic Bond...</p>
                    </motion.div>
                )}

                {status === "SEALED" && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-center"
                    >
                        <div className="w-32 h-32 rounded-full bg-cyan-900/20 border border-cyan-500 flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <h2 className="text-2xl text-white font-light tracking-widest uppercase">Vessel Secured</h2>
                        <p className="text-cyan-400/60 font-mono mt-2">Sovereignty Established.</p>
                    </motion.div>
                )}

                {status === "ERROR" && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="text-center"
                    >
                        <div className="w-24 h-24 rounded-full border border-red-500/50 flex items-center justify-center mx-auto mb-6">
                            <span className="text-3xl text-red-500">!</span>
                        </div>
                        <p className="text-red-400 font-mono mb-4">{errorMsg}</p>
                        <button
                            onClick={initiateSeal}
                            className="px-6 py-2 border border-red-500/30 text-red-400 hover:bg-red-900/20 transition-colors uppercase text-sm tracking-widest"
                        >
                            Retry Handshake
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
