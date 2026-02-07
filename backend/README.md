# Backend API

A Node.js backend API built with Express.js, PostgreSQL, Prisma, and Supabase.

## Features

- 🚀 Express.js REST API
- 🗄️ PostgreSQL database with Prisma ORM
- ⚡ Redis caching (optional)
- 🔐 Supabase integration ready
- 📦 Modular project structure
- ✅ Input validation
- 🛡️ Security middleware (Helmet, CORS)
- 📝 Request logging (Morgan)
- 🎯 Error handling

## Project Structure

```
backend/
├── prisma/
│   └── schema.prisma          # Prisma schema definition
├── src/
│   ├── controllers/           # Request handlers
│   ├── db/                    # Database connection
│   ├── middlewares/           # Express middlewares
│   ├── models/                # Data models
│   ├── routes/                # API routes
│   ├── utils/                 # Utility functions
│   ├── app.js                 # Express app configuration
│   ├── constants.js           # Application constants
│   └── index.js               # Entry point
├── .env                       # Environment variables (create from .env.example)
├── .env.example               # Environment variables template
├── .gitignore                 # Git ignore rules
└── package.json               # Dependencies and scripts
```

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Update the `.env` file with your database connection string and optional Redis URL:

```env
DATABASE_URL="postgresql://user:password@host:port/database?schema=public"

# Optional: Redis for caching (leave empty to disable)
REDIS_URL=redis://localhost:6379
CACHE_TTL_SECONDS=300
```

For Supabase, you can get your connection string from the Supabase dashboard:
- Go to Project Settings > Database
- Copy the connection string under "Connection string" (URI format)

### 3. Set Up Database

Generate Prisma Client:

```bash
npm run prisma:generate
```

Run migrations:

```bash
npm run prisma:migrate
```

Or push schema to database (for development):

```bash
npm run prisma:push
```

### 4. Start Development Server

```bash
npm run dev
```

The server will start on `http://localhost:3000` (or the port specified in your `.env` file).

## Available Scripts

- `npm run dev` - Start development server with auto-reload
- `npm start` - Start production server
- `npm run prisma:generate` - Generate Prisma Client
- `npm run prisma:migrate` - Run database migrations
- `npm run prisma:push` - Push schema changes to database
- `npm run prisma:studio` - Open Prisma Studio (database GUI)

## API Endpoints

### Health Check
- `GET /health` - Server health status (includes `redis`: `connected` | `disabled` | `disconnected`)

### Users
- `GET /api/v1/users` - Get all users
- `GET /api/v1/users/:id` - Get user by ID
- `POST /api/v1/users` - Create a new user
- `PUT /api/v1/users/:id` - Update a user
- `DELETE /api/v1/users/:id` - Delete a user

## Supabase Setup

1. Create a project on [Supabase](https://supabase.com)
2. Get your database connection string from Project Settings > Database
3. Update `DATABASE_URL` in your `.env` file
4. Optionally add Supabase API keys if you plan to use Supabase features:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

## Redis (optional)

Redis is used for response caching (e.g. `GET /api/v1/users/:id`). To enable:

1. Install and run Redis locally or use a hosted service (e.g. Upstash, Redis Cloud).
2. Set `REDIS_URL` in `.env` (e.g. `redis://localhost:6379`).
3. Optionally set `CACHE_TTL_SECONDS` (default: 300).

If `REDIS_URL` is not set, the app runs without Redis and all cache helpers no-op.

## Development

The project uses ES modules (`"type": "module"` in `package.json`), so use `import/export` syntax instead of `require/module.exports`.

## License

ISC
