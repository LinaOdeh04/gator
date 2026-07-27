import { readConfig, setUser } from "./config.js";
import {
  createUser,
  getUserByName,
  deleteAllUsers,
  getUsers,
} from "./lib/db/queries/users.js";
import {
  createFeed,
  getFeeds,
  getFeedByUrl,
} from "./lib/db/queries/feeds.js";
import {
  createFeedFollow,
  getFeedFollowsForUser,
  deleteFeedFollow,
} from "./lib/db/queries/feed_follows.js";
import { parseDuration, scrapeFeeds } from "./lib/scraper.js";
import { getPostsForUser } from "./lib/db/queries/posts.js";
import type { Feed, User } from "./lib/db/schema.js";

export type CommandHandler = (
  cmdName: string,
  ...args: string[]
) => Promise<void>;

export type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

export type CommandsRegistry = Record<string, CommandHandler>;

export function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]) => {
    const cfg = readConfig();
    if (!cfg.currentUserName) {
      throw new Error("No current user is logged in");
    }
    const user = await getUserByName(cfg.currentUserName);
    if (!user) {
      throw new Error(`User ${cfg.currentUserName} does not exist`);
    }
    await handler(cmdName, user, ...args);
  };
}

export async function handlerLogin(cmdName: string, ...args: string[]) {
  if (args.length === 0) {
    throw new Error(`Usage: ${cmdName} <username>`);
  }
  const username = args[0];

  const user = await getUserByName(username);
  if (!user) {
    throw new Error(`User ${username} does not exist`);
  }

  const cfg = readConfig();
  setUser(cfg, username);
  console.log(`User has been set to: ${username}`);
}

export async function handlerRegister(cmdName: string, ...args: string[]) {
  if (args.length === 0) {
    throw new Error(`Usage: ${cmdName} <name>`);
  }
  const name = args[0];

  const existing = await getUserByName(name);
  if (existing) {
    throw new Error(`User ${name} already exists`);
  }

  const user = await createUser(name);

  const cfg = readConfig();
  setUser(cfg, name);

  console.log(`User ${name} was created`);
  console.log(user);
}

export async function handlerReset(cmdName: string, ...args: string[]) {
  await deleteAllUsers();
  console.log("Database has been reset successfully");
}

export async function handlerUsers(cmdName: string, ...args: string[]) {
  const cfg = readConfig();
  const users = await getUsers();

  for (const user of users) {
    if (user.name === cfg.currentUserName) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}

export async function handlerAgg(cmdName: string, ...args: string[]) {
  if (args.length < 1) {
    throw new Error(`Usage: ${cmdName} <time_between_reqs>`);
  }
  const timeBetweenRequests = parseDuration(args[0]);
  console.log(`Collecting feeds every ${args[0]}`);

  scrapeFeeds().catch(handleError);

  const interval = setInterval(() => {
    scrapeFeeds().catch(handleError);
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

function handleError(err: unknown) {
  if (err instanceof Error) {
    console.error(err.message);
  } else {
    console.error(err);
  }
}

export function printFeed(feed: Feed, user: User) {
  console.log(`* ID:            ${feed.id}`);
  console.log(`* Created:       ${feed.createdAt}`);
  console.log(`* Updated:       ${feed.updatedAt}`);
  console.log(`* Name:          ${feed.name}`);
  console.log(`* URL:           ${feed.url}`);
  console.log(`* User:          ${user.name}`);
}

export async function handlerAddFeed(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  if (args.length < 2) {
    throw new Error(`Usage: ${cmdName} <name> <url>`);
  }
  const [name, url] = args;

  const feed = await createFeed(name, url, user.id);

  console.log("Feed created successfully:");
  printFeed(feed, user);

  const follow = await createFeedFollow(user.id, feed.id);
  console.log(
    `Feed "${follow.feedName}" is now being followed by "${follow.userName}"`
  );
}

export async function handlerFeeds(cmdName: string, ...args: string[]) {
  const feeds = await getFeeds();
  for (const feed of feeds) {
    console.log(`* ${feed.name} (${feed.url}) - by ${feed.userName}`);
  }
}

export async function handlerFollow(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  if (args.length < 1) {
    throw new Error(`Usage: ${cmdName} <url>`);
  }
  const [url] = args;

  const feed = await getFeedByUrl(url);
  if (!feed) {
    throw new Error(`Feed with url ${url} does not exist`);
  }

  const follow = await createFeedFollow(user.id, feed.id);
  console.log(
    `Feed "${follow.feedName}" is now being followed by "${follow.userName}"`
  );
}

export async function handlerFollowing(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  const follows = await getFeedFollowsForUser(user.id);

  for (const follow of follows) {
    console.log(`* ${follow.feedName}`);
  }
}

export async function handlerUnfollow(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  if (args.length < 1) {
    throw new Error(`Usage: ${cmdName} <url>`);
  }
  const [url] = args;

  await deleteFeedFollow(user.id, url);
  console.log(`Unfollowed feed at ${url}`);
}

export async function handlerBrowse(
  cmdName: string,
  user: User,
  ...args: string[]
) {
  let limit = 2;
  if (args.length > 0) {
    const parsed = parseInt(args[0], 10);
    if (!isNaN(parsed)) {
      limit = parsed;
    }
  }

  const posts = await getPostsForUser(user.id, limit);

  for (const post of posts) {
    console.log(`* ${post.title}`);
    console.log(`  ${post.url}`);
    if (post.publishedAt) {
      console.log(`  Published: ${post.publishedAt}`);
    }
    if (post.description) {
      console.log(`  ${post.description}`);
    }
    console.log("");
  }
}

export function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
) {
  registry[cmdName] = handler;
}

export async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
) {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`Unknown command: ${cmdName}`);
  }
  await handler(cmdName, ...args);
}
