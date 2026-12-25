import type { Tweet as TweetData } from "react-tweet/api";

/**
 * Fetches an X post from the syndication API that react-tweet uses, signed
 * the way X has required since about 2026-12-19: extra id-derived params and
 * an Origin header, from vercel/react-tweet#229 (not in react-tweet 3.3.1).
 *
 * Shared by the <Tweet> MDX component (app/components/tweet.tsx) and the
 * weekly skill's tweet check (.claude/skills/weekly/check-tweets.mjs), which
 * imports this file directly, so keep it plain TypeScript: no JSX, no
 * imports other than types.
 *
 * When react-tweet ships #229, this can go back to `getTweet` from
 * "react-tweet/api".
 */

const SYNDICATION_URL = "https://cdn.syndication.twimg.com/tweet-result";
const EMBED_ORIGIN = "https://platform.twitter.com";
const TWEET_ID = /^[0-9]{1,40}$/;

/** The same feature flags react-tweet 3.3.1 sends. */
const FEATURES = [
	"tfw_timeline_list:",
	"tfw_follower_count_sunset:true",
	"tfw_tweet_edit_backend:on",
	"tfw_refsrc_session:on",
	"tfw_fosnr_soft_interventions_enabled:on",
	"tfw_show_birdwatch_pivots_enabled:on",
	"tfw_show_business_verified_badge:on",
	"tfw_duplicate_scribes_to_settings:on",
	"tfw_use_profile_image_shape_enabled:on",
	"tfw_show_blue_verified_badge:on",
	"tfw_legacy_timeline_sunset:true",
	"tfw_show_gov_verified_badge:on",
	"tfw_show_business_affiliate_badge:on",
	"tfw_tweet_edit_frontend:on",
].join(";");

/** The token react-tweet sends, derived from the id. */
function getToken(id: string) {
	return ((Number(id) / 1e15) * Math.PI)
		.toString(6 ** 2)
		.replace(/(0+|\.)/g, "");
}

/**
 * The extra params X now requires, derived from the id.
 * Copied from vercel/react-tweet#229.
 */
function getSignature(id: string) {
	let seed = 9;
	for (let i = 0; i < id.length; i++) {
		seed = Math.imul(seed ^ id.charCodeAt(i), 9 ** 9);
	}
	seed ^= seed >>> 9;
	const rand = () => {
		seed += 0x6d2b79f5;
		let h = seed;
		h = Math.imul(h ^ (h >>> 15), h | 1);
		h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
		return ((h ^ (h >>> 14)) >>> 0) / 2 ** 32;
	};
	const byte = () => Math.floor(rand() * 256);
	const range = (lo: number, hi: number) =>
		Number(((byte() * (hi - lo)) / 255 + lo).toFixed(2));

	const params: Record<string, string> = {};
	for (let i = 0; i < range(4, 10); i++) {
		const name = rand().toString(36).slice(2, 8);
		const digits =
			String(Number(id) * byte())
				.slice(-range(7, 15))
				.split("e")[0] || "-1";
		const reversed = digits.split("").reverse().join("").replace(/0/g, "");
		params[name] = (Number(reversed) * Math.PI).toString(36).replace(".", "8");
	}
	return params;
}

/**
 * Fetches a post from X's syndication API.
 *
 * @param id - The post's numeric id
 * @returns The post, or undefined if it's missing, deleted or X refused
 */
export async function fetchTweet(id: string): Promise<TweetData | undefined> {
	if (!TWEET_ID.test(id)) return undefined;

	const url = new URL(SYNDICATION_URL);
	url.searchParams.set("id", id);
	url.searchParams.set("lang", "en");
	url.searchParams.set("features", FEATURES);
	url.searchParams.set("token", getToken(id));
	for (const [name, value] of Object.entries(getSignature(id))) {
		url.searchParams.set(name, value);
	}

	try {
		const res = await fetch(url, { headers: { origin: EMBED_ORIGIN } });
		if (!res.ok) {
			console.error(`Tweet ${id}: X answered ${res.status}`);
			return undefined;
		}
		const data = await res.json();
		// A deleted post comes back as a tombstone, a missing one as {}
		if (!data?.id_str || data.__typename === "TweetTombstone") {
			console.error(`Tweet ${id}: not found or deleted`);
			return undefined;
		}
		return data as TweetData;
	} catch (error) {
		console.error(`Tweet ${id}: ${error}`);
		return undefined;
	}
}
