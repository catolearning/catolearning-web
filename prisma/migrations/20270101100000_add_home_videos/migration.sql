-- The home page's free YouTube lessons, chosen on the admin Dashboard: a list of { videoId, title }, the main one first.
-- CreateTable
CREATE TABLE "HomeVideos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "videos" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" DATETIME NOT NULL
);

-- The videos it starts with; admins can change them.
INSERT INTO "HomeVideos" ("id", "videos", "updatedAt")
VALUES (
    'home',
    '[{"videoId":"w6eZQndSSa0","title":"UGC NET/JRF Economics: What to Study & How to Study"},{"videoId":"Q6UVjBE9m80","title":"UGC NET Economics: Exchange Rate"},{"videoId":"GpiYI6Cl6Gs","title":"Kerala SET Economics: Theory of Costs"},{"videoId":"ghcwENdN3WY","title":"Kerala PSC VHSE NVT: Supply-Side Economics"},{"videoId":"53zIMpNoMzI","title":"Indian Economy: NITI Aayog"}]',
    strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now')
);
