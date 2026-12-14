// Comprehensive demo-data seed: populates EVERY surface of the site so the
// commissioner can preview it before launch.
//
//   npm run seed-demo-season                → "launch" state: 2027 season
//     upcoming with registration open, teams forming, free agents, pending
//     invites/requests, availability, scheduled games, news, polls,
//     spotlight, interest-survey responses.
//
//   npm run seed-demo-midseason             → everything above, but the 2027
//     season is ACTIVE: the first half of the schedule is final with
//     play-by-play (plate appearances), so Standings / Stats / box scores
//     render. Registration banners correctly hide.
//
// Both modes schedule the FULL season: a 6-game round robin every candidate
// Saturday from the season start through the end of July.
//
// Idempotent and safe around real data: demo users all end in @demo.cwl,
// demo games/plate appearances carry DEMO_SEED in notes, demo news/polls/
// spotlights hang off demo users, and demo interest responses use @demo.cwl
// emails. Each run clears exactly that data and re-creates it.

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import League from '../models/League.js';
import Season from '../models/Season.js';
import Team from '../models/Team.js';
import Game from '../models/Game.js';
import User from '../models/User.js';
import JoinRequest from '../models/JoinRequest.js';
import PlayerAvailability from '../models/PlayerAvailability.js';
import News from '../models/News.js';
import Poll from '../models/Poll.js';
import PollVote from '../models/PollVote.js';
import Spotlight from '../models/Spotlight.js';
import InterestResponse from '../models/InterestResponse.js';
import PlateAppearance from '../models/PlateAppearance.js';

dotenv.config();

const MIDSEASON = process.argv.includes('--midseason');
const DEMO_MARKER = 'DEMO_SEED';
const DEMO_EMAIL_SUFFIX = '@demo.cwl';
const DEMO_PASSWORD = 'demo1234';

// ── Static demo data ─────────────────────────────────────────────────────────

const TEAM_DEFS = [
  {
    name: 'Backyard Bombers',
    slug: 'backyard-bombers',
    abbreviation: 'BB',
    primaryColor: '#002D62',
    entryFeePaid: true,
    isApproved: true,
  },
  {
    name: 'The Dingers',
    slug: 'the-dingers',
    abbreviation: 'TDG',
    primaryColor: '#C8102E',
    entryFeePaid: true,
    isApproved: true,
  },
  {
    name: 'Ghost Runners',
    slug: 'ghost-runners',
    abbreviation: 'GR',
    primaryColor: '#4B5563',
    entryFeePaid: false, // approved but hasn't paid → hidden publicly, unpaid banner on MyTeam
    isApproved: true,
  },
  {
    name: 'Foul Poles',
    slug: 'foul-poles',
    abbreviation: 'FP',
    primaryColor: '#CA8A04',
    entryFeePaid: false, // brand new: unapproved AND unpaid → admin approval queue
    isApproved: false,
  },
];

// team: index into TEAM_DEFS; null = teamless. lookingForTeam only matters
// for teamless users.
const DEMO_PLAYERS = [
  // Backyard Bombers (0) — first listed per team becomes captain.
  {
    firstName: 'Alex', lastName: 'Rivera', team: 0, throws: 'R', bats: 'R', positions: ['P', 'IF'], jerseyNumber: 7,
  },
  {
    firstName: 'Jordan', lastName: 'Taylor', team: 0, throws: 'L', bats: 'L', positions: ['OF'], jerseyNumber: 12,
  },
  {
    firstName: 'Chris', lastName: 'Morgan', team: 0, throws: 'R', bats: 'L', positions: ['IF'], jerseyNumber: 3,
  },
  {
    firstName: 'Sam', lastName: 'Nguyen', team: 0, throws: 'R', bats: 'R', positions: ['IF', 'P'], jerseyNumber: 22,
  },
  {
    firstName: 'Pat', lastName: 'Kim', team: 0, throws: 'L', bats: 'S', positions: ['OF'], jerseyNumber: 5,
  },
  // The Dingers (1)
  {
    firstName: 'Taylor', lastName: 'Park', team: 1, throws: 'R', bats: 'R', positions: ['P'], jerseyNumber: 9,
  },
  {
    firstName: 'Mike', lastName: 'Chen', team: 1, throws: 'R', bats: 'R', positions: ['IF'], jerseyNumber: 14,
  },
  {
    firstName: 'Dave', lastName: 'Hansen', team: 1, throws: 'L', bats: 'L', positions: ['OF', 'P'], jerseyNumber: 24,
  },
  {
    firstName: 'Jamie', lastName: 'Walsh', team: 1, throws: 'R', bats: 'S', positions: ['IF', 'OF'], jerseyNumber: 8,
  },
  {
    firstName: 'Robin', lastName: 'Choi', team: 1, throws: 'R', bats: 'R', positions: ['OF'], jerseyNumber: 17,
  },
  // Ghost Runners (2)
  {
    firstName: 'Casey', lastName: 'Jensen', team: 2, throws: 'R', bats: 'L', positions: ['P', 'OF'], jerseyNumber: 1,
  },
  {
    firstName: 'Riley', lastName: 'Okafor', team: 2, throws: 'L', bats: 'L', positions: ['IF'], jerseyNumber: 11,
  },
  {
    firstName: 'Drew', lastName: 'Patel', team: 2, throws: 'R', bats: 'R', positions: ['OF'], jerseyNumber: 4,
  },
  {
    firstName: 'Morgan', lastName: 'Silva', team: 2, throws: 'R', bats: 'R', positions: ['P', 'IF'], jerseyNumber: 16,
  },
  {
    firstName: 'Quinn', lastName: 'Beck', team: 2, throws: 'L', bats: 'R', positions: ['IF', 'OF'], jerseyNumber: 20,
  },
  // Foul Poles (3)
  {
    firstName: 'Hayden', lastName: 'Reyes', team: 3, throws: 'R', bats: 'R', positions: ['P'], jerseyNumber: 10,
  },
  {
    firstName: 'Reese', lastName: 'Wu', team: 3, throws: 'R', bats: 'S', positions: ['IF'], jerseyNumber: 15,
  },
  {
    firstName: 'Finley', lastName: 'Brooks', team: 3, throws: 'L', bats: 'L', positions: ['OF'], jerseyNumber: 6,
  },
  {
    firstName: 'Skyler', lastName: 'Hoffman', team: 3, throws: 'R', bats: 'R', positions: ['P', 'IF'], jerseyNumber: 19,
  },
  {
    firstName: 'Rowan', lastName: 'Cortez', team: 3, throws: 'R', bats: 'L', positions: ['OF'], jerseyNumber: 2,
  },
  // Free agents (teamless, flagged "looking for a team")
  {
    firstName: 'Avery', lastName: 'Sloan', team: null, lookingForTeam: true, throws: 'R', bats: 'R', positions: ['OF'], jerseyNumber: 44,
  },
  {
    firstName: 'Blake', lastName: 'Ferris', team: null, lookingForTeam: true, throws: 'L', bats: 'L', positions: ['P'], jerseyNumber: 31,
  },
  {
    firstName: 'Cameron', lastName: 'Diaz', team: null, lookingForTeam: true, throws: 'R', bats: 'S', positions: ['IF', 'OF'], jerseyNumber: 27,
  },
  {
    firstName: 'Dakota', lastName: 'Lane', team: null, lookingForTeam: true, throws: 'R', bats: 'R', positions: ['IF'], jerseyNumber: 50,
  },
  {
    firstName: 'Emerson', lastName: 'Fox', team: null, lookingForTeam: true, throws: 'L', bats: 'R', positions: ['OF', 'P'], jerseyNumber: 13,
  },
  // Registered but never flagged themselves (draft board's collapsed section)
  {
    firstName: 'Frankie', lastName: 'Marsh', team: null, lookingForTeam: false,
  },
  {
    firstName: 'Gray', lastName: 'Holt', team: null, lookingForTeam: false, throws: 'R', bats: 'R',
  },
  {
    firstName: 'Harper', lastName: 'Quill', team: null, lookingForTeam: false, bats: 'L', positions: ['OF'],
  },
];

const INTEREST_RESPONSES = [
  // interest, format, bringing, comment
  ['in', 'seasonal', 'crew', 'My whole backyard group is in. We have a name picked already.'],
  ['in', 'seasonal', 'few', ''],
  ['in', 'full_year', 'crew', 'One long season with playoffs would be incredible.'],
  ['in', 'seasonal', 'solo', 'Just moved to NoDa, looking for exactly this.'],
  ['in', 'whatever', 'few', ''],
  ['in', 'seasonal', 'crew', ''],
  ['in', 'summer', 'solo', 'Summer works best, I coach in the spring.'],
  ['in', 'seasonal', 'few', ''],
  ['in', 'full_year', 'solo', ''],
  ['in', 'whatever', 'crew', 'Saw the rulebook. Pegging being legal sold me.'],
  ['maybe', 'seasonal', 'few', 'Depends if games stay on Saturdays.'],
  ['maybe', 'summer', 'solo', ''],
  ['maybe', 'seasonal', 'solo', ''],
  ['maybe', 'whatever', 'few', 'Would watch first, then maybe join mid-season?'],
  ['maybe', 'full_year', 'crew', ''],
  ['maybe', 'seasonal', 'few', ''],
  ['maybe', 'summer', 'few', ''],
  ['maybe', 'seasonal', 'solo', 'How far from uptown are the fields?'],
  ['maybe', 'whatever', 'solo', ''],
  ['curious', 'whatever', 'solo', ''],
  ['curious', 'seasonal', 'solo', 'Mostly here for the stats pages honestly.'],
  ['curious', 'summer', 'few', ''],
  ['curious', 'whatever', 'solo', ''],
  ['curious', 'full_year', 'solo', ''],
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function demoEmail(p) {
  return `${p.firstName}.${p.lastName}`.toLowerCase() + DEMO_EMAIL_SUFFIX;
}

function saturdaysBetween(start, end) {
  const out = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    if (cursor.getUTCDay() === 6) out.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

// Three inning scores (0–4 runs each: mercy-safe) summing to a plausible total.
function randomInnings() {
  return [0, 0, 0].map(() => Math.floor(Math.random() * 5));
}

function sum(arr) {
  return arr.reduce((a, b) => a + b, 0);
}

// ── Cleanup: remove every prior demo artifact, leave real data alone ─────────

async function clearDemoData() {
  const demoUsers = await User.find({
    email: { $regex: `${DEMO_EMAIL_SUFFIX.replace('.', '\\.')}$` },
  }).select('_id');
  const demoIds = demoUsers.map((u) => u.id);

  const demoGames = await Game.find({ notes: DEMO_MARKER }).select('_id');
  const demoPolls = await Poll.find({ createdBy: { $in: demoIds } }).select('_id');

  const [
    pas, games, news, pollVotes, polls, spots, avail, jrs, interest, users,
  ] = await Promise.all([
    PlateAppearance.deleteMany({
      $or: [{ notes: DEMO_MARKER }, { game: { $in: demoGames.map((g) => g.id) } }],
    }),
    Game.deleteMany({ notes: DEMO_MARKER }),
    News.deleteMany({ author: { $in: demoIds } }),
    PollVote.deleteMany({ poll: { $in: demoPolls.map((p) => p.id) } }),
    Poll.deleteMany({ createdBy: { $in: demoIds } }),
    Spotlight.deleteMany({ createdBy: { $in: demoIds } }),
    PlayerAvailability.deleteMany({ player: { $in: demoIds } }),
    JoinRequest.deleteMany({ player: { $in: demoIds } }),
    InterestResponse.deleteMany({
      email: { $regex: `${DEMO_EMAIL_SUFFIX.replace('.', '\\.')}$` },
    }),
    User.deleteMany({ _id: { $in: demoIds } }),
  ]);

  const counts = [
    pas.deletedCount && `${pas.deletedCount} plate appearances`,
    games.deletedCount && `${games.deletedCount} games`,
    news.deletedCount && `${news.deletedCount} news posts`,
    polls.deletedCount && `${polls.deletedCount} polls (${pollVotes.deletedCount} votes)`,
    spots.deletedCount && `${spots.deletedCount} spotlights`,
    avail.deletedCount && `${avail.deletedCount} availability marks`,
    jrs.deletedCount && `${jrs.deletedCount} join requests`,
    interest.deletedCount && `${interest.deletedCount} interest responses`,
    users.deletedCount && `${users.deletedCount} users`,
  ].filter(Boolean);
  if (counts.length > 0) console.log(`Cleared prior demo data: ${counts.join(', ')}.`);
}

// ── Seeders ──────────────────────────────────────────────────────────────────

async function findOrCreateLeague() {
  let league = await League.findOne({ tier: 'Inaugural', isActive: true }).sort({ createdAt: 1 });
  if (!league) {
    league = await League.create({
      name: 'Carolina Wiffle League',
      description: 'The Carolina Wiffle League. Backyard rules, real standings.',
      tier: 'Inaugural',
      establishedYear: 2026,
    });
    console.log(`Created league: ${league.name}`);
  }
  if (!league.discordUrl) league.discordUrl = 'https://discord.gg/example';
  if (!league.instagramUrl) league.instagramUrl = 'https://instagram.com/example';
  await league.save();
  return league;
}

async function seedSeason(league) {
  // The 2027 preview only works if no OTHER season is active (an active
  // season suppresses the signup experience). Pre-launch there is no real
  // active season, so complete any strays loudly.
  const strays = await Season.find({
    league: league.id, status: 'active', name: { $ne: '2027 Season' },
  });
  await Promise.all(strays.map(async (stray) => {
    stray.set('status', 'completed');
    await stray.save();
    console.log(`NOTE: marked stray active season "${stray.name}" as completed so the 2027 preview works.`);
  }));

  let season = await Season.findOne({ league: league.id, name: '2027 Season' });
  if (!season) {
    season = new Season({ name: '2027 Season', league: league.id, year: 2027 });
  }
  season.startDate = new Date('2027-04-10T00:00:00.000Z');
  season.endDate = new Date('2027-07-31T00:00:00.000Z');
  season.candidateDates = saturdaysBetween(season.startDate, season.endDate);
  season.isActive = true;
  if (MIDSEASON) {
    season.status = 'active';
    season.registrationOpen = false;
    season.registrationDeadline = new Date('2027-03-01T00:00:00.000Z');
  } else {
    season.status = 'upcoming';
    season.registrationOpen = true;
    season.registrationDeadline = new Date('2027-03-01T00:00:00.000Z');
  }
  await season.save();
  console.log(`Season: ${season.name} (${season.status}${season.registrationOpen ? ', registration open' : ''}), ${season.candidateDates.length} candidate Saturdays.`);
  return season;
}

async function seedTeams(season) {
  const teams = await Promise.all(TEAM_DEFS.map(async (def) => {
    let team = await Team.findOne({ season: season.id, slug: def.slug });
    if (!team) team = new Team({ ...def, season: season.id });
    // Midseason: the season is underway, so every team has paid and been
    // approved (otherwise they'd be missing from public standings while
    // still having games). Launch mode keeps the mixed states to showcase
    // the admin approval/payment queue.
    team.entryFeePaid = MIDSEASON ? true : def.entryFeePaid;
    team.isApproved = MIDSEASON ? true : def.isApproved;
    team.isActive = true;
    await team.save();
    return team;
  }));
  console.log(`Teams: ${teams.map((t) => `${t.abbreviation}${t.entryFeePaid ? '' : ' (unpaid)'}${t.isApproved ? '' : ' (unapproved)'}`).join(', ')}.`);
  return teams;
}

async function seedUsers(teams) {
  const users = await Promise.all(DEMO_PLAYERS.map((p) => User.create({
    email: demoEmail(p),
    password: DEMO_PASSWORD,
    firstName: p.firstName,
    lastName: p.lastName,
    throws: p.throws,
    bats: p.bats,
    positions: p.positions || [],
    jerseyNumber: p.jerseyNumber,
    currentTeam: p.team === null ? null : teams[p.team].id,
    lookingForTeam: p.team === null ? !!p.lookingForTeam : false,
    acceptedTermsAt: new Date(),
    role: 'player',
  })));

  const admin = await User.create({
    email: `demo.commissioner${DEMO_EMAIL_SUFFIX}`,
    password: DEMO_PASSWORD,
    firstName: 'Demo',
    lastName: 'Commissioner',
    acceptedTermsAt: new Date(),
    role: 'admin',
  });

  // First player listed per team captains it.
  await Promise.all(teams.map(async (team, teamIdx) => {
    const captainDef = DEMO_PLAYERS.find((d) => d.team === teamIdx);
    const captain = users[DEMO_PLAYERS.indexOf(captainDef)];
    team.set('captain', captain.id);
    await team.save();
  }));

  console.log(`Users: ${users.length} players (${users.filter((u) => !u.currentTeam).length} teamless) + 1 demo admin.`);
  return { users, admin };
}

function userByName(users, firstName) {
  return users[DEMO_PLAYERS.findIndex((d) => d.firstName === firstName)];
}

async function seedJoinRequests(users, teams, admin) {
  const bombers = teams[0];
  const dingers = teams[1];

  await JoinRequest.create([
    // Two free agents asking to join the Bombers (captain decides).
    {
      player: userByName(users, 'Avery').id,
      team: bombers.id,
      initiatedBy: 'player',
      message: 'Saw you at the park in October — I can pitch and hit for contact.',
    },
    {
      player: userByName(users, 'Blake').id,
      team: bombers.id,
      initiatedBy: 'player',
      message: 'Lefty pitcher, played intramural softball for 3 years.',
    },
    // Teams courting free agents (the player decides).
    { player: userByName(users, 'Cameron').id, team: bombers.id, initiatedBy: 'team' },
    { player: userByName(users, 'Dakota').id, team: dingers.id, initiatedBy: 'team' },
    // History: one accepted (a now-rostered Bomber), one declined.
    {
      player: userByName(users, 'Pat').id,
      team: bombers.id,
      initiatedBy: 'team',
      status: 'accepted',
      decidedBy: userByName(users, 'Pat').id,
      decidedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    },
    {
      player: userByName(users, 'Emerson').id,
      team: dingers.id,
      initiatedBy: 'player',
      status: 'declined',
      decidedBy: admin.id,
      decidedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
  ]);
  console.log('Join requests: 2 pending requests, 2 pending invites, 1 accepted, 1 declined.');
}

async function seedAvailability(users, season) {
  const rostered = users.filter((u) => u.currentTeam);
  const docs = [];
  for (let i = 0; i < rostered.length; i += 1) {
    for (let d = 0; d < season.candidateDates.length; d += 1) {
      // ~60% answer each date; ~80% of answers are yes.
      if (Math.random() < 0.6) {
        docs.push({
          player: rostered[i].id,
          date: season.candidateDates[d],
          available: Math.random() < 0.8,
          respondedAt: new Date(),
        });
      }
    }
  }
  await PlayerAvailability.insertMany(docs);
  console.log(`Availability: ${docs.length} per-date answers across ${rostered.length} rostered players.`);
}

const MATCHUPS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];

async function seedGames(season, teams) {
  const meetups = season.candidateDates;
  const playedThrough = Math.floor(meetups.length / 2);
  const docs = [];
  for (let m = 0; m < meetups.length; m += 1) {
    const done = MIDSEASON && m < playedThrough;
    for (let slot = 0; slot < MATCHUPS.length; slot += 1) {
      const [awayIdx, homeIdx] = MATCHUPS[slot];
      const date = new Date(meetups[m]);
      date.setUTCHours(18 + slot); // 2pm ET onward, hourly
      const doc = {
        season: season.id,
        awayTeam: teams[awayIdx].id,
        homeTeam: teams[homeIdx].id,
        date,
        location: 'North NoDa Park',
        status: done ? 'final' : 'scheduled',
        notes: DEMO_MARKER,
        awayInnings: null,
        homeInnings: null,
      };
      if (done) {
        const away = randomInnings();
        let home = randomInnings();
        while (sum(home) === sum(away)) home = randomInnings();
        doc.awayScore = sum(away);
        doc.homeScore = sum(home);
        doc.awayInnings = away;
        doc.homeInnings = home;
      }
      docs.push(doc);
    }
  }
  const created = await Game.insertMany(docs.map(({ awayInnings, homeInnings, ...g }) => g));
  console.log(`Games: ${created.length} (${docs.filter((d) => d.status === 'final').length} final).`);
  // Return created games zipped with their inning plans for PA seeding.
  return created.map((game, i) => ({
    game,
    awayInnings: docs[i].awayInnings,
    homeInnings: docs[i].homeInnings,
  }));
}

// Build plate appearances exactly consistent with each final game's score:
// every run is a solo home run, every inning ends on three outs.
async function seedPlateAppearances(gamePlans, teams, users) {
  const rosterOf = (teamId) => users.filter((u) => String(u.currentTeam) === String(teamId));
  const docs = [];
  const outKinds = ['out', 'strikeout', 'out'];

  for (let g = 0; g < gamePlans.length; g += 1) {
    const { game, awayInnings, homeInnings } = gamePlans[g];
    if (!awayInnings) continue; // eslint-disable-line no-continue
    const awayRoster = rosterOf(game.awayTeam);
    const homeRoster = rosterOf(game.homeTeam);
    // eslint-disable-next-line no-continue
    if (awayRoster.length === 0 || homeRoster.length === 0) continue;
    let sequence = 0;
    let awayBatIdx = 0;
    let homeBatIdx = 0;

    for (let inning = 1; inning <= 3; inning += 1) {
      const halves = [
        {
          half: 'top', runs: awayInnings[inning - 1], batters: awayRoster, pitcher: homeRoster[0],
        },
        {
          half: 'bottom', runs: homeInnings[inning - 1], batters: homeRoster, pitcher: awayRoster[0],
        },
      ];
      for (let h = 0; h < halves.length; h += 1) {
        const side = halves[h];
        const events = [];
        for (let r = 0; r < side.runs; r += 1) events.push('home_run');
        for (let o = 0; o < 3; o += 1) events.push(outKinds[o % outKinds.length]);
        for (let e = 0; e < events.length; e += 1) {
          const isTop = side.half === 'top';
          const batIdx = isTop ? awayBatIdx : homeBatIdx;
          const batter = side.batters[batIdx % side.batters.length];
          if (isTop) awayBatIdx += 1; else homeBatIdx += 1;
          sequence += 1;
          const isHomer = events[e] === 'home_run';
          docs.push({
            game: game.id,
            inning,
            half: side.half,
            sequence,
            batter: batter.id,
            pitcher: side.pitcher.id,
            outcome: events[e],
            basesReached: isHomer ? 4 : 0,
            rbi: isHomer ? 1 : 0,
            runsScored: isHomer ? 1 : 0,
            notes: DEMO_MARKER,
          });
        }
      }
    }
  }
  if (docs.length > 0) {
    await PlateAppearance.insertMany(docs);
    console.log(`Plate appearances: ${docs.length} across final games (scores match exactly).`);
  }
}

async function seedNews(admin, season) {
  await News.create([
    {
      title: '2027 team signups are open',
      body: `The ${season.name} kicks off April 10 at North NoDa Park, and team registration is open NOW through March 1. Round up 3+ friends, pick a name, and register on the Teams page — $30 per team for the whole season. Flying solo? Flag yourself as a free agent on your profile and captains will find you.`,
      category: 'announcement',
      author: admin.id,
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Rulebook update: ghost runner clarification',
      body: 'Rule 7.3 now spells it out: a ghost runner advances exactly as many bases as the batter. No more arguing about it at second base, Dave.',
      category: 'rule_update',
      author: admin.id,
      publishedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Spring Saturdays locked in',
      body: 'Candidate game dates for 2027 are posted — every Saturday from April 10 through the end of July. Rostered players: mark your availability on your profile so captains can plan lineups.',
      category: 'schedule',
      author: admin.id,
      publishedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    },
  ]);
  console.log('News: 3 posts.');
}

async function seedPolls(users, admin) {
  const voters = users.filter((u) => u.currentTeam).slice(0, 12);

  const openPoll = await Poll.create({
    question: 'Which Saturday works best for a preseason draft day?',
    options: [{ label: 'March 13' }, { label: 'March 20' }, { label: 'March 27' }],
    createdBy: admin.id,
    isOpen: true,
  });
  const closedPoll = await Poll.create({
    question: 'Should mercy-rule games still play out the full 3 innings?',
    options: [{ label: 'Yes, play it out' }, { label: 'No, call it' }],
    createdBy: admin.id,
    isOpen: false,
  });

  const votes = [];
  for (let i = 0; i < voters.length; i += 1) {
    const poll = i % 3 === 0 ? closedPoll : openPoll;
    const option = poll.options[i % poll.options.length];
    votes.push({ poll: poll.id, voter: voters[i].id, optionId: option.id });
    option.votes += 1;
    poll.totalVotes += 1;
  }
  await PollVote.insertMany(votes);
  await openPoll.save();
  await closedPoll.save();
  console.log(`Polls: 1 open + 1 closed, ${votes.length} votes.`);
}

async function seedSpotlight(users, admin) {
  const star = userByName(users, 'Taylor');
  await Spotlight.create({
    player: star.id,
    blurb: 'Taylor Park has been running Saturday pickup sessions all winter and already has the nastiest riser in the league. Captains, good luck.',
    createdBy: admin.id,
    isActive: true,
  });
  console.log('Spotlight: 1 active.');
}

async function seedInterest() {
  const now = Date.now();
  const docs = INTEREST_RESPONSES.map(([interest, format, bringing, comment], i) => ({
    interest,
    format,
    bringing,
    comment,
    email: `fan${i + 1}${DEMO_EMAIL_SUFFIX}`,
    createdAt: new Date(now - i * 7 * 60 * 60 * 1000), // spread over the past week
  }));
  await InterestResponse.insertMany(docs);
  console.log(`Interest survey: ${docs.length} responses.`);
}

// ── Run ──────────────────────────────────────────────────────────────────────

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI not set in server/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    console.log(`Seeding DEMO data in ${MIDSEASON ? 'MIDSEASON' : 'LAUNCH (preseason)'} mode…\n`);
    await clearDemoData();

    const league = await findOrCreateLeague();
    const season = await seedSeason(league);
    const teams = await seedTeams(season);
    const { users, admin } = await seedUsers(teams);
    await seedJoinRequests(users, teams, admin);
    await seedAvailability(users, season);
    const gamePlans = await seedGames(season, teams);
    if (MIDSEASON) await seedPlateAppearances(gamePlans, teams, users);
    await seedNews(admin, season);
    await seedPolls(users, admin);
    await seedSpotlight(users, admin);
    await seedInterest();

    console.log('\n──────────────────────────────────────────────────');
    console.log('Demo seed complete. Tour guide:');
    console.log('\nLog in as (password for all: demo1234):');
    console.log(`  Admin           demo.commissioner${DEMO_EMAIL_SUFFIX}`);
    console.log(`  Captain (BB)    alex.rivera${DEMO_EMAIL_SUFFIX}   → /my-team: requests + invites`);
    console.log(`  Invited agent   cameron.diaz${DEMO_EMAIL_SUFFIX}  → /profile: pending invite`);
    console.log('\nAdmin tour:   /admin  /admin/draft  /admin/interest  /admin/seasons  /admin/teams  /admin/games');
    console.log('Public tour:  /  /join-the-league  /interest  /teams  /news  /polls');
    if (MIDSEASON) {
      console.log('Midseason:    /standings  /stats  and any final game for box score + play log');
    } else {
      console.log('Note: /schedule, /standings, /stats stay empty until the season is active —');
      console.log('      run `npm run seed-demo-midseason` to preview those too.');
    }
    console.log('──────────────────────────────────────────────────');
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

run();
