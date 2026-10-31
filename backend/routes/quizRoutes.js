
import express from "express";
import mongoose from "mongoose";
import Note from "../models/Note.js";
import Quiz from "../models/Quiz.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Generate and save a quiz from the user's own study note.
router.post("/generate", async (req, res) => {
  try {
    const { noteId, questionCount = 5, difficulty = "medium" } = req.body;

    if (!mongoose.isValidObjectId(noteId)) {
      return res.status(400).json({ message: "Please select a valid study note." });
    }

    const count = Number(questionCount);

    if (!Number.isInteger(count) || count < 3 || count > 10) {
      return res.status(400).json({ message: "Choose between 3 and 10 questions." });
    }

    if (!["easy", "medium", "hard"].includes(difficulty)) {
      return res.status(400).json({ message: "Choose a valid difficulty." });
    }

    const note = await Note.findOne({ _id: noteId, user: req.userId });

    if (!note) {
      return res.status(404).json({ message: "Study note not found." });
    }

    if (!note.content?.trim()) {
      return res.status(400).json({
        message: "This note has no content to generate questions from.",
      });
    }

    const prompt = `
Create exactly ${count} multiple-choice questions from the study material.

Subject: ${note.subject}
Title: ${note.title}
Difficulty: ${difficulty}

Rules:
- Use only facts supported by the material.
- Every question must have four options and exactly one correct answer.
- Make incorrect options plausible.
- Avoid duplicate questions.
- Return only valid JSON, without Markdown.

Use this structure:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Explain why the correct option is right."
    }
  ]
}

correctAnswer must be an integer from 0 to 3, matching the option's zero-based index.

Study material:
${note.content}
`;

    const aiResponse = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "qwen2.5:3b",
        stream: false,
        format: "json",
        prompt,
        options: { temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(180000),
    });

    if (!aiResponse.ok) {
      return res.status(502).json({
        message: "Ollama could not generate the quiz. Check that Ollama is running.",
      });
    }

    const aiData = await aiResponse.json();

    let parsed;
    try {
      parsed = JSON.parse(aiData.response || "");
    } catch {
      return res.status(502).json({
        message: "The AI returned invalid quiz data. Please try again.",
      });
    }

    if (!Array.isArray(parsed.questions) || parsed.questions.length !== count) {
      return res.status(502).json({
        message: "The AI returned the wrong number of questions. Please try again.",
      });
    }

    const questions = [];

    for (const item of parsed.questions) {
      if (
        typeof item.question !== "string" ||
        !item.question.trim() ||
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        !item.options.every(
          (option) => typeof option === "string" && option.trim()
        ) ||
        !Number.isInteger(item.correctAnswer) ||
        item.correctAnswer < 0 ||
        item.correctAnswer > 3 ||
        typeof item.explanation !== "string" ||
        !item.explanation.trim()
      ) {
        return res.status(502).json({
          message: "The AI generated an invalid question. Please try again.",
        });
      }

      questions.push({
        question: item.question.trim(),
        options: item.options.map((option) => option.trim()),
        correctAnswer: item.correctAnswer,
        explanation: item.explanation.trim(),
      });
    }

    const savedQuiz = await Quiz.create({
      user: req.userId,
      note: note._id,
      title: note.title,
      subject: note.subject,
      difficulty,
      questions,
    });

    // Correct answers and explanations are deliberately omitted here.
    return res.status(201).json({
      message: "Quiz generated successfully.",
      quiz: {
        id: savedQuiz._id,
        title: savedQuiz.title,
        subject: savedQuiz.subject,
        difficulty: savedQuiz.difficulty,
        questions: savedQuiz.questions.map((item, index) => ({
          id: String(index),
          question: item.question,
          options: item.options,
        })),
      },
    });
  } catch (error) {
    console.error("Quiz generation error:", error.message);

    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return res.status(504).json({
        message: "Quiz generation took too long. Try shorter study material.",
      });
    }

    return res.status(503).json({
      message: "Unable to connect to Ollama. Check that it is running and qwen2.5:3b is installed.",
    });
  }
});

// Grade the user's answers on the server.
router.post("/:quizId/submit", async (req, res) => {
  try {
    const { quizId } = req.params;
    const { answers } = req.body;

    if (!mongoose.isValidObjectId(quizId)) {
      return res.status(400).json({ message: "Invalid quiz ID." });
    }

    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      return res.status(400).json({ message: "Please submit your answers." });
    }

    const quiz = await Quiz.findOne({
      _id: quizId,
      user: req.userId,
    });

    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const results = quiz.questions.map((question, index) => {
      const submittedAnswer = answers[String(index)];
      const validAnswer =
        Number.isInteger(submittedAnswer) &&
        submittedAnswer >= 0 &&
        submittedAnswer <= 3;

      const isCorrect =
        validAnswer && submittedAnswer === question.correctAnswer;

      return {
        id: String(index),
        question: question.question,
        options: question.options,
        selectedAnswer: validAnswer ? submittedAnswer : null,
        correctAnswer: question.correctAnswer,
        isCorrect,
        explanation: question.explanation,
      };
    });

    const score = results.filter((item) => item.isCorrect).length;

    return res.status(200).json({
      message: "Quiz submitted successfully.",
      result: {
        totalQuestions: results.length,
        correctAnswers: score,
        incorrectAnswers: results.length - score,
        percentage: Math.round((score / results.length) * 100),
        questions: results,
      },
    });
  } catch (error) {
    console.error("Quiz submission error:", error.message);
    return res.status(500).json({
      message: "Unable to submit the quiz. Please try again.",
    });
  }
});

export default router;
