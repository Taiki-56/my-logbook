/**
 * Post detail page. Resolves the post by slug, picks the best-matching locale content,
 * and renders the post alongside author/tags/table-of-contents widgets.
 */

import { getPostBySlugAction } from "@/actions/post";
import buildPostMetadata from "@/helpers/buildPostMetadata";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import AuthorWidget from "./parts/AuthorWidget";
import PostContent from "./parts/PostContent";
import TagsWidget from "./parts/TagsWidget";
import TocWidget from "./parts/TocWidget";

/** Builds page metadata (title, description, etc.) for the post at the given slug/locale. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  return buildPostMetadata(params.slug, params.locale);
}

type Props = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

const Page = async (props: Props) => {
  const params = await props.params;
  const { locale, slug } = params;

  const res = await getPostBySlugAction(slug);

  if (!res.success || !res.data) {
    notFound();
  }

  const post = res.data;

  const displayContent =
    post.contents.find((c) => c.locale === locale) || post.contents.find((c) => c.locale === "ja") || post.contents[0];

  if (!displayContent) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#fbf9f8] py-6 sm:py-8 lg:py-16">
      <div className="max-w-425 w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <PostContent
            post={post}
            displayContent={displayContent}
          />
          <aside className="lg:col-span-4 space-y-6">
            <AuthorWidget />
            <TagsWidget tags={displayContent.tags} />
            <TocWidget />
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Page;
