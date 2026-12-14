import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import mongoose from 'mongoose';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { setIo } from './lib/socket.js';
import stringsRouter from './routes/strings.js';
import authRouter from './routes/auth.js';
import adminPlayersRouter from './routes/admin/players.js';
import adminLeaguesRouter from './routes/admin/leagues.js';
import adminSeasonsRouter from './routes/admin/seasons.js';
import adminTeamsRouter from './routes/admin/teams.js';
import adminStatsRouter from './routes/admin/stats.js';
import adminGamesRouter from './routes/admin/games.js';
import adminPlateAppearancesRouter from './routes/admin/plateAppearances.js';
import adminNewsRouter from './routes/admin/news.js';
import adminJoinRequestsRouter from './routes/admin/joinRequests.js';
import adminAnnouncementsRouter from './routes/admin/announcements.js';
import interestRouter from './routes/interest.js';
import adminInterestRouter from './routes/admin/interest.js';
import joinRequestsRouter from './routes/joinRequests.js';
import leaguesRouter from './routes/leagues.js';
import seasonsRouter from './routes/seasons.js';
import teamsRouter from './routes/teams.js';
import usersRouter from './routes/users.js';
import gamesRouter from './routes/games.js';
import newsRouter from './routes/news.js';
import statsRouter from './routes/stats.js';
import pollsRouter from './routes/polls.js';
import adminPollsRouter from './routes/admin/polls.js';
import calendarRouter from './routes/calendar.js';
import spotlightsRouter from './routes/spotlights.js';
import adminSpotlightsRouter from './routes/admin/spotlights.js';
import { swaggerUi, specs } from './swagger.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// MongoDB Connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB Atlas');
    // One-shot backfill: any Team doc predating the isApproved gate should
    // be treated as already approved so they stay visible on public pages.
    // Idempotent — once backfilled, this is a no-op on future boots.
    try {
      // Lazy import to avoid circular import ordering issues at boot.
      const { default: Team } = await import('./models/Team.js');
      const result = await Team.updateMany(
        { isApproved: { $exists: false } },
        { $set: { isApproved: true } },
      );
      if (result.modifiedCount > 0) {
        console.log(`[migration] Set isApproved=true on ${result.modifiedCount} legacy teams.`);
      }
    } catch (err) {
      console.error('[migration] isApproved backfill failed:', err.message);
    }
  })
  .catch((err) => console.error('MongoDB connection error:', err));

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/leagues', leaguesRouter);
app.use('/api/seasons', seasonsRouter);
app.use('/api/teams', teamsRouter);
app.use('/api/users', usersRouter);
app.use('/api/games', gamesRouter);
app.use('/api/news', newsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/polls', pollsRouter);
app.use('/api/spotlights', spotlightsRouter);
app.use('/api', calendarRouter);
app.use('/api/admin/players', adminPlayersRouter);
app.use('/api/admin/leagues', adminLeaguesRouter);
app.use('/api/admin/seasons', adminSeasonsRouter);
app.use('/api/admin/teams', adminTeamsRouter);
app.use('/api/admin/stats', adminStatsRouter);
app.use('/api/admin/games', adminGamesRouter);
app.use('/api/admin', adminPlateAppearancesRouter);
app.use('/api/admin/news', adminNewsRouter);
app.use('/api/admin/polls', adminPollsRouter);
app.use('/api/admin/spotlights', adminSpotlightsRouter);
app.use('/api/admin/join-requests', adminJoinRequestsRouter);
app.use('/api/admin/announcements', adminAnnouncementsRouter);
app.use('/api/interest', interestRouter);
app.use('/api/admin/interest', adminInterestRouter);
app.use('/api', joinRequestsRouter);
app.use('/api/strings', stringsRouter);

// HTTP + socket.io server
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*' },
});
setIo(io);

io.on('connection', (socket) => {
  socket.on('subscribe:game', ({ gameId }) => {
    if (gameId) socket.join(`game:${gameId}`);
  });
  socket.on('unsubscribe:game', ({ gameId }) => {
    if (gameId) socket.leave(`game:${gameId}`);
  });
  socket.on('subscribe:live', () => socket.join('live-games'));
  socket.on('unsubscribe:live', () => socket.leave('live-games'));
});

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
