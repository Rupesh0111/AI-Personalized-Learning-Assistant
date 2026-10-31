
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import "./Notes.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");

  const [selectedNote, setSelectedNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [openingNoteId, setOpeningNoteId] = useState("");
  const [deletingNoteId, setDeletingNoteId] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function getHeaders() {
    const token = localStorage.getItem("learningToken");

    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API}/api/notes`, {
        headers: getHeaders(),
      });

      setNotes(Array.isArray(response.data.notes) ? response.data.notes : []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load study notes. Please log in again if your session has expired."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim() || !subject.trim() || !content.trim()) {
      setError("Please enter the title, subject, and study content.");
      return;
    }

    setSaving(true);

    try {
      const response = await axios.post(
        `${API}/api/notes`,
        {
          title: title.trim(),
          subject: subject.trim(),
          content: content.trim(),
        },
        { headers: getHeaders() }
      );

      const savedNote = response.data.note;

      setNotes((previousNotes) => [
        {
          ...savedNote,
          content: undefined,
        },
        ...previousNotes,
      ]);

      setTitle("");
      setSubject("");
      setContent("");
      setSelectedNote(savedNote);
      setMessage("Study note saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save your study note. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenNote(noteId) {
    setError("");
    setMessage("");
    setOpeningNoteId(noteId);

    try {
      const response = await axios.get(`${API}/api/notes/${noteId}`, {
        headers: getHeaders(),
      });

      setSelectedNote(response.data.note);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to open this study note."
      );
    } finally {
      setOpeningNoteId("");
    }
  }

  async function handleSummarize() {
    if (!selectedNote?._id) return;

    setError("");
    setMessage("");
    setSummarizing(true);

    try {
      const response = await axios.post(
        `${API}/api/notes/${selectedNote._id}/summarize`,
        {},
        { headers: getHeaders() }
      );

      const updatedNote = response.data.note;

      setSelectedNote(updatedNote);

      setNotes((previousNotes) =>
        previousNotes.map((note) =>
          note._id === updatedNote._id
            ? { ...note, summary: updatedNote.summary }
            : note
        )
      );

      setMessage("AI summary generated and saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to generate an AI summary. Please try again."
      );
    } finally {
      setSummarizing(false);
    }
  }

  async function handleDelete(noteId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this study note?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setDeletingNoteId(noteId);

    try {
      await axios.delete(`${API}/api/notes/${noteId}`, {
        headers: getHeaders(),
      });

      setNotes((previousNotes) =>
        previousNotes.filter((note) => note._id !== noteId)
      );

      if (selectedNote?._id === noteId) {
        setSelectedNote(null);
      }

      setMessage("Study note deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete this study note."
      );
    } finally {
      setDeletingNoteId("");
    }
  }

  function handleBack() {
    setSelectedNote(null);
    setError("");
    setMessage("");
  }

  return (
    <main className="notes-page">
      <header className="notes-header">
        <div>
          <p className="notes-eyebrow">AI PERSONALIZED LEARNING ASSISTANT</p>
          <h1>My Study Notes</h1>
          <p className="notes-subtitle">
            Save your learning material and generate summaries with local AI.
          </p>
        </div>

        <button
          type="button"
          className="notes-secondary-button"
          onClick={loadNotes}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Notes"}
        </button>
      </header>

      {message && (
        <div className="notes-message notes-success" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="notes-message notes-error" role="alert">
          {error}
        </div>
      )}

      <section className="notes-layout">
        <div className="notes-card notes-form-card">
          <div className="notes-card-heading">
            <span className="notes-heading-icon" aria-hidden="true">
              +
            </span>
            <div>
              <h2>Create a Study Note</h2>
              <p>Add material you want to revise later.</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="notes-form">
            <label htmlFor="note-title">Note title</label>
            <input
              id="note-title"
              type="text"
              placeholder="e.g. Operating System Basics"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              required
            />

            <label htmlFor="note-subject">Subject</label>
            <input
              id="note-subject"
              type="text"
              placeholder="e.g. Computer Science"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              maxLength={80}
              required
            />

            <label htmlFor="note-content">Study content</label>
            <textarea
              id="note-content"
              placeholder="Paste or type your study material here..."
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={8}
              maxLength={50000}
              required
            />

            <div className="notes-character-count">
              {content.length.toLocaleString()} / 50,000 characters
            </div>

            <button
              type="submit"
              className="notes-primary-button notes-save-button"
              disabled={saving}
            >
              {saving ? "Saving Note..." : "Save Study Note"}
            </button>
          </form>
        </div>

        <div className="notes-card notes-list-card">
          <div className="notes-card-heading">
            <span className="notes-heading-icon" aria-hidden="true">
              ≡
            </span>
            <div>
              <h2>Saved Notes</h2>
              <p>
                {notes.length} {notes.length === 1 ? "note" : "notes"} saved
              </p>
            </div>
          </div>

          {loading ? (
            <div className="notes-empty-state">
              <div className="notes-spinner" />
              <p>Loading your notes...</p>
            </div>
          ) : notes.length === 0 ? (
            <div className="notes-empty-state">
              <div className="notes-empty-icon" aria-hidden="true">
                📝
              </div>
              <h3>No notes yet</h3>
              <p>Create your first study note using the form.</p>
            </div>
          ) : (
            <div className="notes-list">
              {notes.map((note) => (
                <article className="note-list-item" key={note._id}>
                  <button
                    type="button"
                    className="note-open-button"
                    onClick={() => handleOpenNote(note._id)}
                    disabled={openingNoteId === note._id}
                  >
                    <span className="note-subject">{note.subject}</span>
                    <span className="note-list-title">{note.title}</span>
                    <span className="note-list-date">
                      {note.createdAt
                        ? new Date(note.createdAt).toLocaleDateString()
                        : "Recently saved"}
                    </span>

                    {note.summary && (
                      <span className="note-ai-badge">
                        AI summary available
                      </span>
                    )}

                    {openingNoteId === note._id && (
                      <span className="note-opening-text">Opening...</span>
                    )}
                  </button>

                  <button
                    type="button"
                    className="notes-delete-button"
                    onClick={() => handleDelete(note._id)}
                    disabled={deletingNoteId === note._id}
                    aria-label={`Delete ${note.title}`}
                  >
                    {deletingNoteId === note._id ? "Deleting..." : "Delete"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {selectedNote && (
        <section className="notes-card note-detail">
          <div className="note-detail-header">
            <div>
              <span className="note-subject">{selectedNote.subject}</span>
              <h2>{selectedNote.title}</h2>
            </div>

            <button
              type="button"
              className="notes-secondary-button"
              onClick={handleBack}
            >
              Close
            </button>
          </div>

          <div className="ai-summary-actions">
            <div>
              <h3>AI Study Assistant</h3>
              <p>
                Generate a structured summary from your saved study material.
              </p>
            </div>

            <button
              type="button"
              className="notes-primary-button"
              onClick={handleSummarize}
              disabled={summarizing || !selectedNote.content?.trim()}
            >
              {summarizing
                ? "Generating AI Summary..."
                : selectedNote.summary
                  ? "Regenerate AI Summary"
                  : "Generate AI Summary"}
            </button>
          </div>

          {summarizing && (
            <div className="notes-ai-loading" role="status">
              <div className="notes-spinner" />
              <div>
                <strong>AI is preparing your summary</strong>
                <p>
                  This may take a little time while Ollama processes the note.
                </p>
              </div>
            </div>
          )}

          {selectedNote.summary && (
            <div className="ai-summary-result">
              <div className="summary-title-row">
                <span className="summary-sparkle" aria-hidden="true">
                  ✦
                </span>
                <h3>AI-Generated Summary</h3>
              </div>
              <p className="note-full-content">{selectedNote.summary}</p>
            </div>
          )}

          <div className="note-study-content">
            <h3>Original Study Content</h3>
            <p className="note-full-content">{selectedNote.content}</p>
          </div>
        </section>
      )}
    </main>
  );
}
