import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import interestRouter from '../../routes/interest.js';
import adminInterestRouter from '../../routes/admin/interest.js';
import InterestResponse from '../../models/InterestResponse.js';
import User from '../../models/User.js';
// Side-effect import: the auth middleware populates `currentTeam`, which
// requires the Team schema to be registered with mongoose.
import '../../models/Team.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const app = express();
app.use(express.json());
app.use('/api/interest', interestRouter);
app.use('/api/admin/interest', adminInterestRouter);

async function makeUser(overrides = {}) {
  const user = await User.create({
    email: `p-${Date.now()}-${Math.random().toString(36).slice(2)}@test.com`,
    password: 'password123',
    ...overrides,
  });
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
  return { user, token };
}

describe('POST /api/interest', () => {
  it('stores a valid response', async () => {
    await request(app)
      .post('/api/interest')
      .send({
        interest: 'in', format: 'seasonal', bringing: 'crew', comment: 'Let’s go', email: 'Fan@Example.com',
      })
      .expect(201);
    const rows = await InterestResponse.find();
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe('fan@example.com');
  });

  it('accepts but discards honeypot submissions', async () => {
    await request(app)
      .post('/api/interest')
      .send({
        interest: 'in', format: 'seasonal', bringing: 'crew', website: 'spam.biz',
      })
      .expect(200);
    expect(await InterestResponse.countDocuments()).toBe(0);
  });

  it('rejects invalid enum values', async () => {
    await request(app)
      .post('/api/interest')
      .send({ interest: 'kinda', format: 'seasonal', bringing: 'crew' })
      .expect(400);
  });
});

describe('GET /api/admin/interest', () => {
  it('requires an admin', async () => {
    const player = await makeUser();
    await request(app)
      .get('/api/admin/interest')
      .set('Authorization', `Bearer ${player.token}`)
      .expect(403);
  });

  it('returns tallies, deduped emails, and responses', async () => {
    const admin = await makeUser({ role: 'admin' });
    await InterestResponse.create([
      {
        interest: 'in', format: 'seasonal', bringing: 'crew', email: 'a@x.com',
      },
      {
        interest: 'in', format: 'full_year', bringing: 'solo', email: 'a@x.com',
      },
      { interest: 'maybe', format: 'seasonal', bringing: 'few' },
    ]);
    const res = await request(app)
      .get('/api/admin/interest')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(res.body.total).toBe(3);
    expect(res.body.tallies.interest).toEqual({ in: 2, maybe: 1, curious: 0 });
    expect(res.body.tallies.format.seasonal).toBe(2);
    expect(res.body.emails).toEqual(['a@x.com']);
    expect(res.body.responses).toHaveLength(3);
  });
});
