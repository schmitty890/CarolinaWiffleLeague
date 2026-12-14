import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import teamsRouter from '../../routes/teams.js';
import joinRequestsRouter from '../../routes/joinRequests.js';
import League from '../../models/League.js';
import Season from '../../models/Season.js';
import Team from '../../models/Team.js';
import User from '../../models/User.js';
import JoinRequest from '../../models/JoinRequest.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const app = express();
app.use(express.json());
app.use('/api/teams', teamsRouter);
app.use('/api', joinRequestsRouter);

const FUTURE = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000);

async function makeUser(overrides = {}) {
  const user = await User.create({
    email: `p-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
    password: 'password123',
    firstName: 'Test',
    lastName: 'Player',
    ...overrides,
  });
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
  return { user, token };
}

// League + registration-open season + a team with a captain.
async function seed({ deadline = FUTURE } = {}) {
  const league = await League.create({ name: 'CWL', tier: 'Inaugural' });
  const season = await Season.create({
    name: '2027 Season',
    league: league.id,
    year: 2027,
    status: 'upcoming',
    registrationOpen: true,
    registrationDeadline: deadline,
  });
  const captain = await makeUser();
  const team = await Team.create({
    name: 'Backyard Bombers',
    abbreviation: 'BB',
    season: season.id,
    captain: captain.user.id,
    isApproved: true,
  });
  await User.findByIdAndUpdate(captain.user.id, { currentTeam: team.id });
  return { season, captain, team };
}

describe('POST /api/teams/:slug/invites', () => {
  it('lets the captain invite a free agent (team-initiated request)', async () => {
    const { captain, team } = await seed();
    const freeAgent = await makeUser({ lookingForTeam: true });
    const res = await request(app)
      .post(`/api/teams/${team.slug}/invites`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ playerId: freeAgent.user.id })
      .expect(201);
    expect(res.body.joinRequest.initiatedBy).toBe('team');
    expect(res.body.joinRequest.status).toBe('pending');
  });

  it('rejects inviting a player who is already on a team', async () => {
    const { captain, team } = await seed();
    const rostered = await makeUser({ currentTeam: team.id });
    const res = await request(app)
      .post(`/api/teams/${team.slug}/invites`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ playerId: rostered.user.id })
      .expect(400);
    expect(res.body.error).toMatch(/already on a team/i);
  });

  it('rejects invites after the registration deadline', async () => {
    const { captain, team } = await seed({ deadline: PAST });
    const freeAgent = await makeUser();
    const res = await request(app)
      .post(`/api/teams/${team.slug}/invites`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ playerId: freeAgent.user.id })
      .expect(400);
    expect(res.body.error).toMatch(/closed/i);
  });

  it('refuses non-captains', async () => {
    const { team } = await seed();
    const rando = await makeUser();
    const freeAgent = await makeUser();
    await request(app)
      .post(`/api/teams/${team.slug}/invites`)
      .set('Authorization', `Bearer ${rando.token}`)
      .send({ playerId: freeAgent.user.id })
      .expect(403);
  });
});

describe('PATCH /api/join-requests/:id (consent by direction)', () => {
  it('lets the invited player accept a team invite, placing them and clearing other requests', async () => {
    const { captain, team, season } = await seed();
    const otherTeam = await Team.create({
      name: 'Plastic Heat',
      abbreviation: 'PH',
      season: season.id,
      isApproved: true,
    });
    const freeAgent = await makeUser({ lookingForTeam: true });
    const invite = await JoinRequest.create({
      player: freeAgent.user.id, team: team.id, initiatedBy: 'team',
    });
    const otherRequest = await JoinRequest.create({
      player: freeAgent.user.id, team: otherTeam.id, initiatedBy: 'player',
    });

    const res = await request(app)
      .patch(`/api/join-requests/${invite.id}`)
      .set('Authorization', `Bearer ${freeAgent.token}`)
      .send({ status: 'accepted' })
      .expect(200);
    expect(res.body.joinRequest.status).toBe('accepted');

    const placed = await User.findById(freeAgent.user.id);
    expect(String(placed.currentTeam)).toBe(String(team.id));
    expect(placed.lookingForTeam).toBe(false);

    const stale = await JoinRequest.findById(otherRequest.id);
    expect(stale.status).toBe('declined');
    expect(captain.user.id).toBeTruthy();
  });

  it('blocks the captain from accepting their own invite on the player’s behalf', async () => {
    const { captain, team } = await seed();
    const freeAgent = await makeUser();
    const invite = await JoinRequest.create({
      player: freeAgent.user.id, team: team.id, initiatedBy: 'team',
    });
    await request(app)
      .patch(`/api/join-requests/${invite.id}`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ status: 'accepted' })
      .expect(403);
  });

  it('lets the captain cancel (decline) their own pending invite', async () => {
    const { captain, team } = await seed();
    const freeAgent = await makeUser();
    const invite = await JoinRequest.create({
      player: freeAgent.user.id, team: team.id, initiatedBy: 'team',
    });
    const res = await request(app)
      .patch(`/api/join-requests/${invite.id}`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ status: 'declined' })
      .expect(200);
    expect(res.body.joinRequest.status).toBe('declined');
  });

  it('still lets only captain/admin decide player-initiated requests', async () => {
    const { captain, team } = await seed();
    const applicant = await makeUser();
    const jr = await JoinRequest.create({
      player: applicant.user.id, team: team.id, initiatedBy: 'player',
    });
    // The applicant cannot accept their own request…
    await request(app)
      .patch(`/api/join-requests/${jr.id}`)
      .set('Authorization', `Bearer ${applicant.token}`)
      .send({ status: 'accepted' })
      .expect(403);
    // …but the captain can.
    await request(app)
      .patch(`/api/join-requests/${jr.id}`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ status: 'accepted' })
      .expect(200);
  });

  it('blocks accepting when the player already landed on a team', async () => {
    const { captain, team, season } = await seed();
    const otherTeam = await Team.create({
      name: 'Plastic Heat', abbreviation: 'PH', season: season.id, isApproved: true,
    });
    const applicant = await makeUser({ currentTeam: otherTeam.id });
    const jr = await JoinRequest.create({
      player: applicant.user.id, team: team.id, initiatedBy: 'player',
    });
    const res = await request(app)
      .patch(`/api/join-requests/${jr.id}`)
      .set('Authorization', `Bearer ${captain.token}`)
      .send({ status: 'accepted' })
      .expect(400);
    expect(res.body.error).toMatch(/already on a team/i);
  });
});
