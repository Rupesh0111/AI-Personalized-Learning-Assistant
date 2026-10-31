
import { useEffect, useState } from "react";
import axios from "axios";
import "./Quiz.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Quiz({ onBack, onLogout }) {
  const [notes, setNotes] = useState([]);
  const [selectedNote, setSelectedNote] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const token = localStorage.getItem("learningToken");

  const headers = {
    Authorization: `Bearer ${token || ""}`,
  };

  async function loadNotes() {
    setMessage("");

    try {
      const response = await axios.get(`${API}/api/notes`, { headers });
      const data = Array.isArray(response.data)
        ? response.data
        : response.data.notes || [];

      setNotes(data);
      setSelectedNote((current) =>
        data.some((note) => String(note._id) === current)
          ? current
          : data.length
            ? String(data[0]._id)
            : ""
      );
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to load study notes."
      );
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  async function generateQuiz() {
    if (!selectedNote) {
      setMessage("Please create a study note before generating a quiz.");
      return;
    }

    setLoading(true);
    setMessage("");
    setQuiz(null);
    setResult(null);
    setAnswers({});

    try {
      const response = await axios.post(
        `${API}/api/quizzes/generate`,
        {
          noteId: selectedNote,
          questionCount: Number(questionCount),
          difficulty,
        },
        { headers }
      );

      const generatedQuiz = response.data.quiz || response.data;

      if (!generatedQuiz.questions?.length) {
        throw new Error("No questions were returned by the server.");
      }

      setQuiz(generatedQuiz);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          error.message ||
          "Quiz generation failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitQuiz() {
    if (!quiz) return;

    if (quiz.questions.some((_, index) => answers[index] === undefined)) {
      setMessage("Please answer all questions before submitting.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await axios.post(
        `${API}/api/quizzes/${quiz._id}/submit`,
        {
          answers: quiz.questions.map((_, index) => answers[index]),
        },
        { headers }
      );

      setResult(response.data.result || response.data);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to submit your quiz."
      );
    } finally {
      setLoading(false);
    }
  }

  function backToDashboard() {
    if (onBack) onBack();
  }

  function logout() {
    if (onLogout) {
      onLogout();
      return;
    }

    localStorage.removeItem("learningToken");
    localStorage.removeItem("learningUser");
    localStorage.removeItem("learningUserInfo");
    localStorage.removeItem("user");
    window.location.href = "/login";
  }

  return (
    <div className="quiz-page">
      {/* Matching Study Notes header */}
      <header className="quiz-header">
        <div className="quiz-brand">
          <div className="quiz-brand-icon">AI</div>

          <div className="quiz-brand-text">
            <h1>AI Learning Assistant</h1>
            <p>AI Quiz Generator</p>
          </div>
        </div>

        <div className="quiz-header-actions">
          <button
            type="button"
            className="quiz-back-btn"
            onClick={backToDashboard}
          >
            ← Back to Dashboard
          </button>

          <button
            type="button"
            className="quiz-logout-btn"
            onClick={logout}
          >
            Logout
          </button>

          <button
            type="button"
            className="quiz-refresh-btn"
            onClick={loadNotes}
            disabled={loading}
          >
            ↻ Refresh Notes
          </button>
        </div>
      </header>

      <main className="quiz-main">
        <section className="quiz-page-heading">
          <div>
            <span className="quiz-eyebrow">
              AI PERSONALIZED LEARNING ASSISTANT
            </span>
            <h2>AI Quiz Generator</h2>
            <p>
              Test your knowledge with personalized quizzes created from your
              study material.
            </p>
          </div>
        </section>

        {message && (
          <div className="quiz-message" role="alert">
            {message}
          </div>
        )}

        {!quiz && (
          <section className="quiz-setup-card">
            <div className="quiz-section-title">
              <div className="quiz-section-icon">✦</div>
              <div>
                <h3>Create Your Quiz</h3>
                <p>Choose your notes and customize your practice.</p>
              </div>
            </div>

            {notes.length === 0 ? (
              <div className="quiz-empty">
                <h3>No study notes found</h3>
                <p>Create a note first, then return to generate your quiz.</p>
                <button
                  className="quiz-primary-btn"
                  onClick={backToDashboard}
                >
                  Back to Dashboard
                </button>
              </div>
            ) : (
              <div className="quiz-form">
                <label htmlFor="quiz-note">Select study note</label>
                <select
                  id="quiz-note"
                  value={selectedNote}
                  onChange={(event) => setSelectedNote(event.target.value)}
                >
                  {notes.map((note) => (
                    <option key={note._id} value={String(note._id)}>
                      {note.title || note.topic || "Untitled note"}
                      {note.subject ? ` — ${note.subject}` : ""}
                    </option>
                  ))}
                </select>

                <label htmlFor="quiz-count">Number of questions</label>
                <select
                  id="quiz-count"
                  value={questionCount}
                  onChange={(event) =>
                    setQuestionCount(Number(event.target.value))
                  }
                >
                  <option value={5}>5 Questions</option>
                  <option value={10}>10 Questions</option>
                  <option value={15}>15 Questions</option>
                </select>

                <label htmlFor="quiz-difficulty">Difficulty level</label>
                <select
                  id="quiz-difficulty"
                  value={difficulty}
                  onChange={(event) => setDifficulty(event.target.value)}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>

                <button
                  className="quiz-primary-btn quiz-generate-btn"
                  onClick={generateQuiz}
                  disabled={loading || !selectedNote}
                >
                  {loading ? "Generating Quiz..." : "✦ Generate Quiz"}
                </button>
              </div>
            )}
          </section>
        )}

        {quiz && !result && (
          <section className="quiz-questions-card">
            <div className="quiz-questions-heading">
              <div>
                <h3>{quiz.title || "Your Practice Quiz"}</h3>
                <p>
                  Answer all {quiz.questions.length} questions to see your
                  result.
                </p>
              </div>
              <span className="quiz-count-badge">
                {Object.keys(answers).length}/{quiz.questions.length} answered
              </span>
            </div>

            {quiz.questions.map((question, questionIndex) => (
              <div className="quiz-question" key={question._id || questionIndex}>
                <h4>
                  {questionIndex + 1}. {question.question}
                </h4>

                <div className="quiz-options">
                  {(question.options || []).map((option, optionIndex) => (
                    <label
                      key={optionIndex}
                      className={`quiz-option ${
                        answers[questionIndex] === optionIndex ? "selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${questionIndex}`}
                        checked={answers[questionIndex] === optionIndex}
                        onChange={() =>
                          setAnswers((previous) => ({
                            ...previous,
                            [questionIndex]: optionIndex,
                          }))
                        }
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            <button
              className="quiz-primary-btn quiz-generate-btn"
              onClick={submitQuiz}
              disabled={loading}
            >
              {loading ? "Submitting..." : "Submit Quiz"}
            </button>
          </section>
        )}

        {result && (
          <section className="quiz-result-card">
            <div className="quiz-result-icon">✓</div>
            <h2>Quiz Completed!</h2>
            <div className="quiz-score">
              {result.score ?? result.correctAnswers ?? 0}
              {" / "}
              {result.totalQuestions ?? quiz?.questions?.length ?? 0}
            </div>
            <p>
              {result.message || "Great work! Keep practicing to improve."}
            </p>
            <button
              className="quiz-primary-btn"
              onClick={() => {
                setQuiz(null);
                setResult(null);
                setAnswers({});
                setMessage("");
              }}
            >
              Create Another Quiz
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
