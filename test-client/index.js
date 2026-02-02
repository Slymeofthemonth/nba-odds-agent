import { wrapFetchWithPayment } from "x402-fetch";
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";

const privateKey = process.env.PRIVATE_KEY;
if (!privateKey) {
  console.error("Error: PRIVATE_KEY not set");
  process.exit(1);
}

const account = privateKeyToAccount(privateKey);
console.log(`Testing with wallet: ${account.address}`);

const walletClient = createWalletClient({
  account,
  chain: base,
  transport: http()
});

// Max $0.05 per request (50000 atomic units with 6 decimals)
const fetchWithPayment = wrapFetchWithPayment(fetch, walletClient, BigInt(50000));

async function testOdds() {
  console.log("\n📊 Testing /odds/nba endpoint ($0.005)...");
  try {
    const res = await fetchWithPayment(
      "https://nba-odds-agent-production.up.railway.app/entrypoints/odds-nba/invoke",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      }
    );
    
    if (res.status === 402) {
      console.log("402 Payment Required - payment would be needed");
      console.log("Response:", await res.json());
    } else {
      const data = await res.json();
      console.log(`✅ Success! Got ${data.output?.games?.length || 0} games`);
      if (data.output?.games?.[0]) {
        console.log("Sample:", JSON.stringify(data.output.games[0], null, 2));
      }
    }
  } catch (err) {
    console.error("Error:", err.message);
  }
}

async function testArb() {
  console.log("\n🎯 Testing /arb/nba endpoint ($0.03)...");
  try {
    const res = await fetchWithPayment(
      "https://nba-odds-agent-production.up.railway.app/entrypoints/arb-nba/invoke",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ min_edge: 0.5 })
      }
    );
    
    if (res.status === 402) {
      console.log("402 Payment Required - payment would be needed");
      console.log("Response:", await res.json());
    } else {
      const data = await res.json();
      console.log(`✅ Success! Found ${data.output?.arbs?.length || 0} arbitrage opportunities`);
      if (data.output?.arbs?.[0]) {
        console.log("Best arb:", JSON.stringify(data.output.arbs[0], null, 2));
      }
    }
  } catch (err) {
    console.error("Error:", err.message);
  }
}

async function main() {
  await testOdds();
  await testArb();
  console.log("\n✅ Payment flow test complete!");
}

main();
