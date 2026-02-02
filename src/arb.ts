// src/arb.ts
import type { CompressedGame, ArbOpportunity, ArbLeg } from './types';

// Convert American odds to implied probability
function impliedProb(odds: number): number {
  if (odds > 0) {
    return 100 / (odds + 100);
  } else {
    return Math.abs(odds) / (Math.abs(odds) + 100);
  }
}

// Convert American odds to decimal
function toDecimal(odds: number): number {
  if (odds > 0) {
    return (odds / 100) + 1;
  } else {
    return (100 / Math.abs(odds)) + 1;
  }
}

// Find arbitrage in a two-way market (moneyline, spread side)
function findTwoWayArb(
  game: string,
  type: 'ml' | 'sp' | 'tot',
  side1: string,
  side2: string,
  odds1: Record<string, number> | undefined,
  odds2: Record<string, number> | undefined,
  minEdge: number
): ArbOpportunity | null {
  if (!odds1 || !odds2) return null;
  
  // Find best odds for each side
  let bestOdds1 = -Infinity;
  let bestBook1: string | null = null;
  let bestOdds2 = -Infinity;
  let bestBook2: string | null = null;
  
  for (const [book, odds] of Object.entries(odds1)) {
    if (odds > bestOdds1) {
      bestOdds1 = odds;
      bestBook1 = book;
    }
  }
  
  for (const [book, odds] of Object.entries(odds2)) {
    if (odds > bestOdds2) {
      bestOdds2 = odds;
      bestBook2 = book;
    }
  }
  
  if (!bestBook1 || !bestBook2) return null;
  
  // Calculate implied probabilities
  const prob1 = impliedProb(bestOdds1);
  const prob2 = impliedProb(bestOdds2);
  const totalProb = prob1 + prob2;
  
  // Arb exists if total implied probability < 100%
  if (totalProb >= 1) return null;
  
  const edge = ((1 / totalProb) - 1) * 100;
  if (edge < minEdge) return null;
  
  // Calculate optimal stakes for $100 total
  const dec1 = toDecimal(bestOdds1);
  const dec2 = toDecimal(bestOdds2);
  const stake1 = (100 * dec2) / (dec1 + dec2);
  const stake2 = 100 - stake1;
  
  // Calculate profit
  const profit = (stake1 * dec1) - 100;
  
  return {
    g: game,
    type,
    edge: Math.round(edge * 100) / 100,
    legs: [
      { side: side1, book: bestBook1, odds: bestOdds1, stake: Math.round(stake1 * 10) / 10 },
      { side: side2, book: bestBook2, odds: bestOdds2, stake: Math.round(stake2 * 10) / 10 },
    ],
    profit: Math.round(profit * 100) / 100,
  };
}

export function findArbitrageOpportunities(
  games: CompressedGame[],
  minEdge: number = 1
): ArbOpportunity[] {
  const arbs: ArbOpportunity[] = [];
  
  for (const game of games) {
    // Check moneyline arbs
    if (game.ml) {
      const teams = Object.keys(game.ml);
      if (teams.length === 2) {
        const mlOdds1: Record<string, number> = {};
        const mlOdds2: Record<string, number> = {};
        
        for (const [book, odds] of Object.entries(game.ml[teams[0]] || {})) {
          mlOdds1[book] = odds;
        }
        for (const [book, odds] of Object.entries(game.ml[teams[1]] || {})) {
          mlOdds2[book] = odds;
        }
        
        const mlArb = findTwoWayArb(game.g, 'ml', teams[0], teams[1], mlOdds1, mlOdds2, minEdge);
        if (mlArb) arbs.push(mlArb);
      }
    }
    
    // Check spread arbs (same spread line across books)
    if (game.sp) {
      const teams = Object.keys(game.sp);
      if (teams.length === 2) {
        const spOdds1: Record<string, number> = {};
        const spOdds2: Record<string, number> = {};
        
        for (const [book, [, price]] of Object.entries(game.sp[teams[0]] || {})) {
          spOdds1[book] = price;
        }
        for (const [book, [, price]] of Object.entries(game.sp[teams[1]] || {})) {
          spOdds2[book] = price;
        }
        
        const spArb = findTwoWayArb(game.g, 'sp', teams[0], teams[1], spOdds1, spOdds2, minEdge);
        if (spArb) arbs.push(spArb);
      }
    }
    
    // Check totals arbs
    if (game.tot?.o && game.tot?.u) {
      const totOddsOver: Record<string, number> = {};
      const totOddsUnder: Record<string, number> = {};
      
      for (const [book, [, price]] of Object.entries(game.tot.o)) {
        totOddsOver[book] = price;
      }
      for (const [book, [, price]] of Object.entries(game.tot.u)) {
        totOddsUnder[book] = price;
      }
      
      const totArb = findTwoWayArb(game.g, 'tot', 'over', 'under', totOddsOver, totOddsUnder, minEdge);
      if (totArb) arbs.push(totArb);
    }
  }
  
  // Sort by edge descending
  return arbs.sort((a, b) => b.edge - a.edge);
}
