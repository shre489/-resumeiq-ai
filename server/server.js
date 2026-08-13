require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const { GoogleGenAI } = require("@google/genai");
const { PDFParse } = require("pdf-parse");

const app = express();
const PORT = 5000;

// ------------------------------------
// MIDDLEWARE
// ------------------------------------

app.use(cors());
app.use(express.json());

// ------------------------------------
// FILE UPLOAD CONFIGURATION
// ------------------------------------

const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});

// ------------------------------------
// GEMINI CONFIGURATION
// ------------------------------------

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// ------------------------------------
// TEST ROUTE
// ------------------------------------

app.get("/", (req, res) => {
  res.json({
    message: "ResumeIQ backend is running!",
  });
});

// ------------------------------------
// 1. UPLOAD RESUME + EXTRACT PDF TEXT
// ------------------------------------

app.post("/upload", upload.single("resume"), async (req, res) => {
  let filePath = null;
  let parser = null;

  try {
    // Check file
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a PDF resume.",
      });
    }

    filePath = req.file.path;

    console.log("Uploaded file:", req.file.originalname);
    console.log("File type:", req.file.mimetype);

    // --------------------------------
    // Check PDF type
    // --------------------------------

    if (req.file.mimetype !== "application/pdf") {
      return res.status(400).json({
        message: "Only PDF files are supported.",
      });
    }

    // --------------------------------
    // Read PDF file
    // --------------------------------

    const pdfBuffer = fs.readFileSync(filePath);

    console.log("PDF file read successfully.");

    // --------------------------------
    // NEW PDF-PARSE V2 API
    // --------------------------------

    parser = new PDFParse({
      data: pdfBuffer,
    });

    const result = await parser.getText();

    const resumeText = result.text.trim();

    console.log("PDF text extraction completed.");

    // --------------------------------
    // Check extracted text
    // --------------------------------

    if (!resumeText) {
      return res.status(400).json({
        message:
          "Could not extract text from this PDF. Please make sure the PDF contains selectable text.",
      });
    }

    console.log("Resume text extracted successfully.");
    console.log("Extracted characters:", resumeText.length);

    // --------------------------------
    // Send response
    // --------------------------------

    res.json({
      message: "Resume uploaded and text extracted successfully!",
      fileName: req.file.originalname,
      text: resumeText,
    });
  } catch (error) {
    console.error("PDF extraction error:", error);

    res.status(500).json({
      message: "Failed to extract resume text.",
      error: error.message,
    });
  } finally {
    // --------------------------------
    // Destroy PDF parser
    // --------------------------------

    if (parser) {
      try {
        await parser.destroy();
      } catch (error) {
        console.error("Parser cleanup error:", error.message);
      }
    }

    // --------------------------------
    // Delete temporary uploaded file
    // --------------------------------

    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        console.log("Temporary uploaded file deleted.");
      } catch (deleteError) {
        console.error(
          "Could not delete temporary file:",
          deleteError.message
        );
      }
    }
  }
});

// ------------------------------------
// 2. GENERAL RESUME ANALYSIS
// ------------------------------------

app.post("/analyze", async (req, res) => {
  try {
    const { resumeText } = req.body;

    // --------------------------------
    // Validate resume text
    // --------------------------------

    if (!resumeText || !resumeText.trim()) {
      return res.status(400).json({
        message: "Resume text is required.",
      });
    }

    console.log("Starting Gemini analysis...");

    // --------------------------------
    // GEMINI PROMPT
    // --------------------------------

    const prompt = `
You are an expert professional resume reviewer and ATS evaluator.

Analyze the following resume as a GENERAL resume.

VERY IMPORTANT RULES:

1. Do NOT assume the candidate is applying for Frontend Developer.
2. Do NOT assume the candidate is applying for Backend Developer.
3. Do NOT assume the candidate is applying for Software Engineer.
4. Do NOT assume the candidate is applying for Data Analyst.
5. Do NOT assume the candidate is applying for Sales, HR, Marketing, Finance, or any other specific profession.
6. Do NOT penalize the candidate for not having skills that belong to a different profession.
7. First understand what the candidate actually does based on their education, skills, work experience, projects, certifications, and achievements.
8. Identify the career areas and job profiles that naturally match THIS resume.
9. Evaluate the resume according to general ATS and recruiter standards.
10. Do not compare the resume against a job description because no job description has been provided.
11. Do not tell a Sales professional that they need React.
12. Do not tell a Frontend Developer that they need Sales skills.
13. Missing keywords must be relevant to the candidate's actual career/profile.
14. The ATS score should reflect the quality and completeness of THIS resume, not its suitability for an arbitrary job.
15. Be honest and balanced.

Evaluate these areas:

- ATS readability
- Resume structure
- Professional summary
- Skills section
- Work experience
- Projects, if present
- Education
- Certifications
- Achievements
- Quantifiable results
- Relevant keywords
- Formatting
- Clarity
- Grammar and wording
- Career/profile consistency
- Overall recruiter impression

Return your analysis using the following structure:

### ATS SCORE

Give an overall score from 0 to 100.

Briefly explain why the score was given.

### LIKELY JOB PROFILES

Identify 3 to 5 job profiles or career areas that naturally match this resume.

### STRENGTHS

Give exactly 3 important strengths.

### WEAKNESSES

Give exactly 3 important weaknesses.

### IMPROVEMENT SUGGESTIONS

Give exactly 5 practical and specific suggestions.

### MISSING KEYWORDS

Give important keywords that are relevant to the candidate's current career/profile.

Do NOT suggest unrelated technical keywords.

### ATS & FORMATTING ISSUES

Mention any problems with:

- formatting
- dates
- section organization
- keyword usage
- wording
- readability
- unnecessary information

If there are no major issues, say so.

### PROFESSIONAL SUMMARY REVIEW

Explain whether the current summary is effective.

### IMPROVED PROFESSIONAL SUMMARY

Write a better professional summary based ONLY on the candidate's actual background.

Do not invent skills, experience, companies, degrees, certifications, or achievements.

### FINAL RECRUITER ASSESSMENT

Give a short recruiter-style assessment of the resume.

Mention what kind of candidate this resume currently represents and the most important thing the candidate should improve.

Resume:

${resumeText}
`;

    // --------------------------------
    // GEMINI API
    // --------------------------------

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    const analysis = response.text;

    console.log("Gemini analysis completed successfully.");

    // --------------------------------
    // SEND ANALYSIS
    // --------------------------------

    res.json({
      message: "Resume analyzed successfully!",
      analysis: analysis,
    });
  } catch (error) {
    console.error("Gemini analysis error:", error);

    res.status(500).json({
      message: "Failed to analyze resume.",
      error: error.message,
    });
  }
});

// ------------------------------------
// START SERVER
// ------------------------------------

app.listen(PORT, () => {
  console.log(`ResumeIQ server running on http://localhost:${PORT}`);
});