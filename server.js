const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const port = 3000;

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

// Example skill keywords
const skillKeywords = ["Python","Java","SQL","Excel","Machine Learning","Data Analysis","Leadership"];

// Skill extraction function
function extractSkills(text) {
    let extracted = [];
    skillKeywords.forEach(skill => {
        if(text.toLowerCase().includes(skill.toLowerCase())){
            extracted.push(skill);
        }
    });
    return extracted;
}

// Adaptive pathway generation
function generatePathway(resumeSkills, jdSkills) {
    const missingSkills = jdSkills.filter(skill => !resumeSkills.includes(skill));
    const pathway = missingSkills.map(skill => {
        return { skill, module: `Learn ${skill} basics` };
    });
    return pathway;
}

// Route: File upload
app.post('/upload', upload.fields([{name:'resume'}, {name:'jd'}]), (req, res) => {
    const resumeFile = req.files['resume'][0];
    const jdFile = req.files['jd'][0];

    const resumeText = fs.readFileSync(resumeFile.path, 'utf8');
    const jdText = fs.readFileSync(jdFile.path, 'utf8');

    const resumeSkills = extractSkills(resumeText);
    const jdSkills = extractSkills(jdText);

    const pathway = generatePathway(resumeSkills, jdSkills);

    res.send(renderPathwayHTML(pathway));
});

// Simple HTML renderer for pathway
function renderPathwayHTML(pathway) {
    let html = `<h2>Personalized Learning Pathway:</h2><ul>`;
    pathway.forEach(step => {
        html += `<li><b>${step.skill}</b>: ${step.module}</li>`;
    });
    html += `</ul><a href="/">Go Back</a>`;
    return html;
}

app.listen(port, () => {
    console.log(`Server started at http://localhost:${port}`);
});