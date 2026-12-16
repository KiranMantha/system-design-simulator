import { put, get } from "@vercel/blob";

const BLOB_PATH = "interview-notes/notes.json";
const MAX_BYTES = 1_000_000;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    try {
      const blob = await get(BLOB_PATH, { access: "public", useCache: false });
      if (!blob || blob.statusCode !== 200) return res.status(200).json({});   // nothing saved yet
      return res.status(200).json(await new Response(blob.stream).json());
    } catch (error) {
      console.error("notes GET failed:", error);
      return res.status(500).json({ error: "Could not load notes" });
    }
  }

  if (req.method === "POST") {
    // Notes are one record per topic: { "<topic id>": { title, body, updated } }. Refuse anything else so a bad request can't wipe the file.
    const b = req.body;
    if (!b || typeof b !== "object" || Array.isArray(b)) return res.status(400).json({ error: "Body must be a JSON object keyed by topic" });
    const json = JSON.stringify(b);
    if (Buffer.byteLength(json) > MAX_BYTES) return res.status(413).json({ error: "Notes too large" });
    try {
      const blob = await put(BLOB_PATH, json, { access: "public", contentType: "application/json", allowOverwrite: true, addRandomSuffix: false });
      return res.status(200).json({ success: true, uploadedAt: blob.uploadedAt });
    } catch (error) {
      console.error("notes POST failed:", error);
      return res.status(500).json({ error: "Could not save notes" });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).end();
}
