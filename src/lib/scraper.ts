import { getNextFeedToFetch, markFeedFetched } from "./db/queries/feeds.js";
import { createPost } from "./db/queries/posts.js";
import { fetchFeed } from "./rss/index.js";

export function parseDuration(durationStr: string): number {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if (!match) {
    throw new Error(`Invalid duration: ${durationStr}`);
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case "ms":
      return value;
    case "s":
      return value * 1000;
    case "m":
      return value * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    default:
      throw new Error(`Invalid duration unit: ${unit}`);
  }
}

function parsePublishedAt(pubDate: string): Date | null {
  const parsed = new Date(pubDate);
  if (isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

export async function scrapeFeeds() {
  const feed = await getNextFeedToFetch();
  if (!feed) {
    console.log("No feeds to fetch");
    return;
  }

  console.log(`Fetching feed: ${feed.name}`);
  await markFeedFetched(feed.id);

  const rssFeed = await fetchFeed(feed.url);
  for (const item of rssFeed.channel.item) {
    const post = await createPost({
      title: item.title,
      url: item.link,
      description: item.description ?? null,
      publishedAt: parsePublishedAt(item.pubDate),
      feedId: feed.id,
    });
    if (post) {
      console.log(`* Saved: ${post.title}`);
    }
  }
}
