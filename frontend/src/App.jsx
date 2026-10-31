
import { useState } from "react";
import axios from "axios";
import "./App.css";
import Notes from "./Notes";
import Quiz from "./Quiz";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("learningToken") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("learningUser") ||
          localStorage.getItem("learningUserInfo") ||
          "null"
      );
    } catch {
      return null;
    }
  });

  const [page, setPage] = useState("dashboard");
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function handleLogout() {
    localStorage.removeItem("learningToken");
    localStorage.removeItem("learningUser");
    localStorage.removeItem("learningUserInfo");
    localStorage.removeItem("user");

    setToken("");
    setUser(null);
    setPage("dashboard");
    setMode("login");
    setPassword("");
    setMessage("");
  }

  async function handleAuth(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const endpoint =
        mode === "register"
          ? `${API}/api/auth/register`
          : `${API}/api/auth/login`;

      const payload =
        mode === "register"
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const response = await axios.post(endpoint, payload);
      const data = response.data;

      const receivedToken = data.token || data.accessToken;
      const receivedUser =
        data.user || data.userInfo || data.data?.user || null;

      if (!receivedToken) {
        throw new Error(
          "The server did not return a token. Check your backend authentication response."
        );
      }

      localStorage.setItem("learningToken", receivedToken);

      if (receivedUser) {
        localStorage.setItem("learningUser", JSON.stringify(receivedUser));
        setUser(receivedUser);
      } else {
        setUser({ name: name.trim(), email: email.trim() });
      }

      setToken(receivedToken);
      setPage("dashboard");
      setPassword("");
      setMessage("");
    } catch (error) {
      console.error("Authentication error:", error);

      setMessage(
        error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Login failed. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="app-auth-page">
        <div className="app-auth-card">
          <div className="app-logo">AI</div>

          <h1>AI Learning Assistant</h1>
          <p className="app-auth-subtitle">
            Your personal companion for smarter learning.
          </p>

          <div className="app-auth-tabs">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setMessage("");
              }}
            >
              Login
            </button>

            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setMessage("");
              }}
            >
              Register
            </button>
          </div>

          {message && (
            <div className="app-message" role="alert">
              {message}
            </div>
          )}

          <form onSubmit={handleAuth}>
            {mode === "register" && (
              <label>
                Full name
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
              />
            </label>

            <button
              className="app-primary-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : mode === "register"
                  ? "Create Account"
                  : "Login"}
            </button>
          </form>

          <p className="app-auth-footer">
            Learn better. Practice smarter. Grow faster.
          </p>
        </div>
      </div>
    );
  }

  if (page === "notes") {
    return (
      <div className="app-page">
        <header className="app-header">
          <div className="app-header-brand">
            <div className="app-logo small">AI</div>
            <div>
              <h1>AI Learning Assistant</h1>
              <p>Study Notes</p>
            </div>
          </div>

          <div className="app-header-actions">
            <button
              className="app-secondary-button"
              onClick={() => setPage("dashboard")}
            >
              ← Back to Dashboard
            </button>

            <button
              className="app-logout-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </header>

        <Notes
          onBack={() => setPage("dashboard")}
          onLogout={handleLogout}
        />
      </div>
    );
  }

  if (page === "quiz") {
    return (
      <Quiz
        onBack={() => setPage("dashboard")}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="app-page">
      <header className="app-header">
        <div className="app-header-brand">
          <div className="app-logo small">AI</div>
          <div>
            <h1>AI Learning Assistant</h1>
            <p>Your personalized learning workspace</p>
          </div>
        </div>

        <div className="app-header-actions">
          <span className="app-user">
            {user?.name || user?.username || user?.email || email || "Student"}
          </span>

          <button className="app-logout-button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="app-dashboard">
        <section className="app-welcome">
          <span className="app-eyebrow">YOUR LEARNING SPACE</span>
          <h2>
            Welcome back,{" "}
            {user?.name || user?.username || "Learner"}!
          </h2>
          <p>
            Organize your study material, generate quizzes, and improve your
            understanding with AI.
          </p>
        </section>

        <section className="app-feature-grid">
          <article className="app-feature-card">
            <div className="app-feature-icon notes-icon">📝</div>
            <h3>Study Notes</h3>
            <p>
              Create, review, and organize your study notes in one place.
            </p>
            <button
              className="app-primary-button"
              onClick={() => setPage("notes")}
            >
              Open Study Notes →
            </button>
          </article>

          <article className="app-feature-card">
            <div className="app-feature-icon quiz-icon">🎯</div>
            <h3>AI Quiz Generator</h3>
            <p>
              Generate practice questions from your saved study notes and test
              what you have learned.
            </p>
            <button
              className="app-primary-button"
              onClick={() => setPage("quiz")}
            >
              Start a Quiz →
            </button>
          </article>

          <article className="app-feature-card">
            <div className="app-feature-icon learn-icon">🤖</div>
            <h3>AI Learning Support</h3>
            <p>
              Use your study notes and quizzes to build a consistent learning
              routine.
            </p>
            <button
              className="app-secondary-button"
              onClick={() => setPage("notes")}
            >
              Explore Notes →
            </button>
          </article>
        </section>

        <footer className="app-footer">
          AI Personalized Learning Assistant · Learn at your own pace
        </footer>
      </main>
    </div>
  );
}
