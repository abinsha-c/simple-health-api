// server.js
require('dotenv').config(); // Load the .env variables
const express = require('express');
const cors = require('cors');
const db = require('./database'); // Imports our SQLite setup
const app = express();
const cron = require('node-cron');

// Use the port from .env, or default to 3000 if it's missing
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json()); // Parses JSON requests

// Basic test route
app.get('/api/status', (req, res) => {
    res.json({ message: "SQLite Health API is up and running!" });
});

// Quick route to create a user
app.post('/api/users', (req, res) => {
    const { username, email, password } = req.body;
    const sql = `INSERT INTO users (username, email, password) VALUES (?, ?, ?)`;
    
    // Using SQLite's built-in run command
    db.run(sql, [username, email, password], function(err) {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        res.status(201).json({ id: this.lastID, username, email });
    });
});

// ==========================================
// PILLAR 1: MENTAL HEALTH JOURNALS
// ==========================================

// Create a new journal entry
app.post('/api/journals', (req, res) => {
    const { user_id, title, content, mood_score } = req.body;
    
    const sql = `INSERT INTO journals (user_id, title, content, mood_score) VALUES (?, ?, ?, ?)`;
    
    db.run(sql, [user_id, title, content, mood_score], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(201).json({ 
            id: this.lastID, 
            message: "Journal entry saved successfully!" 
        });
    });
});

// Get all journal entries for a specific user
app.get('/api/journals/:userId', (req, res) => {
    const userId = req.params.userId;
    
    const sql = `SELECT * FROM journals WHERE user_id = ? ORDER BY created_at DESC`;
    
    db.all(sql, [userId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json(rows);
    });
});
// ==========================================
// PILLAR 2: SOCIAL FITNESS FEED
// ==========================================

// Create a new fitness post
app.post('/api/fitness', (req, res) => {
    const { user_id, activity_type, duration_minutes, notes } = req.body;
    
    const sql = `INSERT INTO fitness_posts (user_id, activity_type, duration_minutes, notes) VALUES (?, ?, ?, ?)`;
    
    db.run(sql, [user_id, activity_type, duration_minutes, notes], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(201).json({ 
            id: this.lastID, 
            message: "Workout logged successfully!" 
        });
    });
});

// Get the global social fitness feed (Recent workouts from everyone)
app.get('/api/fitness/feed', (req, res) => {
    // We JOIN the users table to get the username attached to each post
    const sql = `
        SELECT fitness_posts.*, users.username 
        FROM fitness_posts 
        JOIN users ON fitness_posts.user_id = users.id 
        ORDER BY fitness_posts.created_at DESC 
        LIMIT 50
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json(rows);
    });
});
// ==========================================
// PILLAR 3: MEDICATION REMINDERS & CRON JOB
// ==========================================

// Add a new medication reminder
app.post('/api/medications', (req, res) => {
    const { user_id, med_name, dosage, reminder_time } = req.body;
    
    // reminder_time should be in "HH:MM" 24-hour format
    const sql = `INSERT INTO medications (user_id, med_name, dosage, reminder_time) VALUES (?, ?, ?, ?)`;
    
    db.run(sql, [user_id, med_name, dosage, reminder_time], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(201).json({ 
            id: this.lastID, 
            message: "Medication scheduled successfully!" 
        });
    });
});

// Get active medications for a specific user
app.get('/api/medications/:userId', (req, res) => {
    const userId = req.params.userId;
    
    const sql = `SELECT * FROM medications WHERE user_id = ? AND is_active = 1 ORDER BY reminder_time ASC`;
    
    db.all(sql, [userId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json(rows);
    });
});

const PORT = 3000;

// --- THE BACKGROUND SCHEDULER ---
// This runs every single minute ('* * * * *')
cron.schedule('* * * * *', () => {
    const now = new Date();
    
    // Format current time to match our database (HH:MM)
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const currentTime = `${hours}:${minutes}`;

    console.log(`[Scheduler] Checking for meds at ${currentTime}...`);

    // Find users who need to take meds right now
    const sql = `
        SELECT medications.*, users.username, users.email 
        FROM medications 
        JOIN users ON medications.user_id = users.id 
        WHERE reminder_time = ? AND is_active = 1
    `;

    db.all(sql, [currentTime], (err, rows) => {
        if (err) {
            console.error("Cron Database Error:", err.message);
            return;
        }

        if (rows.length > 0) {
            rows.forEach(med => {
                // In a real app, you'd trigger an email or push notification here
                console.log(`\n🔔 REMINDER ALERT!`);
                console.log(`User: ${med.username} (${med.email})`);
                console.log(`Medication: ${med.med_name} (${med.dosage})`);
                console.log(`Time to take your meds!\n`);
            });
        }
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
