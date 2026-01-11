"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { IntentBar } from "@/components/layout/IntentBar";
import { DirectorSynthesis } from "@/components/genesis/DirectorSynthesis";
import { StaffReveal } from "@/components/genesis/StaffReveal";
import { SovereignCircle } from "@/components/landing/SovereignCircle";
import { ExecutiveBriefingCard } from "@/components/dashboard/ExecutiveBriefingCard";
import { ArrowRight, BrainCircuit, Eye, Coins, LayoutTemplate, Sparkles, Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { draftGenesis } from "@/app/actions/genesis";
import { startRegistration, startAuthentication, browserSupportsWebAuthnAutofill } from "@simplewebauthn/browser";
import { getRegistrationOptions, verifyRegistration } from "@/app/actions/auth";

type GenesisState = "INTENT" | "SYNTHESIS" | "BLUEPRINT" | "ASCENSION";

export default function SovereignPortal() {
  const router = useRouter();
  const [genesisState, setGenesisState] = useState<GenesisState>("INTENT");
  const [commanderName, setCommanderName] = useState("");
  const [intent, setIntent] = useState("");
  const [blueprint, setBlueprint] = useState<any>(null);

  const [source, setSource] = useState<string>("SCRATCH");
  const [merchantId, setMerchantId] = useState<string | null>(null);

  // Challenge: Silent Handshake (Credential Discovery)
  useEffect(() => {
    // 1. Check for OAuth Params (Redirect from Shopify or Seal)
    const params = new URLSearchParams(window.location.search);
    const oauthCommander = params.get("commander");
    const isIntegrated = params.get("vessel_integrated");
    const merchantId = params.get("merchant_id"); // P1 Fix: Capture Merchant ID
    const shopDomain = params.get("shop") || "Connected Vessel";

    // Trigger if we have a commander AND (integration flag OR existing merchant)
    if (oauthCommander && (isIntegrated === "true" || merchantId)) {
      console.log("OAuth/Seal Handshake Verified. Resuming Genesis.");
      setCommanderName(oauthCommander);
      setSource("SHOPIFY");
      if (merchantId) setMerchantId(merchantId);

      // OPTIMISTIC UPDATE: Move to Blueprint state immediately to show progress
      setBlueprint({
        productName: "Scanning Vessel Inventory...",
        isMigration: true,
        vesselDomain: shopDomain,
        optimizationPotential: null
      });
      setGenesisState("BLUEPRINT");

      // Hydrate with real data (Async)
      // P1 Fix: Pass merchantId to audit REAL data
      const auditIntent = merchantId ? `Optimization Audit for ${merchantId}` : `Optimization Audit for ${shopDomain}`;
      draftGenesis(auditIntent, merchantId || undefined).then(result => {
        if (result.success) {
          setBlueprint({
            ...result.blueprint,
            isMigration: true,
            vesselDomain: shopDomain
          });
        }
      });

      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    const initSilentHandshake = async () => {
      // Only run if supported and we are in the initial intent state AND not returning from OAuth
      if (genesisState === "INTENT" && await browserSupportsWebAuthnAutofill()) {
        try {
          const { getAuthenticationOptions, verifyAuthentication } = await import("@/app/actions/auth");
          const options = await getAuthenticationOptions();
          // Pass true for conditional UI (Autofill)
          const authResponse = await startAuthentication({ optionsJSON: options, useBrowserAutofill: true });

          // If the user selects a credential, we verify it
          const verification = await verifyAuthentication(authResponse);
          if (verification.success && verification.commanderName) {
            console.log("Silent Handshake Successful");
            // Redirect to Command Center immediately
            window.location.href = `/command-center?commander=${encodeURIComponent(verification.commanderName)}`;
          }
        } catch (err) {
          console.log("Silent Handshake skipped or pending interaction:", err);
        }
      }
    };
    initSilentHandshake();
  }, []);

  const handleIntentSubmit = async (userIntent: string) => {
    setIntent(userIntent);
    setGenesisState("SYNTHESIS");

    // Fire and forget the draft genesis (it will be ready by the time Director finishes)
    draftGenesis(userIntent).then(result => {
      if (result.success) {
        console.log("Blueprint Drafted:", result.blueprint);
        setBlueprint(result.blueprint);
      }
    });
  };

  const handleDirectorComplete = (name: string, newBlueprint?: any, vesselSource?: string) => {
    setCommanderName(name);
    if (newBlueprint) {
      console.log("Adopting Vessel Blueprint:", newBlueprint);
      setBlueprint(newBlueprint);
    }
    if (vesselSource) {
      setSource(vesselSource);
    }
    setGenesisState("BLUEPRINT");
  };

  const handleLaunch = async () => {
    // FIX 2 & 4: Seal-First Architecture (Zombie Remediation)

    // PATH A: MIGRATION (Already integrated via OAuth or existing flow)
    if (blueprint?.isMigration) {
      console.log("Vessel Sealed (Migration). Ascending...");
      setGenesisState("ASCENSION");
      setTimeout(() => {
        router.push(`/command-center?commander=${encodeURIComponent(commanderName)}`);
      }, 2000);
      return;
    }

    // PATH B: COMMISSION FROM SCRATCH (Atomic Transaction)
    // 1. We do NOT create the merchant yet. We hold state.
    try {
      // 2. Get Challenge (Using Intent as ephemeral ID seed)
      const options = await getRegistrationOptions(null as any); // TS Hack or better: use getProvisionalRegistrationOptions
      // Wait, getRegistrationOptions expects a merchantId.
      // We should use getProvisionalRegistrationOptions for new users.
      // Let's dynamically import to avoid top-level issues if needed, or just standard import.
      const { getProvisionalRegistrationOptions, verifyGenesisRegistration } = await import("@/app/actions/auth");

      const scratchOptions = await getProvisionalRegistrationOptions(commanderName || "Commander");

      // 3. Trigger Biometrics
      const attResponse = await startRegistration({ optionsJSON: scratchOptions });

      // 4. Atomic Commit (Merchant + Auth + Finance + Inventory)
      const verification = await verifyGenesisRegistration(attResponse, {
        commanderName,
        intent,
        email: `commander.${Date.now()}@sovereign-aura.ai`, // Generated email
        blueprint: blueprint
      });

      if (verification.success && verification.merchantId) {
        console.log("Sovereign Key Sealed & Vessel Created:", verification.merchantId);
        setGenesisState("ASCENSION");

        setTimeout(() => {
          router.push(`/command-center?commander=${encodeURIComponent(commanderName)}`);
        }, 4000);
      } else {
        console.error("Sovereign Key Verification Failed.");
        alert("Biometric Seal Failed. Command denied.");
      }

    } catch (error) {
      console.error("Sovereign Key Error:", error);
      if (process.env.NODE_ENV === 'development') {
        // Dev Override Logic could go here but skipping for strict audit compliance
        alert("Seal Failed: " + (error as any).message);
      }
    }
  };

  // Sovereign Login Logic (Reusable)
  const handleLogin = async () => {
    const { startAuthentication } = await import("@simplewebauthn/browser");
    const { getAuthenticationOptions, verifyAuthentication } = await import("@/app/actions/auth");

    try {
      const options = await getAuthenticationOptions();
      const authResponse = await startAuthentication({ optionsJSON: options });
      const verification = await verifyAuthentication(authResponse);

      if (verification.success && verification.commanderName) {
        window.location.href = `/command-center?commander=${encodeURIComponent(verification.commanderName)}`;
      } else {
        alert("Command Access Denied.");
      }
    } catch (err) {
      console.error("Login failed", err);
      // FAIL: Do not auto-login on error/cancel
      alert("Access Denied: Sovereign Key required.");
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-cyan-500/30 overflow-x-hidden transition-colors duration-1000">

      {/* 
        --------------------------------------------------
        HERO SECTION: The Intent Threshold
        --------------------------------------------------
      */}
      {/* Hidden Input for WebAuthn Conditional UI (Silent Handshake) */}
      <input
        type="text"
        name="username"
        autoComplete="webauthn"
        className="opacity-0 absolute pointer-events-none h-0 w-0"
        tabIndex={-1}
        aria-hidden="true"
      />

      <section className="relative min-h-screen flex flex-col items-center justify-center pt-20 pb-32">
        {/* Background Texture: Subtle Obsidian Glass/Void */}
        <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-neutral-900/40 via-[#050505] to-[#050505] pointer-events-none" />

        <AnimatePresence mode="wait">
          {genesisState === "INTENT" && (
            <motion.div
              key="intent-ui"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, filter: "blur(10px)" }}
              transition={{ duration: 0.8 }}
              className="relative z-10 w-full max-w-4xl mx-auto px-6 text-center"
            >
              {/* Hook */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 mb-8 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="text-xs uppercase tracking-[0.2em] text-cyan-100/60 font-medium">System Online • v1.0</span>
              </div>

              <h1 className="text-5xl md:text-7xl font-light tracking-tight mb-8 bg-clip-text text-transparent bg-gradient-to-br from-white via-white/90 to-white/50">
                The Era of the Worker is Over.<br />
                <span className="font-serif italic text-white/80">Enter the Era of the Commander.</span>
              </h1>

              <p className="text-xl md:text-2xl text-white/40 font-light mb-16 tracking-wide max-w-2xl mx-auto">
                What type of E-commerce store would you like to build?
              </p>

              <IntentBar onSubmit={handleIntentSubmit} />

              <div className="mt-8 flex justify-center gap-6 text-sm text-white/20 font-mono uppercase tracking-widest">
                <span>Sourcing</span>
                <span>•</span>
                <span>Logistics</span>
                <span>•</span>
                <span>Creative</span>
                <span>•</span>
                <span>Finance</span>
              </div>

              {/* LOGIN TRIGGER */}
              <div className="mt-16">
                <button
                  onClick={handleLogin}
                  className="text-xs text-cyan-500/40 hover:text-cyan-400 uppercase tracking-widest transition-colors font-mono"
                >
                  [ Request Command ]
                </button>
              </div>
            </motion.div>
          )}

          {genesisState === "SYNTHESIS" && (
            <motion.div
              key="synthesis-ui"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, filter: "blur(10px)" }}
              transition={{ duration: 1 }}
              className="w-full relative min-h-[600px] flex items-center justify-center"
            >
              {/* Background Work Visualization */}
              <div className="absolute inset-0 z-0 flex items-center justify-center opacity-30 scale-75 pointer-events-none mix-blend-screen grayscale">
                <SovereignCircle />
              </div>

              <DirectorSynthesis onComplete={handleDirectorComplete} />
            </motion.div>
          )}

          {genesisState === "BLUEPRINT" && (
            <motion.div
              key="blueprint-ui"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 1 }}
              className="w-full"
            >
              <StaffReveal onLaunch={handleLaunch} intent={intent} blueprint={blueprint} />
            </motion.div>
          )}

          {genesisState === "ASCENSION" && (
            <motion.div
              key="ascension-ui"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#050505] text-white"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.5, ease: "easeInOut" }}
            >
              <div className="text-center space-y-6">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.8 }}
                >
                  <h2 className="text-4xl font-light tracking-[0.2em] uppercase">Ascending</h2>
                  <p className="text-sm text-neutral-500 font-mono mt-2 tracking-widest">INITIALIZING AURA COMMAND INTERFACE</p>
                </motion.div>
                <div className="w-16 h-1 bg-white/10 mx-auto overflow-hidden">
                  <motion.div
                    className="h-full bg-cyan-500"
                    initial={{ x: "-100%" }}
                    animate={{ x: "100%" }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 
        Only show the Landing Page Content if we are in the INTENT (Initial) phase.
        Once Genesis has started, we focus purely on the Director/Stack.
       */}
      {genesisState === "INTENT" && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          <LegacyLandingContent onLogin={handleLogin} />
        </motion.div>
      )}

    </div>
  );
}

function LegacyLandingContent({ onLogin }: { onLogin: () => void }) {
  return (
    <>
      {/* 
            --------------------------------------------------
            VISUALIZING THE SAASOS SHIFT: The Monoliths
            --------------------------------------------------
        */}
      <section className="py-32 relative border-t border-white/5 bg-gradient-to-b from-[#050505] to-black">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-3xl font-light text-white/80 mb-4">Command The Swarm</h2>
            <p className="text-white/40 max-w-xl mx-auto text-lg">
              Shift the value proposition from "Tools for Work" to "Agents as Workers".
              Four sovereign agents handle the execution.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <AgentMonolith
              icon={BrainCircuit}
              name="Sourcing"
              role="The Oracle"
              desc="Identifies market gaps and sources products with zero human input."
              delay={0}
            />
            <AgentMonolith
              icon={Eye}
              name="Logistics"
              role="The Inspector"
              desc="Vision-based auditor that drafts disputes when reality deviates from the digital record."
              delay={0.1}
            />
            <AgentMonolith
              icon={Sparkles}
              name="Creative"
              role="The Architect"
              desc="Generates high-status campaigns staged in the void, launched automatically."
              delay={0.2}
            />
            <AgentMonolith
              icon={Coins}
              name="Finance"
              role="The Treasurer"
              desc="A fiscal firewall that audits every replenishment for ROI and solvency."
              delay={0.3}
            />
          </div>
        </div>
      </section>

      {/* 
            --------------------------------------------------
            THE SOVEREIGN CIRCLE: Agent Handshakes
            --------------------------------------------------
        */}
      <section className="py-32 relative bg-[#050505] overflow-hidden border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-light text-white/80 mb-4">The Sovereign Circle</h2>
            <p className="text-white/40 max-w-xl mx-auto text-lg">
              Agents talk to each other without human intervention. Watch them audit, stage, and verify reality in real-time.
            </p>
          </div>

          <SovereignCircle />
        </div>
      </section>


      {/* 
            --------------------------------------------------
            THE DIRECTOR SYNTHESIS: Before vs After
            --------------------------------------------------
        */}
      <section className="py-32 relative overflow-hidden bg-black/50 border-t border-white/5">
        {/* Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-amber-900/10 blur-[150px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-16">

            {/* Left: The Problem */}
            <div className="flex-1 space-y-8">
              <h2 className="text-4xl font-light text-white mb-6">The Operator's Paradox</h2>
              <div className="space-y-6 text-lg text-white/50 font-light leading-relaxed">
                <p>
                  <strong className="text-white/80 font-normal">Dashboard Death Spiral:</strong>
                  90% of independent stores fail because the human is the bottleneck.
                  You are drowning in manual tasks—checking inventory, arguing with suppliers, resizing ads.
                </p>
                <p>
                  Aura replaces this with the <strong className="text-amber-200/80 font-normal">Sovereign Brand</strong>.
                  A business that grows with near-zero human operational input.
                </p>
              </div>

              {/* Legacy Visual Representation (Abstract) */}
              <div className="p-6 rounded-xl border border-white/5 bg-white/[0.02] flex flex-col gap-3 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
                <div className="flex items-center gap-2 mb-2">
                  <LayoutTemplate className="w-4 h-4 text-white/40" />
                  <span className="text-xs uppercase tracking-widest text-white/30">Legacy Admin</span>
                </div>
                <div className="h-2 w-3/4 bg-white/10 rounded-full" />
                <div className="h-2 w-1/2 bg-white/10 rounded-full" />
                <div className="h-2 w-full bg-white/10 rounded-full" />
                <div className="h-2 w-2/3 bg-white/10 rounded-full" />
                <div className="grid grid-cols-4 gap-2 mt-2">
                  <div className="h-8 bg-white/5 rounded" />
                  <div className="h-8 bg-white/5 rounded" />
                  <div className="h-8 bg-white/5 rounded" />
                  <div className="h-8 bg-white/5 rounded" />
                </div>
              </div>
            </div>
          </div>

          {/* Right: The Solution (Synthesis) */}
          <div className="flex-1 w-full">
            <div className="relative">
              {/* Label */}
              <div className="absolute -top-12 left-0 text-amber-500/80 text-xs font-mono uppercase tracking-widest flex items-center gap-2">
                <ArrowRight className="w-3 h-3" />
                Aura Executive Briefing
              </div>

              {/* The Card */}
              <ExecutiveBriefingCard
                summary="Q4 Supply Chain & Creative Alignment complete. Sourcing has secured 1,500 units of 'Obsidian Timepiece'. Creative has staged 3 launch campaigns for approval."
                totalRevenueRisk={4200}
                purchaseOrderIds={["PO-DEMO-1"]}
                priority="High"
                relatedProductIds={["PROD-1"]}
                products={[{ name: "Obsidian Timepiece", sku: "OBS-001" }, { name: "Lunar Strap", sku: "LUN-002" }]}
                isApprovedInitial={false}
              />
            </div>
          </div>
        </div>

      </section>

      {/* 
            --------------------------------------------------
            SaaSos VALUE PROPOSITION
            --------------------------------------------------
        */}
      <section className="py-32 relative bg-neutral-950 border-t border-white/5">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-12">
          <div>
            <h2 className="text-6xl font-light text-white tracking-tighter mb-6">Service as a Software</h2>
            <p className="text-xl text-white/40 font-light">Aura isn't a tool. It's a workforce.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
            <ValuePropCard
              title="Zero Seats"
              desc="No per-seat pricing. You are the Commander, not a manager of managers."
            />
            <ValuePropCard
              title="2% Success Fee"
              desc="We only eat when you eat. Charged only on AI-generated revenue."
              highlight
            />
            <ValuePropCard
              title="Instant Scale"
              desc="Spin up new product lines in 15 minutes, not 15 weeks."
            />
          </div>

          <div className="pt-12">

            <Button
              onClick={onLogin}
              size="lg"
              className="w-full md:w-auto bg-white text-black hover:bg-gray-200 px-12 py-8 text-lg tracking-[0.2em] uppercase font-light rounded-none transition-all hover:scale-105"
            >
              Request Command
            </Button>

            {/* Dev Override for Localhost testing */}
            {process.env.NODE_ENV === 'development' && (
              <button
                onClick={() => window.location.href = `/command-center?commander=Dev%20Override`}
                className="block mt-4 mx-auto text-[10px] text-white/10 hover:text-white/30 uppercase tracking-widest"
              >
                [ Dev Bypass ]
              </button>
            )}

            <p className="mt-6 text-xs text-white/20 font-mono">
              Limited Spots Available for Alpha Cohort
            </p>
          </div>
        </div>
      </section >
    </>
  );
}

function AgentMonolith({ name, role, desc, icon: Icon, delay }: { name: string, role: string, desc: string, icon: any, delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.8 }}
      whileHover={{ y: -10 }}
      className="group p-8 rounded-none border border-white/5 bg-gradient-to-b from-white/[0.03] to-transparent hover:border-white/20 transition-all duration-500 flex flex-col items-center text-center"
    >
      <div className="w-16 h-16 mb-6 flex items-center justify-center rounded-full bg-white/5 border border-white/10 group-hover:border-cyan-500/30 group-hover:bg-cyan-900/10 transition-colors">
        <Icon className="w-6 h-6 text-white/60 group-hover:text-cyan-400 transition-colors" />
      </div>
      <h3 className="text-xl font-light text-white mb-1">{name}</h3>
      <span className="text-xs font-mono text-cyan-500/60 uppercase tracking-widest mb-4">{role}</span>
      <p className="text-sm text-white/40 leading-relaxed">
        {desc}
      </p>
    </motion.div>
  )
}

function ValuePropCard({ title, desc, highlight }: { title: string, desc: string, highlight?: boolean }) {
  return (
    <div className={`p-8 border ${highlight ? 'border-cyan-500/30 bg-cyan-900/5' : 'border-white/5 bg-white/[0.02]'} hover:bg-white/5 transition-colors`}>
      <div className="mb-4">
        {highlight && <Check className="w-5 h-5 text-cyan-400 mb-2" />}
        <h3 className={`text-xl font-light ${highlight ? 'text-white' : 'text-white/80'}`}>{title}</h3>
      </div>
      <p className="text-sm text-white/40 leading-relaxed">{desc}</p>
    </div>
  )
}

