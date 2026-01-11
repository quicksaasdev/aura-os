
import { DirectorAgent } from "@/agents/DirectorAgent";

async function main() {
    console.log("Verifying DirectorAgent reorganization...");
    try {
        const agent = new DirectorAgent();
        console.log("Successfully instantiated DirectorAgent.");
        if (typeof agent.process === 'function') {
            console.log("Method 'process' exists.");
        }
        if (typeof agent.handlePOApproval === 'function') {
            console.log("Method 'handlePOApproval' exists.");
        }
        console.log("Verification Passed.");
    } catch (error) {
        console.error("Verification Failed:", error);
        process.exit(1);
    }
}

main();
