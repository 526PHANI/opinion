import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import topicRoutes from './routes/topics';
import commentRoutes from './routes/comments';
import userRoutes from './routes/users';
import authRoutes from './routes/auth';
import notificationRoutes from './routes/notifications';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

// Export io for use in routes
export const getIO = () => io;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const PORT = process.env.PORT || 3001;

app.use('/api/topics', topicRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);

app.get('/', (req, res) => {
    res.send('OPINON API is running');
});

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join_topic', (topicId) => {
        socket.join(`topic_${topicId}`);
        console.log(`User ${socket.id} joined topic ${topicId}`);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

// Auto-generate topics
const generateTopics = async () => {
    try {
        console.log("Generating auto-topics...");
        await fetch(`http://localhost:${PORT}/api/topics/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category: 'movie' })
        });
        await fetch(`http://localhost:${PORT}/api/topics/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category: 'cricket' })
        });
        console.log("Auto-topics generated successfully.");
    } catch (error) {
        console.error("Failed to auto-generate topics:", error);
    }
};

// Generate on startup
generateTopics();

// Generate every 10 minutes
setInterval(generateTopics, 10 * 60 * 1000);

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`GROQ_API_KEY is ${process.env.GROQ_API_KEY ? 'set' : 'NOT set'}`);
});
