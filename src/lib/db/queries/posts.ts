import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../index.js";
import { posts, feedFollows } from "../schema.js";

export async function createPost(post: {
  title: string;
  url: string;
  description: string | null;
  publishedAt: Date | null;
  feedId: string;
}) {
  const [result] = await db
    .insert(posts)
    .values(post)
    .onConflictDoNothing({ target: posts.url })
    .returning();
  return result;
}

export async function getPostsForUser(userId: string, limit: number) {
  return db
    .select({
      id: posts.id,
      title: posts.title,
      url: posts.url,
      description: posts.description,
      publishedAt: posts.publishedAt,
      feedId: posts.feedId,
    })
    .from(posts)
    .where(
      inArray(
        posts.feedId,
        db
          .select({ feedId: feedFollows.feedId })
          .from(feedFollows)
          .where(eq(feedFollows.userId, userId))
      )
    )
    .orderBy(desc(posts.publishedAt))
    .limit(limit);
}
