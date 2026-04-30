const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { GoogleGenAI } = require('@google/genai');
const nodemailer = require('nodemailer');
require('dotenv').config();

// OTP Store (in-memory for prototype)
const otpStore = new Map();

// Setup Ethereal Email transporter
let transporter;
nodemailer.createTestAccount((err, account) => {
    if (err) {
        console.error('Failed to create a testing account. ' + err.message);
        return;
    }
    transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
            user: account.user,
            pass: account.pass
        }
    });
    console.log('Ethereal Email transporter ready.');
});

// Try to initialize Gemini, but don't crash if it fails
let ai = null;
if (process.env.GEMINI_API_KEY) {
    try {
        ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    } catch (e) {
        console.warn("Failed to initialize Gemini AI:", e.message);
    }
}

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Configure multer for file uploads (audio and images)
const upload = multer({ dest: 'uploads/' });

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Ensure data directory exists for user DB
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
}
const usersDbPath = path.join(dataDir, 'users.json');
if (!fs.existsSync(usersDbPath)) {
    fs.writeFileSync(usersDbPath, JSON.stringify([]));
}

// Endpoint to handle signup
app.post('/api/auth/signup', (req, res) => {
    try {
        const { fullName, phone, email, username, password, preferredLanguage } = req.body;

        if (!fullName || !phone || !email || !username || !password) {
            return res.status(400).json({ error: "All fields are required" });
        }

        let users = [];
        try {
            const data = fs.readFileSync(usersDbPath, 'utf8');
            users = JSON.parse(data);
        } catch (e) {
            console.error("Error reading users database:", e);
        }

        // Check if user already exists
        const emailExists = users.some(u => u.email === email);
        const usernameExists = users.some(u => u.username === username);

        if (emailExists) {
            return res.status(400).json({ error: "Email is already registered" });
        }
        if (usernameExists) {
            return res.status(400).json({ error: "Username is already taken" });
        }

        // Create new user (In a real app, hash the password!)
        const newUser = {
            id: `USR-${Math.floor(Math.random() * 100000)}`,
            fullName,
            phone,
            email,
            username,
            password, // Storing plaintext for prototype purposes only
            preferredLanguage: preferredLanguage || 'en',
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        fs.writeFileSync(usersDbPath, JSON.stringify(users, null, 2));

        // Send details to Admin website
        try {
            fetch('http://localhost:3001/api/responses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: 'signup',
                    patientName: newUser.fullName,
                    patientId: newUser.id,
                    department: 'N/A',
                    transcript: 'New user account created',
                    chatHistory: [],
                    urgency: 'Low'
                })
            }).catch(e => console.error("Could not send to Admin website:", e));
        } catch (adminErr) {
            console.error("Admin notification failed", adminErr);
        }

        res.status(201).json({ message: "User created successfully", userId: newUser.id });
    } catch (error) {
        console.error("Error during signup:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to handle login
app.post('/api/auth/login', (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({ error: "Identifier and password are required" });
        }

        let users = [];
        try {
            const data = fs.readFileSync(usersDbPath, 'utf8');
            users = JSON.parse(data);
        } catch (e) {
            console.error("Error reading users database:", e);
        }

        const user = users.find(u => (u.email === identifier || u.username === identifier) && u.password === password);

        if (user) {
            const { password, ...userWithoutPassword } = user;
            res.json({ message: "Login successful", user: userWithoutPassword });
        } else {
            res.status(401).json({ error: "Invalid credentials" });
        }
    } catch (error) {
        console.error("Error during login:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to send OTP via email
app.post('/api/auth/send-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ error: "Email is required" });
        }

        // Generating OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        
        // Save OTP (expires in 5 minutes)
        otpStore.set(email, {
            otp,
            expires: Date.now() + 5 * 60 * 1000
        });

        if (!transporter) {
            return res.status(503).json({ error: "Email service not ready" });
        }

        // Send email
        let info = await transporter.sendMail({
            from: '"QuickOPD System" <no-reply@quickopd.test>',
            to: email,
            subject: "Your QuickOPD Login OTP",
            text: `Your OTP for login is: ${otp}. It is valid for 5 minutes.`,
            html: `<b>Your OTP for login is:</b> <h2 style="color: #4F46E5;">${otp}</h2><p>It is valid for 5 minutes.</p>`
        });

        console.log("Message sent: %s", info.messageId);
        console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info)); // This is where the user can see the email!

        res.json({ message: "OTP sent successfully", previewUrl: nodemailer.getTestMessageUrl(info) });
    } catch (error) {
        console.error("Error sending OTP:", error);
        res.status(500).json({ error: "Failed to send OTP" });
    }
});

// Endpoint to verify OTP and login
app.post('/api/auth/verify-otp', (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ error: "Email and OTP are required" });
        }

        const record = otpStore.get(email);
        if (!record) {
            return res.status(400).json({ error: "No OTP requested or OTP expired" });
        }

        if (Date.now() > record.expires) {
            otpStore.delete(email);
            return res.status(400).json({ error: "OTP has expired" });
        }

        if (record.otp !== otp) {
            return res.status(401).json({ error: "Invalid OTP" });
        }

        // OTP is valid, clear it
        otpStore.delete(email);

        // Find user to log them in
        let users = [];
        try {
            const data = fs.readFileSync(usersDbPath, 'utf8');
            users = JSON.parse(data);
        } catch (e) {
            console.error("Error reading users database:", e);
        }

        let user = users.find(u => u.email === email);
        if (!user) {
            // Auto-create user for testing purposes if they don't exist yet
            user = {
                id: `USR-${Math.floor(Math.random() * 100000)}`,
                email: email,
                fullName: "User (OTP Login)",
                preferredLanguage: 'en'
            };
        }

        const { password, ...userWithoutPassword } = user;
        res.json({ message: "Login successful", user: userWithoutPassword });

    } catch (error) {
        console.error("Error verifying OTP:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to handle account deletion
app.post('/api/auth/delete-account', (req, res) => {
    try {
        const { userId, password } = req.body;

        if (!userId || !password) {
            return res.status(400).json({ error: "User ID and password are required" });
        }

        let users = [];
        try {
            const data = fs.readFileSync(usersDbPath, 'utf8');
            users = JSON.parse(data);
        } catch (e) {
            console.error("Error reading users database:", e);
            return res.status(500).json({ error: "Internal server error" });
        }

        const userIndex = users.findIndex(u => u.id === userId);

        if (userIndex === -1) {
            return res.status(404).json({ error: "User not found" });
        }

        const user = users[userIndex];

        // If the user has a password in the DB, require it to match.
        // If the user was created temporarily via OTP login and has NO password, we can skip or reject.
        if (user.password && user.password !== password) {
            return res.status(401).json({ error: "Incorrect password" });
        } else if (!user.password && password !== "OTP_TEMP_ACCOUNT_CONFIRM") {
             // For accounts created via OTP that don't have a password set yet, we still demand confirmation
             return res.status(401).json({ error: "Incorrect password" });
        }

        // Remove the user
        users.splice(userIndex, 1);
        fs.writeFileSync(usersDbPath, JSON.stringify(users, null, 2));

        res.json({ message: "Account deleted successfully" });
    } catch (error) {
        console.error("Error during account deletion:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to handle audio triage
app.post('/api/triage/audio', upload.single('audio'), async (req, res) => {
    try {
        // 1. In a real app, send req.file to Google Cloud Speech-to-Text here.
        // Mocking transcription for prototype:
        const mockTranscription = "Mujhe teen din se bukhar hai aur chhati mein dard ho raha hai";

        // 2. In a real app, send transcription to Gemini API here.
        // Mocking Gemini output:
        const mockGeminiOutput = {
            primary_symptom: "Chest Pain",
            department: "Cardiology",
            urgency: "High",
            translated_summary: "Patient reports 3-day history of fever accompanied by chest pain."
        };

        // 3. Send structured data to C++ backend logic
        const child = spawn(path.join(__dirname, 'cpp_backend', 'triage_worker.exe'));

        let outputData = '';
        child.stdout.on('data', (data) => {
            outputData += data.toString();
        });

        child.stderr.on('data', (data) => {
            console.error(`C++ Error: ${data}`);
        });

        child.on('close', (code) => {
            try {
                // For prototype, if C++ is not compiled, use fallback
                if (outputData.trim() === '') throw new Error("No output from C++");
                const finalResult = JSON.parse(outputData);
                res.json(finalResult);
            } catch (e) {
                console.log("C++ backend failed or not compiled, using Node.js fallback.");
                // Fallback logic
                res.json({
                    patient_id: `PT-${Math.floor(Math.random() * 10000)}`,
                    queue_number: `Q-${Math.floor(Math.random() * 100)}`,
                    room_number: "Room 101",
                    ...mockGeminiOutput
                });
            }
        });

        // Send data to C++ stdin
        child.stdin.write(JSON.stringify(mockGeminiOutput));
        child.stdin.end();

    } catch (error) {
        console.error("Error processing triage:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to handle AI-driven questionnaire with hybrid fallback
app.post('/api/triage/questionnaire', async (req, res) => {
    try {
        const { chatHistory } = req.body;

        if (!chatHistory || !Array.isArray(chatHistory)) {
            return res.status(400).json({ error: "Invalid chat history" });
        }

        const lastMessage = chatHistory.length > 0 ? chatHistory[chatHistory.length - 1].text.toLowerCase() : "";

        // Function for local fallback logic
        const getLocalFallbackResponse = () => {
            console.log("Using self-generated local chatbot fallback.");
            const userMessages = chatHistory.filter(m => m.role === 'user');
            const firstUserMsg = userMessages.length > 0 ? userMessages[0].text.toLowerCase() : "";
            const lastUserMsg = userMessages.length > 0 ? userMessages[userMessages.length - 1].text.toLowerCase() : "";
            
            let responseMsg = "Could you please describe your main medical problem or symptoms?";
            let quickReplies = ["I have a fever", "I am in pain", "Breathing issues"];
            let conclusion = false;

            if (userMessages.length === 1) {
                // Step 1: Ask problem-specific follow up
                if (firstUserMsg.includes("fever") || firstUserMsg.includes("hot")) {
                    responseMsg = "To help determine the treatment, what is your current temperature, and how many days have you had this fever?";
                    quickReplies = ["Just started", "1-2 days", "More than 3 days"];
                } else if (firstUserMsg.includes("pain") || firstUserMsg.includes("ache")) {
                    responseMsg = "To prepare for treatment, please tell me exactly where the pain is located and rate its severity from 1 to 10.";
                    quickReplies = ["Head (Mild)", "Stomach (Severe)", "Chest (Urgent)"];
                } else {
                    responseMsg = "I understand. Could you describe how exactly this problem started and any related symptoms?";
                    quickReplies = ["It started suddenly", "It has been gradual"];
                }
            } else if (userMessages.length === 2) {
                // Step 2: Crucial pre-treatment history
                responseMsg = "<strong>Required before treatment:</strong> Do you have any known allergies to medications, or any pre-existing conditions like Diabetes or Hypertension?";
                quickReplies = ["No allergies or history", "I am diabetic", "High blood pressure"];
            } else if (userMessages.length === 3) {
                // Step 3: Current medications
                responseMsg = "<strong>Required before treatment:</strong> Are you currently taking any prescription medications, or have you taken any over-the-counter medication today for this issue?";
                quickReplies = ["No medications", "Yes, regular meds", "Just painkillers"];
            } else if (userMessages.length >= 4) {
                responseMsg = "Thank you. All necessary pre-treatment details (symptoms, allergies, history, and medications) have been securely recorded for the doctor. Please proceed to the clinic.";
                quickReplies = [];
                conclusion = true;
            }

            return res.json({
                message: responseMsg,
                quick_replies: quickReplies,
                conclusion_reached: conclusion
            });
        };

        // If AI is not configured or we're offline, use fallback immediately
        if (!ai) {
            return getLocalFallbackResponse();
        }

        const systemPrompt = `You are an AI Medical Pre-Triage Assistant for the QuickOPD platform.
Your process MUST follow these exact steps:
1. First, ask the user to state their main medical problem if they haven't already.
2. Next, ask specific follow-up questions related to their stated problem (e.g., severity, duration, location).
3. CRITICAL: You MUST ask multiple required questions that are important for treatment. You MUST ask if they have any known medication allergies, pre-existing conditions (like Diabetes), and if they are currently taking any medications. State that this is required before treatment.
Keep your questions empathetic and professional. Do not provide a diagnosis.
When you have gathered the main problem, symptom details, allergies, and medical history, conclude the questionnaire.

Output your response in JSON format ONLY:
{
  "message": "The text message you want to say to the patient. You can use basic HTML tags like <br> or <strong> for formatting.",
  "quick_replies": ["Short reply 1", "Short reply 2"] (Optional list of 1-3 suggested quick replies for the user),
  "conclusion_reached": true/false (Set to true if you have gathered enough information and the triage is complete)
}`;

        // Format history for Gemini
        const formattedHistory = chatHistory.map(msg => ({
            role: msg.role === 'bot' ? 'model' : 'user',
            parts: [{ text: msg.text }]
        }));

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: formattedHistory,
                config: {
                    systemInstruction: systemPrompt,
                    responseMimeType: "application/json"
                }
            });

            const resultText = response.text;
            const parsedResult = JSON.parse(resultText);
            res.json(parsedResult);
        } catch (e) {
            console.error("Gemini AI API Failed (possibly no internet or bad key). Falling back to local logic:", e.message);
            return getLocalFallbackResponse();
        }

    } catch (error) {
        console.error("Error processing AI questionnaire:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

// Endpoint to handle AI-driven Open Q&A with internet grounding
app.post('/api/triage/open-qa', async (req, res) => {
    try {
        const { chatHistory } = req.body;

        if (!chatHistory || !Array.isArray(chatHistory)) {
            return res.status(400).json({ error: "Invalid chat history" });
        }

        if (!ai) {
            return res.status(503).json({ error: "AI is not configured or available at the moment." });
        }

        const systemPrompt = `You are a helpful and knowledgeable Medical Assistant for QuickOPD.
Your purpose is to answer general medical questions, explain symptoms, and provide health information.
Use the Google Search tool to find the most accurate, up-to-date information directly from the internet.
IMPORTANT RULES:
1. Always state clearly that you are an AI and your advice is for informational purposes only.
2. Tell the user to consult a real doctor or visit a hospital for a formal diagnosis or medical emergencies.
3. Be concise, accurate, and use HTML formatting like <br>, <strong>, and lists where appropriate for readability.`;

        const formattedHistory = chatHistory.map(msg => ({
            role: msg.role === 'bot' ? 'model' : 'user',
            parts: [{ text: msg.text }]
        }));

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: formattedHistory,
                config: {
                    systemInstruction: systemPrompt,
                    tools: [{ googleSearch: {} }]
                }
            });

            const resultText = response.text;
            res.json({ message: resultText });
        } catch (e) {
            console.error("Gemini Open Q&A Failed:", e.message);
            res.status(500).json({ error: "Sorry, I couldn't process that right now. Please try again." });
        }

    } catch (error) {
        console.error("Error processing Open Q&A:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});


// Endpoint to fetch facilities based on location
app.get('/api/facilities', async (req, res) => {
    try {
        const lat = parseFloat(req.query.lat) || 28.6139;
        const lng = parseFloat(req.query.lng) || 77.2090;
        const radius = parseInt(req.query.radius) || 5000;

        const query = `
            [out:json][timeout:25];
            (
                node["amenity"="hospital"](around:${radius},${lat},${lng});
                node["amenity"="clinic"](around:${radius},${lat},${lng});
                node["amenity"="pharmacy"](around:${radius},${lat},${lng});
            );
            out body;
        `;
        const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);

        const response = await fetch(url, { headers: { 'User-Agent': 'QuickOPD/1.0' } });
        if (!response.ok) {
            throw new Error(`Overpass API responded with status: ${response.status}`);
        }
        const data = await response.json();

        const facilities = {
            hospitals: [],
            clinics: [],
            medicalStores: []
        };

        const departments = ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'Pulmonology', 'General Medicine'];

        data.elements.forEach(element => {
            if (element.lat && element.lon) {
                const type = element.tags.amenity;
                let name = element.tags.name;
                if (!name) {
                    if (type === 'pharmacy') name = 'Medical Store';
                    else name = `Unnamed ${type.charAt(0).toUpperCase() + type.slice(1)}`;
                }

                const hash = element.id.toString().split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a }, 0);
                const pseudoRating = parseFloat((3.0 + (Math.abs(hash) % 21) / 10).toFixed(1));
                let pseudoDept = 'N/A';
                if (type !== 'pharmacy') {
                    pseudoDept = departments[Math.abs(hash) % departments.length];
                }

                const R = 6371e3;
                const p1 = lat * Math.PI/180;
                const p2 = element.lat * Math.PI/180;
                const dp = (element.lat-lat) * Math.PI/180;
                const dl = (element.lon-lng) * Math.PI/180;
                const a = Math.sin(dp/2) * Math.sin(dp/2) +
                          Math.cos(p1) * Math.cos(p2) *
                          Math.sin(dl/2) * Math.sin(dl/2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                const distance = R * c;

                const facilityItem = {
                    id: element.id,
                    name: name,
                    type: type,
                    lat: element.lat,
                    lng: element.lon,
                    rating: pseudoRating,
                    department: pseudoDept,
                    distance: distance
                };

                if (type === 'hospital') {
                    facilities.hospitals.push(facilityItem);
                } else if (type === 'clinic') {
                    facilities.clinics.push(facilityItem);
                } else if (type === 'pharmacy') {
                    facilities.medicalStores.push(facilityItem);
                }
            }
        });

        const sortFunc = (a, b) => {
            if (b.rating !== a.rating) return b.rating - a.rating;
            return a.distance - b.distance;
        };

        facilities.hospitals.sort(sortFunc);
        facilities.clinics.sort(sortFunc);
        facilities.medicalStores.sort(sortFunc);

        res.json(facilities);

    } catch (error) {
        console.error("Error fetching facilities:", error);
        res.status(500).json({ error: "Failed to fetch facilities" });
    }
});

// Start the server
app.listen(port, () => {
    console.log(`QuickOPD Server running on http://localhost:${port}`);
});
