const API_URL = 'http://localhost:3010/api';

export const fetchCourses = async () => {
    const response = await fetch(`${API_URL}/courses`);
    if (!response.ok) throw new Error('Failed to fetch courses');
    return response.json();
};

export const fetchProgress = async () => {
    const response = await fetch(`${API_URL}/progress`);
    if (!response.ok) throw new Error('Failed to fetch progress');
    return response.json();
};

export const saveProgress = async (videoId, progress, completed) => {
    const response = await fetch(`${API_URL}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, progress, completed }),
    });
    if (!response.ok) throw new Error('Failed to save progress');
    return response.json();
};

export const updateCourseRoot = async (path) => {
    const response = await fetch(`${API_URL}/config/root`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
    });
    if (!response.ok) throw new Error('Failed to update course root');
    return response.json();
};

export const getMediaUrl = (path) => {
    // Split the path into segments (handle both forward and backslashes)
    const segments = path.split(/[\\/]/).filter(Boolean);
    const encoded = segments.map(seg => encodeURIComponent(seg)).join('/')
    return `http://localhost:3010/media/${encoded}`;
};
