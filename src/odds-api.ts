// src/odds-api.ts
import { BOOKS, type BookKey, type OddsApiGame, type CompressedGame, type OddsResponse } from './types';

const ODDS_API_BASE = 'https://api.the-odds-api.com/v4';
const SPORT = 'basketball_nba';
const REGIONS = 'us';
const MARKETS = 'h2h,spreads,totals';
const BOOKMAKERS = Object.keys(BOOKS).join(',');

// Team name abbreviations
const TEAM_ABBR: Record<string, string> = {
  'Los Angeles Lakers': 'LAL',
  'Boston Celtics': 'BOS',
  'Golden State Warriors': 'GSW',
  'Miami Heat': 'MIA',
  'Phoenix Suns': 'PHX',
  'Milwaukee Bucks': 'MIL',
  'Denver Nuggets': 'DEN',
  'Philadelphia 76ers': 'PHI',
  'Brooklyn Nets': 'BKN',
  'Dallas Mavericks': 'DAL',
  'Memphis Grizzlies': 'MEM',
  'Cleveland Cavaliers': 'CLE',
  'Sacramento Kings': 'SAC',
  'New York Knicks': 'NYK',
  'Atlanta Hawks': 'ATL',
  'Minnesota Timberwolves': 'MIN',
  'New Orleans Pelicans': 'NOP',
  'Los Angeles Clippers': 'LAC',
  'Toronto Raptors': 'TOR',
  'Chicago Bulls': 'CHI',
  'Utah Jazz': 'UTA',
  'Oklahoma City Thunder': 'OKC',
  'Indiana Pacers': 'IND',
  'Orlando Magic': 'ORL',
  'Portland Trail Blazers': 'POR',
  'Charlotte Hornets': 'CHA',
  'Houston Rockets': 'HOU',
  'San Antonio Spurs': 'SAS',
  'Detroit Pistons': 'DET',
  'Washington Wizards': 'WAS',
};

function abbr(team: string): string {
  return TEAM_ABBR[team] || team.slice(0, 3).toUpperCase();
}

export async function fetchOdds(apiKey: string): Promise<OddsApiGame[]> {
  const url = `${ODDS_API_BASE}/sports/${SPORT}/odds?apiKey=${apiKey}&regions=${REGIONS}&markets=${MARKETS}&bookmakers=${BOOKMAKERS}`;
  
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Odds API error: ${res.status} ${res.statusText}`);
  }
  
  return res.json();
}

export function compressOdds(games: OddsApiGame[]): OddsResponse {
  const compressed: CompressedGame[] = games.map(game => {
    const away = abbr(game.away_team);
    const home = abbr(game.home_team);
    
    const cg: CompressedGame = {
      g: `${away}@${home}`,
      t: Math.floor(new Date(game.commence_time).getTime() / 1000),
    };
    
    // Process each bookmaker
    for (const bm of game.bookmakers) {
      const bookAbbr = BOOKS[bm.key as BookKey];
      if (!bookAbbr) continue;
      
      for (const market of bm.markets) {
        if (market.key === 'h2h') {
          // Moneyline
          cg.ml = cg.ml || {};
          for (const outcome of market.outcomes) {
            const teamAbbr = abbr(outcome.name);
            cg.ml[teamAbbr] = cg.ml[teamAbbr] || {};
            cg.ml[teamAbbr][bookAbbr] = outcome.price;
          }
        } else if (market.key === 'spreads') {
          // Spreads
          cg.sp = cg.sp || {};
          for (const outcome of market.outcomes) {
            const teamAbbr = abbr(outcome.name);
            cg.sp[teamAbbr] = cg.sp[teamAbbr] || {};
            cg.sp[teamAbbr][bookAbbr] = [outcome.point!, outcome.price];
          }
        } else if (market.key === 'totals') {
          // Totals (over/under)
          cg.tot = cg.tot || {};
          for (const outcome of market.outcomes) {
            const side = outcome.name === 'Over' ? 'o' : 'u';
            cg.tot[side] = cg.tot[side] || {};
            cg.tot[side]![bookAbbr] = [outcome.point!, outcome.price];
          }
        }
      }
    }
    
    return cg;
  });
  
  return {
    games: compressed,
    ts: Math.floor(Date.now() / 1000),
    ttl: 60,
  };
}
