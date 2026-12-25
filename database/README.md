# Local PostgreSQL

The repository includes a self-hosted local PostgreSQL 17 service using Docker Compose. It has no hosting fee and binds only to localhost.

1. Copy `.env.example` to `.env`.
2. Change `POSTGRES_PASSWORD` and keep the same password in `DATABASE_URL`.
3. Run `npm run db:up`.
4. Run `npm run db:setup`.
5. Run `npm run dev:server` in another terminal.
6. Check `http://127.0.0.1:3001/api/health` and `http://127.0.0.1:3001/api/fighters`.

This is a local development database, not a hosted production database. Do not expose this API publicly as-is: account authentication, authorization, rate limiting, backups and production secrets management are not implemented yet.
