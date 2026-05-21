import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { reddit } from '@devvit/web/server';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  const input = await c.req.json<OnAppInstallRequest>();

  console.log('App installed to subreddit: r/' + input.subreddit?.name);

  return c.json<TriggerResponse>({ status: 'success' }, 200);
});

triggers.post('/on-post-create', async (c) => {
  console.log('TRIGGER FIRED! AutoFlair Bot activated.');

  const input = await c.req.json();

  console.log(JSON.stringify(input, null, 2));

  try {
    // Correct payload paths discovered from the printed JSON
    const authorName: string | undefined = input.author?.name;
    const subredditName: string | undefined = input.subreddit?.name;

    if (!authorName || !subredditName) {
      console.log('Missing authorName or subredditName — skipping flair assignment.');
      return c.json<TriggerResponse>({ status: 'success' }, 200);
    }

    console.log('Post author  :', authorName);
    console.log('Subreddit    :', subredditName);

    // ── Fetch the user so we can read their karma ──────────────────────────
    const user = await reddit.getUserByUsername(authorName);

    if (!user) {
      console.log(`Could not fetch user "${authorName}" — skipping.`);
      return c.json<TriggerResponse>({ status: 'success' }, 200);
    }

    const karma: number = (user.linkKarma ?? 0) + (user.commentKarma ?? 0);
    console.log(`Total karma for u/${authorName}: ${karma}`);

    // ── Decide which flair to assign ───────────────────────────────────────
    let flairText: string;

    if (karma >= 10000) {
  flairText = '🏆 Legend';
} else if (karma >= 1000) {
  flairText = '⭐ Veteran';
} else if (karma >= 100) {
  flairText = '🔵 Regular';
} else {
  flairText = '🌱 New Member';
}

    console.log(`Assigning flair "${flairText}" to u/${authorName} in r/${subredditName} …`);

    // ── Actually assign the flair via Reddit API ───────────────────────────
    await reddit.setUserFlair({
      subredditName,
      username: authorName,
      text: flairText,
    });

    console.log(`✅  Flair "${flairText}" successfully assigned to u/${authorName}`);
  } catch (err) {
    console.error('❌  Error during flair assignment:', err);
  }

  return c.json<TriggerResponse>({ status: 'success' }, 200);
});