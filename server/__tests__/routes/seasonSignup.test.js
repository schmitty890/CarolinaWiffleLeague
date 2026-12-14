import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import seasonsRouter from '../../routes/seasons.js';
import teamsRouter from '../../routes/teams.js';
import League from '../../models/League.js';
import Season from '../../models/Season.js';
import Team from '../../models/Team.js';
import User from '../../models/User.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const app = express();
app.use(express.json());
app.use('/api/seasons', seasonsRouter);
app.use('/api/teams', teamsRouter);

async function makeLeague() {
  return League.create({ name: 'Carolina Wiffle League', tier: 'Inaugural' });
}

async function makeUser(overrides = {}) {
  const user = await User.create({
    email: `player-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
    password: 'password123',
    firstName: 'Test',
    lastName: 'Player',
    ...overrides,
  });
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
  return { user, token };
}

const FUTURE = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000);

describe('GET /api/seasons/signup', () => {
  it('returns null when no seasons exist', async () => {
    const res = await request(app).get('/api/seasons/signup').expect(200);
    expect(res.body.season).toBeNull();
  });

  it('returns the registration-open upcoming season', async () => {
    const league = await makeLeague();
    await Season.create({
      name: '2027 Season',
      league: league.id,
      year: 2027,
      status: 'upcoming',
      registrationOpen: true,
      registrationDeadline: FUTURE,
    });
    const res = await request(app).get('/api/seasons/signup').expect(200);
    expect(res.body.season).not.toBeNull();
    expect(res.body.season.name).toBe('2027 Season');
    expect(res.body.season.registrationOpen).toBe(true);
    expect(res.body.season.registrationDeadline).toBeTruthy();
  });

  it('returns null for an upcoming season whose registration is not open', async () => {
    const league = await makeLeague();
    await Season.create({
      name: '2027 Season', league: league.id, year: 2027, status: 'upcoming',
    });
    const res = await request(app).get('/api/seasons/signup').expect(200);
    expect(res.body.season).toBeNull();
  });

  it('returns null while a season is actively being played', async () => {
    const league = await makeLeague();
    await Season.create({
      name: '2027 Season', league: league.id, year: 2027, status: 'active',
    });
    const res = await request(app).get('/api/seasons/signup').expect(200);
    expect(res.body.season).toBeNull();
  });
});

describe('POST /api/teams during preseason registration', () => {
  it('creates a team in a registration-open upcoming season', async () => {
    const league = await makeLeague();
    const season = await Season.create({
      name: '2027 Season',
      league: league.id,
      year: 2027,
      status: 'upcoming',
      registrationOpen: true,
      registrationDeadline: FUTURE,
    });
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${token}`)
      .field('teamName', 'Backyard Bombers')
      .field('abbreviation', 'BB')
      .expect(201);
    expect(res.body.team.name).toBe('Backyard Bombers');
    expect(String(res.body.team.season.id)).toBe(String(season.id));
  });

  it('rejects team creation after the registration deadline', async () => {
    const league = await makeLeague();
    await Season.create({
      name: '2027 Season',
      league: league.id,
      year: 2027,
      status: 'upcoming',
      registrationOpen: true,
      registrationDeadline: PAST,
    });
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${token}`)
      .field('teamName', 'Late Arrivals')
      .field('abbreviation', 'LA')
      .expect(400);
    expect(res.body.error).toMatch(/closed/i);
  });

  it('rejects team creation when no season is open at all', async () => {
    await makeLeague();
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${token}`)
      .field('teamName', 'No Season Yet')
      .field('abbreviation', 'NSY')
      .expect(400);
    expect(res.body.error).toMatch(/no season/i);
  });
});

describe('POST /api/teams/:slug/join-requests during preseason', () => {
  async function seedTeam(deadline) {
    const league = await makeLeague();
    const season = await Season.create({
      name: '2027 Season',
      league: league.id,
      year: 2027,
      status: 'upcoming',
      registrationOpen: true,
      registrationDeadline: deadline,
    });
    const { user: captain } = await makeUser();
    const team = await Team.create({
      name: 'Backyard Bombers',
      abbreviation: 'BB',
      season: season.id,
      captain: captain.id,
      isApproved: true,
    });
    return team;
  }

  it('accepts a join request before the deadline', async () => {
    const team = await seedTeam(FUTURE);
    const { token } = await makeUser();
    await request(app)
      .post(`/api/teams/${team.slug}/join-requests`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Put me in, coach' })
      .expect(201);
  });

  it('rejects a join request after the deadline', async () => {
    const team = await seedTeam(PAST);
    const { token } = await makeUser();
    const res = await request(app)
      .post(`/api/teams/${team.slug}/join-requests`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(400);
    expect(res.body.error).toMatch(/closed/i);
  });
});

describe('GET /api/teams listing during preseason', () => {
  it('lists approved, paid teams from the signup season when no active season exists', async () => {
    const league = await makeLeague();
    const season = await Season.create({
      name: '2027 Season',
      league: league.id,
      year: 2027,
      status: 'upcoming',
      registrationOpen: true,
    });
    await Team.create({
      name: 'Backyard Bombers',
      abbreviation: 'BB',
      season: season.id,
      isApproved: true,
      entryFeePaid: true,
    });
    const res = await request(app).get('/api/teams').expect(200);
    expect(res.body.teams).toHaveLength(1);
    expect(res.body.teams[0].name).toBe('Backyard Bombers');
  });
});
