import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, closeDb } from "./index";
import {
  users,
  posts,
  postMedia,
  follows,
  likes,
  comments,
  savedPosts,
  hashtags,
  postHashtags,
  stories,
  notifications,
  reports,
} from "./schema";

async function ensureHashtag(name: string): Promise<string> {
  const normalized = name.toLowerCase().replace(/^#/, "");
  const existing = await db
    .select()
    .from(hashtags)
    .where(eq(hashtags.name, normalized))
    .limit(1);
  if (existing[0]) return existing[0].id;
  const [created] = await db
    .insert(hashtags)
    .values({ name: normalized })
    .returning();
  return created.id;
}

async function seed() {
  console.log("Seeding Lentea database...");

  const existingCamila = await db
    .select()
    .from(users)
    .where(eq(users.username, "camila.lens"))
    .limit(1);

  if (existingCamila.length > 0) {
    console.log("Seed data already exists. Skipping duplicate seed.");
    await closeDb();
    return;
  }

  const userPasswordHash = await bcrypt.hash("Lentea2026!", 12);
  const adminPasswordHash = await bcrypt.hash("AdminLentea2026!", 12);

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        username: "camila.lens",
        email: "camila@lentea.app",
        passwordHash: userPasswordHash,
        displayName: "Camila Rojas",
        bio: "Fotografía de arquitectura, luz dorada y horizontes. Capturando instantes en 35mm y digital. #fotografia #arquitectura",
        avatarUrl: "/seed/avatar-camila.webp",
        websiteUrl: "https://lentea.app",
        isPrivate: false,
        role: "USER",
      },
      {
        username: "mateo.frames",
        email: "mateo@lentea.app",
        passwordHash: userPasswordHash,
        displayName: "Mateo Vargas",
        bio: "Street photography, café de especialidad y noches de neón. Basado en Medellín y Ciudad de México. #street #cafe",
        avatarUrl: "/seed/avatar-mateo.webp",
        websiteUrl: "https://lentea.app",
        isPrivate: false,
        role: "USER",
      },
      {
        username: "sofia.botanica",
        email: "sofia@lentea.app",
        passwordHash: userPasswordHash,
        displayName: "Sofía Herrera",
        bio: "Diario visual privado de botánica, macro y cuadernos de campo. Solicita seguirme para ver mi galería. #botanica",
        avatarUrl: "/seed/avatar-sofia.webp",
        isPrivate: true,
        role: "USER",
      },
      {
        username: "diego.nomada",
        email: "diego@lentea.app",
        passwordHash: userPasswordHash,
        displayName: "Diego Morales",
        bio: "Montañas, océano y desiertos. Persiguiendo amaneceres alrededor de Latinoamérica. #viajes #naturaleza",
        avatarUrl: "/seed/avatar-diego.webp",
        websiteUrl: "https://lentea.app",
        isPrivate: false,
        role: "USER",
      },
      {
        username: "valeria.studio",
        email: "valeria@lentea.app",
        passwordHash: userPasswordHash,
        displayName: "Valeria Castro",
        bio: "Curadora visual y moderadora de comunidad en Lentea. Retratos y dirección de arte. #retrato #editorial",
        avatarUrl: "/seed/avatar-valeria.webp",
        isPrivate: false,
        role: "MODERATOR",
      },
      {
        username: "admin.lentea",
        email: "admin@lentea.app",
        passwordHash: adminPasswordHash,
        displayName: "Equipo Lentea",
        bio: "Cuenta oficial de administración y seguridad de la comunidad Lentea.",
        avatarUrl: "/seed/avatar-admin.webp",
        websiteUrl: "https://lentea.app",
        isPrivate: false,
        role: "ADMIN",
      },
    ])
    .returning();

  const byUsername = Object.fromEntries(
    insertedUsers.map((u) => [u.username, u])
  );

  const camila = byUsername["camila.lens"];
  const mateo = byUsername["mateo.frames"];
  const sofia = byUsername["sofia.botanica"];
  const diego = byUsername["diego.nomada"];
  const valeria = byUsername["valeria.studio"];
  const admin = byUsername["admin.lentea"];

  // Social graph (accepted follows + 1 pending request to private account sofia.botanica)
  await db.insert(follows).values([
    { followerId: camila.id, followingId: mateo.id, status: "ACCEPTED" },
    { followerId: camila.id, followingId: diego.id, status: "ACCEPTED" },
    { followerId: camila.id, followingId: valeria.id, status: "ACCEPTED" },
    { followerId: camila.id, followingId: sofia.id, status: "PENDING" },
    { followerId: mateo.id, followingId: camila.id, status: "ACCEPTED" },
    { followerId: mateo.id, followingId: diego.id, status: "ACCEPTED" },
    { followerId: diego.id, followingId: camila.id, status: "ACCEPTED" },
    { followerId: diego.id, followingId: mateo.id, status: "ACCEPTED" },
    { followerId: valeria.id, followingId: camila.id, status: "ACCEPTED" },
    { followerId: valeria.id, followingId: sofia.id, status: "ACCEPTED" },
    { followerId: sofia.id, followingId: camila.id, status: "ACCEPTED" },
    { followerId: admin.id, followingId: camila.id, status: "ACCEPTED" },
  ]);

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

  const seedPostsData = [
    {
      authorId: camila.id,
      caption:
        "Última luz sobre la costa antes de que cayera la noche. Con @diego.nomada probando exposiciones largas. #atardecer #fotografia #costa",
      location: "Santa Marta, Colombia",
      createdAt: hoursAgo(2),
      tags: ["atardecer", "fotografia", "costa"],
      media: [
        {
          url: "/seed/sunset-coast.webp",
          storageKey: "seed/sunset-coast.webp",
          altText: "Atardecer cálido reflejado sobre el mar tranquilo",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
        {
          url: "/seed/ocean-aerial.webp",
          storageKey: "seed/ocean-aerial.webp",
          altText: "Vista aérea de olas turquesa rompiendo en la arena",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
    {
      authorId: mateo.id,
      caption:
        "Ritual de la mañana antes de salir a caminar con la cámara. ¿Team espresso o filtrado? #cafe #minimalismo #manana",
      location: "El Poblado, Medellín",
      createdAt: hoursAgo(5),
      tags: ["cafe", "minimalismo", "manana"],
      media: [
        {
          url: "/seed/coffee-minimal.webp",
          storageKey: "seed/coffee-minimal.webp",
          altText: "Taza de latte art sobre mesa minimalista junto a cuaderno",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
    {
      authorId: diego.id,
      caption:
        "Niebla alpina a 3.800 metros. Silencio absoluto y aire helado. #montana #naturaleza #viajes",
      location: "Cordillera de los Andes",
      createdAt: hoursAgo(9),
      tags: ["montana", "naturaleza", "viajes"],
      media: [
        {
          url: "/seed/alpine-mist.webp",
          storageKey: "seed/alpine-mist.webp",
          altText: "Cumbres nevadas envueltas en niebla matutina",
          aspectRatio: "4:5",
          width: 1080,
          height: 1350,
        },
        {
          url: "/seed/desert-dunes.webp",
          storageKey: "seed/desert-dunes.webp",
          altText: "Dunas doradas bajo un cielo despejado",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
    {
      authorId: mateo.id,
      caption:
        "Reflejos de neón después de la lluvia. La ciudad cambia completamente a medianoche. #street #neon #nocturna",
      location: "Centro Histórico",
      createdAt: hoursAgo(14),
      tags: ["street", "neon", "nocturna"],
      media: [
        {
          url: "/seed/urban-neon.webp",
          storageKey: "seed/urban-neon.webp",
          altText: "Edificios nocturnos iluminados con luces neón azul y magenta",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
    {
      authorId: camila.id,
      caption:
        "Geometría terracota y sombras limpias al mediodía. #arquitectura #minimalismo #luz",
      location: "Oaxaca, México",
      createdAt: hoursAgo(20),
      tags: ["arquitectura", "minimalismo", "luz"],
      media: [
        {
          url: "/seed/architecture-arch.webp",
          storageKey: "seed/architecture-arch.webp",
          altText: "Arco arquitectónico en tonos terracota contra cielo azul",
          aspectRatio: "4:5",
          width: 1080,
          height: 1350,
        },
      ],
    },
    {
      authorId: valeria.id,
      caption:
        "Sesión de hora dorada en estudio abierto. Luz cálida y contraluz suave. @camila.lens gracias por el lente! #retrato #editorial #fotografia",
      location: "Estudio Norte",
      createdAt: hoursAgo(28),
      tags: ["retrato", "editorial", "fotografia"],
      media: [
        {
          url: "/seed/golden-portrait.webp",
          storageKey: "seed/golden-portrait.webp",
          altText: "Silueta de retrato a contraluz durante la hora dorada",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
        {
          url: "/seed/studio-camera.webp",
          storageKey: "seed/studio-camera.webp",
          altText: "Cámara fotográfica clásica sobre superficie oscura de estudio",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
    {
      authorId: sofia.id,
      caption:
        "Hojas de invernadero tras el rocío de la mañana. Archivo privado de primavera. #botanica #naturaleza #macro",
      location: "Jardín Botánico",
      createdAt: hoursAgo(30),
      tags: ["botanica", "naturaleza", "macro"],
      media: [
        {
          url: "/seed/botanical-green.webp",
          storageKey: "seed/botanical-green.webp",
          altText: "Detalle macro de hojas verdes con gotas de agua",
          aspectRatio: "1:1",
          width: 1080,
          height: 1080,
        },
      ],
    },
  ];

  const createdPosts: Array<{ id: string; authorId: string }> = [];

  for (const item of seedPostsData) {
    const [created] = await db
      .insert(posts)
      .values({
        authorId: item.authorId,
        caption: item.caption,
        location: item.location,
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
      })
      .returning();

    createdPosts.push(created);

    await db.insert(postMedia).values(
      item.media.map((m, idx) => ({
        postId: created.id,
        url: m.url,
        storageKey: m.storageKey,
        altText: m.altText,
        position: idx,
        aspectRatio: m.aspectRatio,
        width: m.width,
        height: m.height,
      }))
    );

    for (const tag of item.tags) {
      const hashtagId = await ensureHashtag(tag);
      await db
        .insert(postHashtags)
        .values({ postId: created.id, hashtagId })
        .onConflictDoNothing();
    }
  }

  // Likes
  await db.insert(likes).values([
    { userId: mateo.id, postId: createdPosts[0].id },
    { userId: diego.id, postId: createdPosts[0].id },
    { userId: valeria.id, postId: createdPosts[0].id },
    { userId: camila.id, postId: createdPosts[1].id },
    { userId: diego.id, postId: createdPosts[1].id },
    { userId: camila.id, postId: createdPosts[2].id },
    { userId: mateo.id, postId: createdPosts[2].id },
    { userId: camila.id, postId: createdPosts[3].id },
    { userId: valeria.id, postId: createdPosts[4].id },
    { userId: mateo.id, postId: createdPosts[4].id },
    { userId: camila.id, postId: createdPosts[5].id },
    { userId: valeria.id, postId: createdPosts[6].id },
  ]);

  // Bookmarks
  await db.insert(savedPosts).values([
    { userId: camila.id, postId: createdPosts[2].id },
    { userId: camila.id, postId: createdPosts[5].id },
    { userId: mateo.id, postId: createdPosts[0].id },
  ]);

  // Comments + nested reply
  const [c1] = await db
    .insert(comments)
    .values({
      postId: createdPosts[0].id,
      authorId: mateo.id,
      content: "Los colores de ese atardecer quedaron increíbles, @camila.lens!",
    })
    .returning();

  await db.insert(comments).values([
    {
      postId: createdPosts[0].id,
      authorId: camila.id,
      parentId: c1.id,
      content: "¡Mil gracias @mateo.frames! Valió la pena esperar la última luz.",
    },
    {
      postId: createdPosts[0].id,
      authorId: diego.id,
      content: "Qué gran tarde en la costa, hay que repetir pronto.",
    },
    {
      postId: createdPosts[1].id,
      authorId: camila.id,
      content: "Team filtrado V60 siempre.",
    },
    {
      postId: createdPosts[2].id,
      authorId: valeria.id,
      content: "La composición con la niebla es brutal.",
    },
  ]);

  // Active 24h stories
  const in22Hours = new Date(now + 22 * 60 * 60 * 1000);
  const in20Hours = new Date(now + 20 * 60 * 60 * 1000);
  await db.insert(stories).values([
    {
      authorId: camila.id,
      mediaUrl: "/seed/story-golden.webp",
      storageKey: "seed/story-golden.webp",
      caption: "Hora dorada en el malecón ✨",
      expiresAt: in22Hours,
    },
    {
      authorId: mateo.id,
      mediaUrl: "/seed/story-night.webp",
      storageKey: "seed/story-night.webp",
      caption: "Caminata nocturna con 50mm",
      expiresAt: in20Hours,
    },
    {
      authorId: diego.id,
      mediaUrl: "/seed/alpine-mist.webp",
      storageKey: "seed/alpine-mist.webp",
      caption: "Amanecer a 3.800m",
      expiresAt: in22Hours,
    },
    {
      authorId: valeria.id,
      mediaUrl: "/seed/studio-camera.webp",
      storageKey: "seed/studio-camera.webp",
      caption: "Preparando sesión editorial",
      expiresAt: in20Hours,
    },
  ]);

  // Notifications
  await db.insert(notifications).values([
    {
      recipientId: camila.id,
      actorId: mateo.id,
      type: "LIKE",
      postId: createdPosts[0].id,
      isRead: false,
    },
    {
      recipientId: camila.id,
      actorId: mateo.id,
      type: "COMMENT",
      postId: createdPosts[0].id,
      commentId: c1.id,
      isRead: false,
    },
    {
      recipientId: camila.id,
      actorId: valeria.id,
      type: "MENTION",
      postId: createdPosts[5].id,
      isRead: false,
    },
    {
      recipientId: sofia.id,
      actorId: camila.id,
      type: "FOLLOW_REQUEST",
      isRead: false,
    },
  ]);

  // Sample moderation report
  await db.insert(reports).values([
    {
      reporterId: diego.id,
      targetType: "POST",
      postId: createdPosts[3].id,
      targetUserId: mateo.id,
      reason: "Revisión de ejemplo para el panel de moderación",
      status: "OPEN",
    },
  ]);

  console.log("Seed completed successfully!");
  await closeDb();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await closeDb();
  process.exit(1);
});
