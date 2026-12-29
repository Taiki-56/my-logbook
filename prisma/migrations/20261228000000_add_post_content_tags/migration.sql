-- CreateTable
CREATE TABLE "post_content_tags" (
    "postContentId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "post_content_tags_pkey" PRIMARY KEY ("postContentId","tagId")
);

-- AddForeignKey
ALTER TABLE "post_content_tags" ADD CONSTRAINT "post_content_tags_postContentId_fkey" FOREIGN KEY ("postContentId") REFERENCES "post_contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_content_tags" ADD CONSTRAINT "post_content_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Give every existing language version the tags of its post.
-- "post_tags" is left untouched so that the code still running in production keeps working.
INSERT INTO "post_content_tags" ("postContentId", "tagId")
SELECT "post_contents"."id", "post_tags"."tagId"
FROM "post_contents"
JOIN "post_tags" ON "post_tags"."postId" = "post_contents"."postId";
