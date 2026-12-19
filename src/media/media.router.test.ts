import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });

  describe("sorting by rating", () => {
    type ListBody = {
      items: { title: string }[];
      totalItems: number;
      totalPages: number;
    };

    async function getList(query: string): Promise<ListBody> {
      const res = await agent.get(`/media?${query}`);
      expect(res.status).toBe(200);
      return res.body as ListBody;
    }

    async function getTitles(query: string): Promise<string[]> {
      const body = await getList(query);
      return body.items.map((item) => item.title);
    }

    beforeEach(async () => {
      // Created in this order, so A is the oldest and G the newest.
      const items = [
        { title: "A", status: "completed", rating: 3 },
        { title: "B", status: "planned" },
        { title: "C", status: "completed", rating: 5 },
        { title: "D", status: "completed" },
        { title: "E", status: "completed", rating: 3 },
        { title: "F", status: "completed", rating: 1 },
        { title: "G", status: "in_progress" },
      ];
      for (const item of items) {
        await agent.post("/media").send({ type: "book", ...item });
      }
    });

    it("sorts by rating from highest to lowest, unrated items last", async () => {
      expect(await getTitles("sort=rating_desc")).toEqual([
        "C",
        "E",
        "A",
        "F",
        "G",
        "D",
        "B",
      ]);
    });

    it("sorts by rating from lowest to highest, unrated items last", async () => {
      expect(await getTitles("sort=rating_asc")).toEqual([
        "F",
        "E",
        "A",
        "C",
        "G",
        "D",
        "B",
      ]);
    });

    it("sorts after filtering by status", async () => {
      const body = await getList("status=completed&sort=rating_desc");

      expect(body.items.map((item) => item.title)).toEqual([
        "C",
        "E",
        "A",
        "F",
        "D",
      ]);
      expect(body.totalItems).toBe(5);
    });

    it("splits the sorted list into pages without repeats or gaps", async () => {
      const pages: ListBody[] = [];
      for (const page of [1, 2, 3, 4]) {
        pages.push(await getList(`sort=rating_desc&perPage=2&page=${page}`));
      }
      const unsorted = await getList("perPage=2");

      expect(pages.map((body) => body.items.map((item) => item.title))).toEqual(
        [["C", "E"], ["A", "F"], ["G", "D"], ["B"]],
      );
      for (const body of pages) {
        expect(body.totalItems).toBe(unsorted.totalItems);
        expect(body.totalPages).toBe(unsorted.totalPages);
      }
      expect(unsorted).toMatchObject({ totalItems: 7, totalPages: 4 });
    });

    it.each([
      "sort=rating",
      "sort=RATING_DESC",
      "sort=",
      "sort=rating_asc&sort=rating_desc",
    ])("rejects %s", async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.sort");
    });
  });

  describe("filtering by type", () => {
    type ListBody = {
      items: { title: string }[];
      totalItems: number;
      totalPages: number;
    };

    async function getList(query: string): Promise<ListBody> {
      const res = await agent.get(`/media?${query}`);
      expect(res.status).toBe(200);
      return res.body as ListBody;
    }

    function titles(body: ListBody): string[] {
      return body.items.map((item) => item.title);
    }

    beforeEach(async () => {
      // Created in this order, so A is the oldest and G the newest. No series.
      const items = [
        { title: "A", type: "book", status: "completed", rating: 3 },
        { title: "B", type: "movie", status: "planned" },
        { title: "C", type: "book", status: "planned" },
        { title: "D", type: "book", status: "completed", rating: 5 },
        { title: "E", type: "game", status: "completed", rating: 4 },
        { title: "F", type: "book", status: "completed" },
        { title: "G", type: "book", status: "in_progress" },
      ];
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    it("lists only items of the given type, newest first", async () => {
      const body = await getList("type=book");

      expect(titles(body)).toEqual(["G", "F", "D", "C", "A"]);
      expect(body.totalItems).toBe(5);
    });

    it("combines the type and status filters", async () => {
      const body = await getList("type=book&status=completed");

      expect(titles(body)).toEqual(["F", "D", "A"]);
      expect(body.totalItems).toBe(3);
    });

    it("sorts and splits the filtered list into pages", async () => {
      const pages: ListBody[] = [];
      for (const page of [1, 2, 3]) {
        pages.push(
          await getList(`type=book&sort=rating_desc&perPage=2&page=${page}`),
        );
      }

      expect(pages.map(titles)).toEqual([["D", "A"], ["G", "F"], ["C"]]);
      for (const body of pages) {
        expect(body).toMatchObject({ totalItems: 5, totalPages: 3 });
      }
    });

    it("returns an empty list for a type without items", async () => {
      const body = await getList("type=series");

      expect(body).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
    });

    it.each(["type=anime", "type=Book", "type=", "type=book&type=movie"])(
      "rejects %s",
      async (query) => {
        const res = await agent.get(`/media?${query}`);

        expect(res.status).toBe(400);
        expect(res.body).toHaveProperty("errors.type");
      },
    );
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("filters by type only among the user's own items", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });
});
