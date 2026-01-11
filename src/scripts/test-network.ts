
async function main() {
    console.log("Testing reachability of aura-96313.myshopify.com...");
    try {
        const res = await fetch("https://aura-96313.myshopify.com");
        console.log(`Status: ${res.status}`);
        console.log("Headers:", res.headers.get('content-type'));
        console.log("Network OK.");
    } catch (e) {
        console.error("Network Failed:", e);
    }
}
main();
