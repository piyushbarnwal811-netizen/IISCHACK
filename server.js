const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');
const express = require('express');
const { IncomingForm } = require('formidable');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const port = 3000;

const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(express.static('public'));

// 🔑 Gemini Config
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-2.5-flash";

// 📄 File Reader
async function getText(file) {
    const ext = file.originalname.split('.').pop().toLowerCase();

    if (ext === 'pdf') {
        const data = await pdfParse(fs.readFileSync(file.path));
        return data.text;

    } else if (ext === 'docx') {
        const result = await mammoth.extractRawText({ path: file.path });
        return result.value;

    } else {
        return fs.readFileSync(file.path, 'utf8');
    }
}

// 🤖 Gemini Analysis
async function analyzeWithGemini(resumeText, jdText) {

    if (!GEMINI_API_KEY) {
        return "<h3>❌ Gemini API Key missing</h3>";
    }

    try {
        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: MODEL });

        const prompt = `
You are an expert HR professional and career coach.

Analyze the resume against the job description.

RESUME:
${resumeText}

JOB DESCRIPTION:
${jdText}

Give output in clean HTML format.

Include:
1. Candidate Summary
2. Match Score (%) with reason
3. Key Strengths
4. Missing Skills / Gaps
5. Improvement Suggestions
6. 7-Day Action Plan

Rules:
- Use only HTML tags (<h2>, <h3>, <p>, <ul>, <li>)
- No markdown, no code blocks
- Make it professional and structured
`;

        const result = await model.generateContent(prompt);
        let output = result.response.text();

        // Clean unwanted ```
        output = output.replace(/```/g, "");

        return output;

    } catch (err) {
        console.log(err);
        return "<h3>❌ Gemini Error</h3>";
    }
}

// 🎯 Upload Route
// Wrap Gemini HTML into styled sections
function wrapOutput(html) {
    if (!html || typeof html !== 'string') return '';
    const parts = html.split(/(?=<h2>)/g).filter(Boolean);
    if (parts.length <= 1) return html;
    return parts.map(p => `<section class="block">${p}</section>`).join('\n');
}


app.post('/upload', (req, res) => {

    const form = new IncomingForm({
        uploadDir,
        keepExtensions: true
    });

    form.parse(req, async (err, fields, files) => {
        try {
            const resume = files.resume?.[0] || files.resume;
            const jd = files.jd?.[0] || files.jd;

            if (!resume || !jd) {
                return res.send("❌ Please upload both Resume & Job Description");
            }

            const resumeText = await getText({
                originalname: resume.originalFilename,
                path: resume.filepath
            });

            const jdText = await getText({
                originalname: jd.originalFilename,
                path: jd.filepath
            });

            console.log("📄 Resume length:", resumeText.length);
            console.log("📄 JD length:", jdText.length);

            // 🤖 Gemini Analysis
            const geminiOutput = await analyzeWithGemini(resumeText, jdText);

            res.send(`
                <!doctype html>
                <html lang=\"en\">
                <head>
                    <meta charset=\"utf-8\" />
                    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
                    <title>AI Resume Analyzer (Gemini)</title>
                    <style>
                        :root{
                            --bg:#0f141a;
                            --bg-2:#151c24;
                            --card:#111821;
                            --accent:#ffb703;
                            --accent-2:#219ebc;
                            --text:#eaf2ff;
                            --muted:#9fb3c8;
                        }
                        *{box-sizing:border-box}
                        body{
                            margin:0;
                            font-family:\"Inter\",\"Segoe UI\",system-ui,-apple-system,sans-serif;
                            color:var(--text);
                            background:
                                radial-gradient(1200px 500px at 10% -10%, rgba(33,158,188,.25), transparent 60%),
                                radial-gradient(1200px 600px at 90% -20%, rgba(255,183,3,.25), transparent 60%),
                                linear-gradient(180deg, var(--bg), #0b1117 70%);
                            min-height:100vh;
                        }
                        .page{
                            max-width:1100px;
                            margin:0 auto;
                            padding:48px 20px 72px;
                        }
                        .hero{
                            background:linear-gradient(135deg, rgba(255,183,3,.15), rgba(33,158,188,.15));
                            border:1px solid rgba(255,255,255,.08);
                            border-radius:20px;
                            padding:28px 28px 24px;
                            position:relative;
                            overflow:hidden;
                            box-shadow:0 20px 50px rgba(0,0,0,.35);
                        }
                        .hero h1{
                            margin:0 0 8px;
                            font-size:28px;
                            letter-spacing:.2px;
                        }
                        .hero p{
                            margin:0;
                            color:var(--muted);
                            font-size:14px;
                        }
                        .badges{
                            margin-top:14px;
                            display:flex;
                            gap:10px;
                            flex-wrap:wrap;
                        }
                        .badge{
                            font-size:12px;
                            padding:6px 10px;
                            border-radius:999px;
                            background:rgba(255,255,255,.08);
                            border:1px solid rgba(255,255,255,.08);
                        }
                        .content{
                            margin-top:26px;
                            background:var(--card);
                            border:1px solid rgba(255,255,255,.08);
                            border-radius:20px;
                            padding:26px;
                            box-shadow:0 24px 60px rgba(0,0,0,.35);
                        }
                        .content h2{
                            font-size:20px;
                            margin:18px 0 10px;
                            color:var(--accent);
                        }
                        .content h3{
                            font-size:16px;
                            margin:16px 0 8px;
                            color:var(--accent-2);
                        }
                        .content p, .content li{
                            color:var(--text);
                            line-height:1.6;
                        }
                        .content ul{
                            margin:8px 0 16px 18px;
                        }

                        .content .block{
                            padding:18px 18px 10px;
                            border:1px solid rgba(255,255,255,.06);
                            border-radius:16px;
                            background:linear-gradient(180deg, rgba(255,255,255,.03), rgba(255,255,255,.01));
                            margin-bottom:14px;
                        }
                        .content .block:last-child{margin-bottom:0}
                        .content h2{
                            font-size:18px;
                            margin:0 0 8px;
                            color:var(--accent);
                            text-transform:uppercase;
                            letter-spacing:.8px;
                        }
                        .content h3{margin:12px 0 6px}
                        .content p{margin:8px 0}
                        .content ul{padding-left:18px}
                        .content li{margin:6px 0}
                        .footer{
                            margin-top:24px;
                            display:flex;
                            align-items:center;
                            justify-content:space-between;
                            gap:12px;
                            flex-wrap:wrap;
                        }
                        .back{
                            display:inline-block;
                            padding:10px 14px;
                            border-radius:12px;
                            text-decoration:none;
                            color:#0b1117;
                            background:var(--accent);
                            font-weight:600;
                            transition:transform .15s ease, box-shadow .15s ease;
                        }
                        .back:hover{
                            transform:translateY(-1px);
                            box-shadow:0 10px 24px rgba(255,183,3,.25);
                        }
                        .note{
                            color:var(--muted);
                            font-size:12px;
                        }
                    </style>
                </head>
                <body>
                    <div class=\"page\">
                        <div class=\"hero\">
                            <h1>AI Resume Analyzer (Gemini)</h1>
                            <p>Professional resume-to-JD alignment report with actionable insights.</p>
                            <div class=\"badges\">
                                <span class=\"badge\">Smart Summary</span>
                                <span class=\"badge\">Match Score</span>
                                <span class=\"badge\">Skills Gap</span>
                                <span class=\"badge\">7-Day Plan</span>
                            </div>
                        </div>
                        <div class=\"content\">
                            ${wrapOutput(geminiOutput)}
                        </div>
                        <div class=\"footer\">
                            <a class=\"back\" href=\"/\">Go Back</a>
                            <div class=\"note\">Tip: Provide a detailed JD for more accurate scoring.</div>
                        </div>
                    </div>
                </body>
                </html>
            `);

        } catch (e) {
            console.log(e);
            res.send("❌ Error: " + e.message);
        }
    });
});

// 🚀 Start Server
app.listen(port, () => {
    console.log("Server running at http://localhost:3000");
});
