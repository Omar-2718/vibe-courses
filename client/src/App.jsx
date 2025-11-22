import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import VideoPlayer from './components/VideoPlayer';
import { fetchCourses, fetchProgress, saveProgress, getMediaUrl, updateCourseRoot } from './api';
import { BookOpen } from 'lucide-react';

function App() {
  const [courses, setCourses] = useState([]);
  const [progress, setProgress] = useState({});
  const [currentFile, setCurrentFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [subtitlePath, setSubtitlePath] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [coursesData, progressData] = await Promise.all([
          fetchCourses(),
          fetchProgress()
        ]);
        setCourses(coursesData);
        setProgress(progressData);
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Check for subtitle file when currentFile changes
  useEffect(() => {
    const checkSubtitles = async () => {
      if (!currentFile || currentFile.ext !== '.mp4') {
        setSubtitlePath(null);
        return;
      }

      const basePath = currentFile.path.replace(/\\/g, '/').replace(/\.mp4$/i, '');

      // Try multiple common subtitle naming patterns
      const patterns = [
        `${basePath}.vtt`,                    // exact match
        `${basePath} - English.vtt`,          // with " - English"
        `${basePath} - english.vtt`,          // lowercase
        `${basePath} (English).vtt`,          // with parentheses
        `${basePath}.en.vtt`,                 // .en suffix
      ];

      for (const pattern of patterns) {
        try {
          const url = getMediaUrl(pattern);
          const response = await fetch(url, { method: 'HEAD' });
          if (response.ok) {
            setSubtitlePath(url);
            console.log('Found subtitle:', pattern);
            return;
          }
        } catch (error) {
          // Continue to next pattern
        }
      }

      // No subtitle found
      setSubtitlePath(null);
      console.log('No subtitle found for:', currentFile.path);
    };

    checkSubtitles();
  }, [currentFile]);

  const handleFileSelect = (file) => {
    setCurrentFile(file);
  };

  const handleProgressUpdate = (currentTime, duration) => {
    if (!currentFile) return;

    // Save locally first to update UI instantly if needed
    const newProgress = {
      ...progress,
      [currentFile.path]: {
        progress: currentTime,
        completed: currentTime >= duration - 5, // Mark completed if within last 5s
        lastUpdated: new Date().toISOString()
      }
    };
    setProgress(newProgress);
  };

  // Sync progress to server periodically
  useEffect(() => {
    if (!currentFile) return;

    const interval = setInterval(() => {
      const currentProgress = progress[currentFile.path];
      if (currentProgress) {
        saveProgress(currentFile.path, currentProgress.progress, currentProgress.completed)
          .catch(err => console.error('Failed to save progress', err));
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [currentFile, progress]);

  const handleComplete = () => {
    if (currentFile) {
      saveProgress(currentFile.path, 0, true);
    }
  };

  const toggleProgress = async (item) => {
    const current = progress[item.path] || {};
    const newCompleted = !current.completed;

    // Optimistic update
    setProgress(prev => ({
      ...prev,
      [item.path]: { ...current, completed: newCompleted }
    }));

    try {
      await saveProgress(item.path, current.progress || 0, newCompleted);
    } catch (error) {
      console.error('Failed to toggle progress:', error);
      // Revert on error
      setProgress(prev => ({
        ...prev,
        [item.path]: { ...current, completed: !newCompleted }
      }));
    }
  };

  const handleFolderChange = async () => {
    const newPath = prompt('Enter full path to course folder:');
    if (newPath) {
      try {
        setLoading(true);
        await updateCourseRoot(newPath);
        const [coursesData, progressData] = await Promise.all([
          fetchCourses(),
          fetchProgress()
        ]);
        setCourses(coursesData);
        setProgress(progressData);
        setCurrentFile(null);
      } catch (error) {
        alert('Failed to update folder: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center h-screen ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-900'}`}>
        Loading...
      </div>
    );
  }

  return (
    <div className={`flex h-screen overflow-hidden ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-900'}`}>
      <Sidebar
        courseStructure={courses}
        onSelect={handleFileSelect}
        selectedPath={currentFile?.path}
        progress={progress}
        onFolderChange={handleFolderChange}
        onToggleProgress={toggleProgress}
        darkMode={darkMode}
        toggleTheme={() => setDarkMode(!darkMode)}
      />

      <div className="flex-1 flex flex-col h-full">
        {currentFile ? (
          <div className="flex-1 relative">
            {currentFile.ext === '.mp4' ? (
              <VideoPlayer
                key={currentFile.path} // Force remount on file change
                src={getMediaUrl(currentFile.path)}
                subtitleSrc={subtitlePath}
                initialProgress={progress[currentFile.path]?.progress || 0}
                onProgressUpdate={handleProgressUpdate}
                onComplete={handleComplete}
                playbackRate={playbackSpeed}
                onSpeedChange={setPlaybackSpeed}
              />
            ) : currentFile.ext === '.pdf' ? (
              <iframe
                src={getMediaUrl(currentFile.path)}
                className="w-full h-full bg-white"
                title="PDF Viewer"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                Unsupported file type
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <BookOpen size={64} className="mb-4 opacity-50" />
            <p className="text-xl">Select a course content to start learning</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
