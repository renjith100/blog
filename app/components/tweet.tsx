import { Suspense } from "react";
import { EmbeddedTweet, TweetContainer, TweetSkeleton } from "react-tweet";
import { fetchTweet } from "./fetch-tweet";

/**
 * Embeds an X post by id, e.g. <Tweet id="2108271552991252810" />.
 *
 * Rendered on the server, so the post is fetched at build time and drawn
 * with react-tweet's own EmbeddedTweet (same look and theme as before).
 *
 * Why not react-tweet's <Tweet>: its fetch is refused by X since about
 * 2026-12-19 (see fetch-tweet.ts), and its failed-fetch path passes the
 * Error object to a client component, which crashes popups in `next dev`
 * ("chunk.reason.enqueueModel is not a function"). Here a failed fetch only
 * logs on the server and shows a link to the post.
 */

/**
 * Shown when a post can't be fetched: a plain link to it, in the same box
 * react-tweet uses. It has an <a>, so UpdateDialog's wait for tweets to
 * load still finishes.
 */
function TweetFallback({ id }: { id: string }) {
	return (
		<TweetContainer>
			<p style={{ margin: 0, padding: "0.75rem 0" }}>
				<a
					href={`https://x.com/i/status/${id}`}
					target="_blank"
					rel="noopener noreferrer"
				>
					View this post on X
				</a>
			</p>
		</TweetContainer>
	);
}

async function TweetContent({ id }: { id: string }) {
	const tweet = await fetchTweet(id);
	return tweet ? <EmbeddedTweet tweet={tweet} /> : <TweetFallback id={id} />;
}

export function Tweet({ id }: { id: string }) {
	return (
		<Suspense fallback={<TweetSkeleton />}>
			<TweetContent id={id} />
		</Suspense>
	);
}
