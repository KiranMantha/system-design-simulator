import { put, get, list, del } from "@vercel/blob";

// One Markdown file per topic: interview-notes/<topic id>.md
const DIR = "interview-notes/";
const MAX_BYTES = 1_000_000;                                    // per note
const TOPIC = /^[a-z0-9-]+$/;                                   // the id becomes part of the blob path

const path = (topic) => DIR + topic + ".md";
const write = (pathname, text, type) => put(pathname, text, { access: "public", contentType: type, allowOverwrite: true, addRandomSuffix: false });

async function read(pathname) {
  const blob = await get(pathname, { access: "public", useCache: false });
  if (!blob || blob.statusCode !== 200) return null;
  return { text: await new Response(blob.stream).text(), updated: new Date(blob.blob.uploadedAt).toISOString() };
}

async function readAll() {
  const notes = {};
  let cursor;
  do {
    const page = await list({ prefix: DIR, cursor });
    await Promise.all(page.blobs.filter((b) => b.pathname.endsWith(".md")).map(async (b) => {
      const note = await read(b.pathname);
      if (note) notes[b.pathname.slice(DIR.length, -3)] = { body: note.text, updated: note.updated };
    }));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return notes;
}

// GET all notes, or GET / PUT / DELETE one with ?topic=<id>
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const { method } = req, topic = req.query?.topic;

  if (!["GET", "PUT", "DELETE"].includes(method)) {
    res.setHeader("Allow", "GET, PUT, DELETE");
    return res.status(405).end();
  }
  if (topic === undefined ? method !== "GET" : !TOPIC.test(topic)) return res.status(400).json({ error: "A valid ?topic= is required" });

  try {
    const body = method === "PUT" ? req.body?.body : undefined;
    if (method === "PUT") {
      if (typeof body !== "string" || !body.trim()) return res.status(400).json({ error: "Body must be { body: \"markdown\" }" });
      if (Buffer.byteLength(body) > MAX_BYTES) return res.status(413).json({ error: "Note too large" });
    }
    if (method === "PUT") await write(path(topic), body, "text/markdown; charset=utf-8");
    else if (method === "DELETE") await del(path(topic));
    else if (topic === undefined) return res.status(200).json(await readAll());
    else {
      const note = await read(path(topic));
      return res.status(200).json(note ? { body: note.text, updated: note.updated } : {});
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error(`notes ${method} failed:`, error);
    return res.status(500).json({ error: "Notes storage failed" });
  }
}
