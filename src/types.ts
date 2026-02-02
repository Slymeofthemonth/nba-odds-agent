// src/types.ts

// Book abbreviations
export const BOOKS = {
  draftkings: 'dk',
  fanduel: 'fd',
  betmgm: 'mgm',
  caesars: 'csr',
} as const;

export type BookKey = keyof typeof BOOKS;
export type BookAbbr = typeof BOOKS[BookKey];

// Raw API response types
export interface OddsApiGame {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsApiBookmaker[];
}

export interface OddsApiBookmaker {
  key: string;
  title: string;
  markets: OddsApiMarket[];
}

export interface OddsApiMarket {
  key: string;
  outcomes: OddsApiOutcome[];
}

export interface OddsApiOutcome {
  name: string;
  price: number;
  point?: number;
}

// Compressed response types
export interface CompressedGame {
  g: string;  // "LAL@BOS"
  t: number;  // unix timestamp
  ml?: Record<string, Record<string, number>>;  // moneylines
  sp?: Record<string, Record<string, [number, number]>>;  // spreads [line, price]
  tot?: { o?: Record<string, [number, number]>; u?: Record<string, [number, number]> };  // totals
}

export interface OddsResponse {
  games: CompressedGame[];
  ts: number;
  ttl: number;
}

// Arbitrage types
export interface ArbLeg {
  side: string;
  book: string;
  odds: number;
  stake: number;
}

export interface ArbOpportunity {
  g: string;
  type: 'ml' | 'sp' | 'tot';
  edge: number;
  legs: ArbLeg[];
  profit: number;
}

export interface ArbResponse {
  arbs: ArbOpportunity[];
  ts: number;
  ttl: number;
}
