const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const chokidar = require('chokidar');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3010;
const DATA_DIR = path.join(__dirname, '../user-data');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const PROGRESS_FILE = path.join(DATA_DIR, 'progress.json');

// Load config
let config = {};
if (fs.existsSync(CONFIG_FILE)) {
    try {
        config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    } catch (e) {
        console.error('Failed to load config:', e);
    }
}

let COURSE_ROOT = config.courseRoot || process.env.COURSE_ROOT || path.join(__dirname, '../courses');

// Middleware
app.use(cors());
app.use(express.json());

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Ensure progress file exists
if (!fs.existsSync(PROGRESS_FILE)) {
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify({}));
}

// Helper to naturally sort strings (handles "1-Intro", "10-Advanced")
const naturalSort = (a, b) => {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
};

// Recursive scan function
const scanDirectory = (dirPath) => {
    console.log('Scanning:', dirPath);
    if (!fs.existsSync(dirPath)) {
        console.log('Directory does not exist:', dirPath);
        return [];
    }
    const items = fs.readdirSync(dirPath, { withFileTypes: true });
    console.log('Found items:', items.map(i => i.name));
    const result = [];

    for (const item of items) {
        if (item.name.startsWith('.')) continue; // Skip hidden files

        const fullPath = path.join(dirPath, item.name);
        const relativePath = path.relative(COURSE_ROOT, fullPath);

        if (item.isDirectory()) {
            const children = scanDirectory(fullPath);
            // Only add directories if they have content or are part of the structure
            result.push({
                type: 'folder',
                name: item.name,
                path: relativePath,
                children: children.sort((a, b) => naturalSort(a.name, b.name))
            });
        } else {
            const ext = path.extname(item.name).toLowerCase();
            if (['.mp4', '.pdf'].includes(ext)) {
                result.push({
                    type: 'file',
                    name: item.name,
                    path: relativePath,
                    ext: ext
                });
            }
        }
    }
    console.log('Returning result for', dirPath, ':', result.length, 'items');
    return result.sort((a, b) => naturalSort(a.name, b.name));
};

// Routes

// Root route
app.get('/', (req, res) => {
    res.send('Offline Course Viewer API is running. Please access the application via the frontend URL (usually http://localhost:5173 or http://localhost:5174).');
});

// Get course structure
app.get('/api/courses', (req, res) => {
    try {
        if (!fs.existsSync(COURSE_ROOT)) {
            fs.mkdirSync(COURSE_ROOT, { recursive: true });
        }
        const structure = scanDirectory(COURSE_ROOT);
        res.json(structure);
    } catch (error) {
        console.error('Error scanning courses:', error);
        res.status(500).json({ error: 'Failed to scan courses' });
    }
});

// Get progress
app.get('/api/progress', (req, res) => {
    try {
        const data = fs.readFileSync(PROGRESS_FILE, 'utf8');
        res.json(JSON.parse(data));
    } catch (error) {
        res.json({});
    }
});

// Update progress
app.post('/api/progress', (req, res) => {
    try {
        const { videoId, progress, completed } = req.body;
        const data = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));

        data[videoId] = {
            ...data[videoId],
            progress,
            completed,
            lastUpdated: new Date().toISOString()
        };

        fs.writeFileSync(PROGRESS_FILE, JSON.stringify(data, null, 2));
        res.json({ success: true });
    } catch (error) {
        console.error('Error saving progress:', error);
        res.status(500).json({ error: 'Failed to save progress' });
    }
});

// Update course root
app.post('/api/config/root', (req, res) => {
    const { path: newPath } = req.body;
    if (!newPath || !fs.existsSync(newPath)) {
        return res.status(400).json({ error: 'Invalid path' });
    }
    COURSE_ROOT = newPath;

    // Save to config
    try {
        const config = fs.existsSync(CONFIG_FILE)
            ? JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
            : {};
        config.courseRoot = newPath;
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        console.log('Course root updated and saved to:', COURSE_ROOT);
    } catch (error) {
        console.error('Failed to save config:', error);
    }

    res.json({ success: true, path: COURSE_ROOT });
});

// Serve static files from COURSE_ROOT
// We need to encode the path to handle spaces and special chars in URLs
app.use('/media', (req, res, next) => {
    const filePath = req.path;
    // Decode the path to find the file on disk
    const decodedPath = decodeURIComponent(filePath);
    const fullPath = path.resolve(path.join(COURSE_ROOT, decodedPath));
    const normalizedRoot = path.resolve(COURSE_ROOT);

    // Security check to prevent directory traversal
    // Use toLowerCase for case-insensitive comparison on Windows
    if (!fullPath.toLowerCase().startsWith(normalizedRoot.toLowerCase())) {
        console.error('Access denied:', fullPath, 'is not in', normalizedRoot);
        return res.status(403).send('Access denied');
    }

    if (fs.existsSync(fullPath)) {
        const ext = path.extname(fullPath).toLowerCase();

        if (ext === '.mp4') {
            const stat = fs.statSync(fullPath);
            const fileSize = stat.size;
            const range = req.headers.range;

            if (range) {
                const parts = range.replace(/bytes=/, "").split("-");
                const start = parseInt(parts[0], 10);
                const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
                const chunksize = (end - start) + 1;
                const file = fs.createReadStream(fullPath, { start, end });
                const head = {
                    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunksize,
                    'Content-Type': 'video/mp4',
                };
                res.writeHead(206, head);
                file.pipe(res);
            } else {
                const head = {
                    'Content-Length': fileSize,
                    'Content-Type': 'video/mp4',
                };
                res.writeHead(200, head);
                fs.createReadStream(fullPath).pipe(res);
            }
        } else {
            // Serve other files (PDF, VTT) normally
            if (ext === '.vtt') {
                res.setHeader('Content-Type', 'text/vtt');
                res.setHeader('Access-Control-Allow-Origin', '*');
            }
            res.sendFile(fullPath);
        }
    } else {
        next();
    }
});

console.log('Attempting to start server on port:', PORT);
const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Serving courses from: ${COURSE_ROOT}`);
});

server.on('error', (e) => {
    console.error('Server error:', e);
});

process.on('exit', (code) => {
    console.log(`Process exiting with code: ${code}`);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});

console.log('Setup complete, waiting for requests...');
