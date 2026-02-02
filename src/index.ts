// src/index.ts
import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';
import { createAgentApp } from '@lucid-agents/hono';
import { wallets } from '@lucid-agents/wallet';
import { identity } from '@lucid-agents/identity';
import { payments, paymentsFromEnv } from '@lucid-agents/payments';
import { z } from 'zod';
import { fetchOdds, compressOdds } from './odds-api';
import { findArbitrageOpportunities } from './arb';
import { getCached, setCache, getCacheAge } from './cache';
import type { OddsApiGame, OddsResponse, ArbResponse } from './types';
import agentRegistration from './agent-registration.json';

const ODDS_API_KEY = process.env.ODDS_API_KEY!;
const CACHE_KEY = 'nba-odds';

// Schema for 402 response
const SCHEMA = {
  books: { dk: 'DraftKings', fd: 'FanDuel', mgm: 'BetMGM', csr: 'Caesars' },
  markets: { ml: 'moneyline', sp: 'spread', tot: 'total' },
  odds: 'American format (+150, -110)',
  stake: '% of $100 to bet on this leg',
  edge: 'guaranteed profit %',
};

async function getOddsData(): Promise<{ raw: OddsApiGame[]; compressed: OddsResponse }> {
  // Check cache first
  const cached = getCached<{ raw: OddsApiGame[]; compressed: OddsResponse }>(CACHE_KEY);
  if (cached) {
    return cached;
  }
  
  // Fetch fresh data
  const raw = await fetchOdds(ODDS_API_KEY);
  const compressed = compressOdds(raw);
  
  // Cache it
  const data = { raw, compressed };
  setCache(CACHE_KEY, data);
  
  return data;
}

async function main() {
  const agent = await createAgent({
    name: 'nba-odds-agent',
    version: '1.0.0',
    description: 'AI-optimized NBA betting odds and arbitrage finder',
  })
    .use(http())
    .use(wallets({
      config: {
        agent: {
          type: 'local',
          privateKey: process.env.AGENT_WALLET_PRIVATE_KEY!,
          chainId: 1,
          rpcUrl: 'https://eth.llamarpc.com',
        },
      },
    }))
    .use(identity({
      config: {
        domain: process.env.RAILWAY_PUBLIC_DOMAIN || 'nba-odds-agent-production.up.railway.app',
        autoRegister: false,
        chainId: 1,
        rpcUrl: 'https://eth.llamarpc.com',
        registryAddress: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432',
      },
    }))
    .use(payments({ config: paymentsFromEnv() }))
    .build();

  const { app, addEntrypoint } = await createAgentApp(agent);

  // Serve ERC-8004 registration
  app.get('/.well-known/agent-registration.json', (c) => c.json(agentRegistration));

  // Health check (free)
  addEntrypoint({
    key: 'health',
    description: 'Health check endpoint',
    input: z.object({}),
    handler: async () => ({
      output: { 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        cacheAge: getCacheAge(CACHE_KEY),
      },
    }),
  });

  // Compressed odds endpoint ($0.005)
  addEntrypoint({
    key: 'odds-nba',
    description: 'Compressed NBA odds from DK, FD, BetMGM, Caesars. Returns moneylines, spreads, totals.',
    input: z.object({}),
    price: '0.005',
    handler: async () => {
      const { compressed } = await getOddsData();
      return { output: compressed };
    },
  });

  // Arbitrage finder ($0.03)
  addEntrypoint({
    key: 'arb-nba',
    description: 'NBA arbitrage opportunities. Query param: min_edge (default 1%).',
    input: z.object({
      min_edge: z.number().optional().default(1),
    }),
    price: '0.03',
    handler: async (ctx) => {
      const minEdge = ctx.input.min_edge;
      const { compressed } = await getOddsData();
      const arbs = findArbitrageOpportunities(compressed.games, minEdge);
      
      const response: ArbResponse = {
        arbs,
        ts: compressed.ts,
        ttl: compressed.ttl,
      };
      
      return { output: response };
    },
  });

  const port = Number(process.env.PORT ?? 3000);
  console.log(`NBA Odds Agent running on port ${port}`);
  Bun.serve({ port, fetch: app.fetch });
}

main().catch(console.error);
