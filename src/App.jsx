import ReactMarkdown from "react-markdown";
import { useState } from "react";
import axios from "axios";
import "./App.css";

const API_URL = "http://localhost:5000";

function App() {
  const [resume, setResume] = useState(null);
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    if (file.type !== "application/pdf") {
      setError("Please select a PDF file.");
      setResume(null);
      return;
    }

    setResume(file);
    setAnalysis("");
    setError("");
  };

  const analyzeResume = async () => {
    if (!resume) {
      setError("Please select a PDF resume first.");
      return;
    }

    setLoading(true);
    setError("");
    setAnalysis("");

    try {
      // --------------------------------
      // STEP 1: Upload PDF
      // --------------------------------

      const formData = new FormData();
      formData.append("resume", resume);

      const uploadResponse = await axios.post(
        `${API_URL}/upload`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const extractedText = uploadResponse.data.text;

      if (!extractedText) {
        throw new Error("Could not extract text from the PDF.");
      }

      console.log("PDF text extracted successfully.");

      // --------------------------------
      // STEP 2: Send text to Gemini
      // --------------------------------

      const analysisResponse = await axios.post(
        `${API_URL}/analyze`,
        {
          resumeText: extractedText,
        }
      );

      const result = analysisResponse.data.analysis;

      if (!result) {
        throw new Error("Gemini returned an empty analysis.");
      }

      setAnalysis(result);

      console.log("Resume analysis completed successfully.");
    } catch (err) {
      console.error("Resume analysis error:", err);

      if (err.response) {
        setError(
          err.response.data?.message ||
            "The backend returned an error."
        );
      } else if (err.request) {
        setError(
          "Backend did not respond. Make sure server.js is running on http://localhost:5000"
        );
      } else {
        setError(err.message || "Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------
  // Extract ATS score from Gemini text
  // --------------------------------

  const getATSScore = () => {
    if (!analysis) return null;

    const match = analysis.match(
      /ATS SCORE[\s\S]{0,100}?\b(\d{1,3})\s*\/\s*100/i
    );

    if (!match) return null;

    return Number(match[1]);
  };

  const atsScore = getATSScore();

  return (
    <div className="app">

      {/* NAVBAR */}
      <nav className="navbar">
        <div className="logo">
          Resume<span>IQ</span>
        </div>

        <button
          className="nav-button"
          onClick={() =>
            document
              .getElementById("upload-section")
              ?.scrollIntoView({
                behavior: "smooth",
              })
          }
        >
          Get Started
        </button>
      </nav>

      {/* HERO */}
      <section className="hero">

        <div className="hero-content">

          <div className="badge">
            AI-POWERED RESUME ANALYZER
          </div>

          <h1>
            Build a Resume
            <br />
            <span>That Gets Noticed.</span>
          </h1>

          <p>
            Upload your resume and get an instant ATS score,
            personalized suggestions, and actionable feedback.
          </p>

          <button
            className="hero-button"
            onClick={() =>
              document
                .getElementById("upload-section")
                ?.scrollIntoView({
                  behavior: "smooth",
                })
            }
          >
            Analyze My Resume
            <span>→</span>
          </button>

        </div>

      </section>

      {/* UPLOAD SECTION */}
      <section
        className="upload-section"
        id="upload-section"
      >

        <div className="section-heading">
          <h2>Upload Your Resume</h2>

          <p>
            Get an AI-powered review of your resume in seconds.
          </p>
        </div>

        <div className="upload-card">

          <label
            htmlFor="resume-upload"
            className="upload-box"
          >

            <div className="upload-icon">
              ↑
            </div>

            <h3>
              Drag & drop your PDF here
            </h3>

            <p>
              or click to browse
            </p>

            <span className="choose-file">
              Choose PDF File
            </span>

            <input
              id="resume-upload"
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              hidden
            />

          </label>

          {/* SELECTED FILE */}
          {resume && (
            <div className="selected-file">
              <span>✓</span>

              <div>
                <strong>Resume selected:</strong>
                <p>{resume.name}</p>
              </div>
            </div>
          )}

          {/* ERROR */}
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {/* ANALYZE BUTTON */}
          <button
            className="analyze-button"
            onClick={analyzeResume}
            disabled={!resume || loading}
          >
            {loading
              ? "Analyzing Resume..."
              : "Analyze My Resume"}
          </button>

        </div>

      </section>

      {/* LOADING */}
      {loading && (
        <section className="loading-section">

          <div className="loader"></div>

          <h2>
            Analyzing Your Resume
          </h2>

          <p>
            Extracting your resume and getting AI-powered
            feedback...
          </p>

        </section>
      )}

      {/* RESULTS */}
      {analysis && !loading && (
        <section className="results-section">

          <div className="section-heading">

            <div className="badge">
              RESUME ANALYSIS
            </div>

            <h2>
              Your Resume Has Been Analyzed
            </h2>

            <p>
              Gemini AI has reviewed your resume using
              general ATS and recruiter standards.
            </p>

          </div>

          {/* STATUS CARDS */}
          <div className="status-grid">

            <div className="status-card">
              <div className="status-icon">✓</div>

              <div>
                <h3>Resume Uploaded</h3>
                <p>{resume?.name}</p>
              </div>
            </div>

            <div className="status-card">
              <div className="status-icon">✓</div>

              <div>
                <h3>Text Extracted</h3>
                <p>
                  Resume content successfully processed.
                </p>
              </div>
            </div>

            <div className="status-card">
              <div className="status-icon">✓</div>

              <div>
                <h3>AI Analysis</h3>
                <p>
                  Gemini AI analysis completed successfully.
                </p>
              </div>
            </div>

          </div>

          {/* ATS SCORE */}
          {atsScore !== null && (
            <div className="score-card">

              <div>
                <p className="score-label">
                  ATS SCORE
                </p>

                <h2>
                  {atsScore}
                  <span>/100</span>
                </h2>
              </div>

              <div className="score-circle">
                {atsScore}
              </div>

            </div>
          )}

          {/* GEMINI ANALYSIS */}
          <div className="analysis-card">

            <div className="analysis-header">

              <div>
                <div className="badge">
                  GEMINI AI ANALYSIS
                </div>

                <h2>
                  Resume Feedback
                </h2>
              </div>

            </div>

            <div className="analysis-content">
  <ReactMarkdown>{analysis}</ReactMarkdown>
</div>
          </div>

        </section>
      )}

      {/* FEATURES */}
      <section className="features-section">

        <div className="section-heading">

          <div className="badge">
            WHY RESUMEIQ?
          </div>

          <h2>
            Everything You Need
          </h2>

        </div>

        <div className="feature-grid">

          <div className="feature-card">

            <div className="feature-number">
              01
            </div>

            <h3>ATS Score</h3>

            <p>
              Understand how your resume performs against
              general Applicant Tracking System standards.
            </p>

          </div>

          <div className="feature-card">

            <div className="feature-number">
              02
            </div>

            <h3>Smart Suggestions</h3>

            <p>
              Get practical AI-powered suggestions to
              improve your resume.
            </p>

          </div>

          <div className="feature-card">

            <div className="feature-number">
              03
            </div>

            <h3>Easy to Use</h3>

            <p>
              Upload your resume and understand your results
              in seconds.
            </p>

          </div>

        </div>

      </section>

      {/* FOOTER */}
      <footer className="footer">

        <p>
          © 2026 ResumeIQ. Built with React.
        </p>

      </footer>

    </div>
  );
}

export default App;