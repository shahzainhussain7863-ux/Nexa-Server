// ============================================================
// server.js  — Your Node.js Push Notification Server
// This runs on Render.com (free hosting for Node.js)
// ============================================================

const express = require('express');
const webpush = require('web-push');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();

// ---- ALLOW your Netlify website to talk to this server ----
app.use(cors({
    origin: '*'   // You can later change '*' to your Netlify URL like 'https://nexachat.netlify.app'
}));

app.use(bodyParser.json({ limit: '10mb' }));

// ============================================================
// STEP 1: YOUR VAPID KEYS
// These are like a password between your server and the browser
//
// HOW TO GET YOUR KEYS:
// 1. Open your computer terminal (Command Prompt on Windows)
// 2. Type:  npx web-push generate-vapid-keys
// 3. Copy the two keys it gives you and paste them below
// ============================================================
// 1. We save your keys in these "nicknames" (VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY)
// 1. These are your new correct keys
const VAPID_PUBLIC_KEY = 'BCYhcRVZF2sv2MBBJvWYhjauIpBjdDnYtbdAi-hvkzshKMZLuRxXsYgEMM52OGhADgb6ztC_sihT4jG2WPEOwN8';
const VAPID_PRIVATE_KEY = 'b7RYjRcpW86zgJOUsztWWXiDbEHi1i5d09ywpNUuQaw';

// 2. This part uses those variables automatically
webpush.setVapidDetails(
  'mailto:shahzainhussain7863@gmail.com',
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

// ============================================================
// SIMPLE IN-MEMORY STORAGE
// This saves each user's subscription so we can notify them
// In a real big app you'd use a database, but this works fine
// ============================================================

// subscriptions looks like this:
// { "user123": { endpoint: "...", keys: {...} }, "user456": {...} }
const subscriptions = {};


// ============================================================
// ROUTE 1: Save a user's subscription
// Your HTML calls this when the user first allows notifications
// ============================================================
app.post('/subscribe', (req, res) => {
    const { userId, subscription } = req.body;

    if (!userId || !subscription) {
        return res.status(400).json({ error: 'Missing userId or subscription' });
    }

    // Save this user's subscription
    subscriptions[userId] = subscription;

    console.log(`✅ User subscribed: ${userId}`);
    res.status(201).json({ message: 'Subscribed successfully' });
});


// ============================================================
// ROUTE 2: Send a notification to a specific user
// Your HTML calls this when someone sends a message
// ============================================================
app.post('/notify', async (req, res) => {
    const { targetUserId, senderName, messageText } = req.body;

    if (!targetUserId) {
        return res.status(400).json({ error: 'Missing targetUserId' });
    }

    // Check if the target user has a subscription saved
    const subscription = subscriptions[targetUserId];

    if (!subscription) {
        // User not subscribed yet — that's okay, just skip
        return res.status(200).json({ message: 'User not subscribed, skipping' });
    }

    // Build the notification content
    const payload = JSON.stringify({
        title: `${senderName || 'Someone'} sent you a message`,
        body: messageText ? 
              (messageText.length > 60 ? messageText.substring(0, 60) + '...' : messageText)
              : '📩 New message on Nexa',
        url: '/'
    });

    try {
        // Send the notification!
        await webpush.sendNotification(subscription, payload);
        console.log(`📬 Notification sent to: ${targetUserId}`);
        res.status(200).json({ message: 'Notification sent!' });
    } catch (err) {
        console.error('Push failed:', err.message);

        // If subscription is expired/invalid, remove it
        if (err.statusCode === 410 || err.statusCode === 404) {
            delete subscriptions[targetUserId];
            console.log(`🗑️ Removed expired subscription for: ${targetUserId}`);
        }

        res.status(500).json({ error: err.message });
    }
});


// ============================================================
// ROUTE 3: Health check — just to see if server is running
// Visit your-server-url.render.com/health to test it
// ============================================================
app.get('/health', (req, res) => {
    res.json({ 
        status: 'Nexa Push Server is running! ✅',
        subscribedUsers: Object.keys(subscriptions).length
    });
});


// ============================================================
// START THE SERVER
// Render.com automatically sets the PORT variable
// ============================================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Nexa Push Server running on port ${PORT}`);
});