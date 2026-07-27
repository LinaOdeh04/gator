# Gator 🐊

Gator is a multi-user RSS feed aggregator CLI built with TypeScript, Node.js,
PostgreSQL, and Drizzle ORM. It lets you add RSS feeds, follow/unfollow feeds
added by other local users, and browse aggregated posts right from the
terminal.

## Requirements

Before running Gator, make sure you have the following installed:

- **Node.js** v22.15.0 or later (use [nvm](https://github.com/nvm-sh/nvm) —
  run `nvm use` in the project root)
- **PostgreSQL** v16 or later
- **npm** (comes with Node.js)

## Installation

1. Clone this repository:
```bash
   git clone https://github.com/LinaOdeh04/gator.git
   cd gator
```
2. Install dependencies:
```bash
   npm install
```

## Configuration

Gator uses a config file at `~/.gatorconfig.json` to store your database
connection string and the currently logged-in user.

Create it manually:
```bash
cat << 'EOF2' > ~/.gatorconfig.json
{
  "db_url": "postgres://postgres:postgres@localhost:5432/gator?sslmode=disable"
}
EOF2
```

Then run the database migrations:
```bash
npm run migrate
```

## Running Gator

Gator is run with:
```bash
npm run start <command> [args...]
```

### Available commands

| Command | Description |
|---|---|
| `register <name>` | Create a new user and log in as them |
| `login <name>` | Log in as an existing user |
| `users` | List all registered users |
| `reset` | Delete all users (and their feeds/follows) |
| `addfeed <name> <url>` | Add a new RSS feed and follow it |
| `feeds` | List all feeds added by any user |
| `follow <url>` | Follow an existing feed |
| `unfollow <url>` | Unfollow a feed |
| `following` | List feeds you're currently following |
| `agg <time_between_reqs>` | Start the long-running aggregator (e.g. `agg 1m`) |
| `browse [limit]` | View your latest posts (default limit: 2) |

### Example workflow

```bash
npm run start register lina
npm run start addfeed "Hacker News" "https://news.ycombinator.com/rss"
npm run start agg 1m
```

In another terminal, once some posts have been collected:
```bash
npm run start browse 5
```
