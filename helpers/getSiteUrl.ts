/**
 * Public base URL of the site, used to build absolute URLs for search engines.
 */

// * Falls back to the local dev server when NEXT_PUBLIC_SITE_URL is not set
const getSiteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export default getSiteUrl;
