import express from "express";
import mongoose from "mongoose";
import Note from "../models/Note.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// All note routes require authentication.
router.use(authMiddleware);

// GET /api/notes
// Get all notes belonging to the logged-in user.
router.get("/", async (req, res) => {
  try {
    const notes = await Note.find({
      user: req.userId,
    })
      .select("-content")
      .sort({ createdAt: -1 });

    return res.status(200).json({ notes });
  } catch (error) {
    console.error("Get notes error:", error.message);

    return res.status(500).json({
      message: "Unable to load your study notes.",
    });
  }
});

// POST /api/notes
// Create a new study note.
router.post("/", async (req, res) => {
  try {
    const { title, subject, content } = req.body;

    if (
      typeof title !== "string" ||
      typeof subject !== "string" ||
      typeof content !== "string" ||
      !title.trim() ||
      !subject.trim() ||
      !content.trim()
    ) {
      return res.status(400).json({
        message: "Title, subject, and content are required.",
      });
    }

    if (title.trim().length > 120) {
      return res.status(400).json({
        message: "Title cannot exceed 120 characters.",
      });
    }

    if (subject.trim().length > 80) {
      return res.status(400).json({
        message: "Subject cannot exceed 80 characters.",
      });
    }

    if (content.length > 50000) {
      return res.status(400).json({
        message: "Content cannot exceed 50000 characters.",
      });
    }

    const note = await Note.create({
      user: req.userId,
      title: title.trim(),
      subject: subject.trim(),
      content,
    });

    return res.status(201).json({
      message: "Study note created successfully.",
      note,
    });
  } catch (error) {
    console.error("Create note error:", error.message);

    return res.status(500).json({
      message: "Unable to save your study note.",
    });
  }
});

// GET /api/notes/:id
// Get the full content of one note owned by the logged-in user.
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid note ID.",
      });
    }

    const note = await Note.findOne({
      _id: id,
      user: req.userId,
    });

    if (!note) {
      return res.status(404).json({
        message: "Study note not found.",
      });
    }

    return res.status(200).json({ note });
  } catch (error) {
    console.error("Get note error:", error.message);

    return res.status(500).json({
      message: "Unable to open your study note.",
    });
  }
});

// POST /api/notes/:id/summarize
// Generate and save an AI summary using local Ollama.
router.post("/:id/summarize", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid note ID.",
      });
    }

    // Only access notes owned by this user.
    const note = await Note.findOne({
      _id: id,
      user: req.userId,
    });

    if (!note) {
      return res.status(404).json({
        message: "Study note not found.",
      });
    }

    if (!note.content || !note.content.trim()) {
      return res.status(400).json({
        message: "There is no study content to summarize.",
      });
    }

    // Call the local Ollama API.
    const aiResponse = await fetch(
      "http://127.0.0.1:11434/api/generate",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "qwen2.5:3b",
          stream: false,
          prompt: `You are an expert college study assistant.

Create a clear, accurate summary of the study material below.

Use this format:
1. Introduction
2. Important concepts and definitions
3. Key points for revision
4. Short conclusion

Use simple English and bullet points where appropriate.
Preserve important technical terms.
Do not invent facts or include information unsupported by the source.

Subject: ${note.subject}
Title: ${note.title}

Study material:
${note.content}`,
        }),
        signal: AbortSignal.timeout(180000),
      }
    );

    if (!aiResponse.ok) {
      console.error("Ollama HTTP status:", aiResponse.status);

      return res.status(502).json({
        message:
          "Ollama could not generate the summary. Check that the model is available.",
      });
    }

    const aiData = await aiResponse.json();
    const summary = aiData.response?.trim();

    if (!summary) {
      return res.status(502).json({
        message: "The AI returned an empty summary. Please try again.",
      });
    }

    // Save the summary in MongoDB.
    note.summary = summary;
    await note.save();

    return res.status(200).json({
      message: "AI summary generated and saved successfully.",
      note,
    });
  } catch (error) {
    console.error("AI summarization error:", error.message);

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      return res.status(504).json({
        message:
          "AI summarization took too long. Try a shorter study note.",
      });
    }

    return res.status(503).json({
      message:
        "Unable to connect to Ollama. Make sure Ollama is running and qwen2.5:3b is installed.",
    });
  }
});

// DELETE /api/notes/:id
// Delete a note owned by the logged-in user.
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid note ID.",
      });
    }

    const note = await Note.findOneAndDelete({
      _id: id,
      user: req.userId,
    });

    if (!note) {
      return res.status(404).json({
        message: "Study note not found.",
      });
    }

    return res.status(200).json({
      message: "Study note deleted successfully.",
    });
  } catch (error) {
    console.error("Delete note error:", error.message);

    return res.status(500).json({
      message: "Unable to delete your study note.",
    });
  }
});

export default router;