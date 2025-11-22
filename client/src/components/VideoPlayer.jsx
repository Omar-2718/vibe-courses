import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Settings, Maximize, Captions } from 'lucide-react';

const VideoPlayer = ({ src, subtitleSrc, initialProgress, onProgressUpdate, onComplete, playbackRate, onSpeedChange }) => {
    const videoRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [showControls, setShowControls] = useState(true);
    const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.currentTime = initialProgress || 0;
            setCurrentTime(initialProgress || 0);
            videoRef.current.playbackRate = playbackRate;
        }
    }, [src]); // Only run when src changes

    // Sync playback rate when prop changes
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
        }
    }, [playbackRate]);

    // Sync subtitles state with video track
    useEffect(() => {
        if (videoRef.current && videoRef.current.textTracks && videoRef.current.textTracks[0]) {
            videoRef.current.textTracks[0].mode = subtitlesEnabled ? 'showing' : 'hidden';
        }
    }, [subtitlesEnabled, subtitleSrc]);

    const togglePlay = () => {
        if (videoRef.current.paused) {
            videoRef.current.play();
            setIsPlaying(true);
        } else {
            videoRef.current.pause();
            setIsPlaying(false);
        }
    };

    const toggleSubtitles = () => {
        setSubtitlesEnabled(!subtitlesEnabled);
    };

    const skip = (seconds) => {
        if (videoRef.current) {
            videoRef.current.currentTime += seconds;
        }
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowRight') {
                skip(10);
            } else if (e.key === 'ArrowLeft') {
                skip(-10);
            } else if (e.key === ' ') {
                e.preventDefault();
                togglePlay();
            } else if (e.key === 'c') {
                toggleSubtitles();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPlaying, subtitlesEnabled]);

    const lastUpdateRef = useRef(0);

    const handleTimeUpdate = () => {
        const current = videoRef.current.currentTime;
        setCurrentTime(current);

        // Throttle progress updates to avoid excessive re-renders in parent
        const now = Date.now();
        if (now - lastUpdateRef.current > 1000) {
            onProgressUpdate(current, videoRef.current.duration);
            lastUpdateRef.current = now;
        }

        if (current >= videoRef.current.duration - 1) {
            onComplete();
        }
    };

    const handleSeek = (e) => {
        const time = parseFloat(e.target.value);
        videoRef.current.currentTime = time;
        setCurrentTime(time);
    };

    const changeSpeed = (speed) => {
        onSpeedChange(speed);
    };

    const formatTime = (time) => {
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    return (
        <div
            className="relative group bg-black w-full h-full flex items-center justify-center overflow-hidden"
            onMouseEnter={() => setShowControls(true)}
            onMouseLeave={() => setShowControls(false)}
        >
            <video
                ref={videoRef}
                src={src}
                className="w-full h-full object-contain"
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={() => setDuration(videoRef.current.duration)}
                onClick={togglePlay}
            >
                {subtitleSrc && <track kind="subtitles" src={subtitleSrc} label="English" default />}
            </video>

            {/* Controls Overlay */}
            <div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>

                {/* Progress Bar */}
                <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer mb-4 accent-blue-500 hover:h-2 transition-all"
                />

                <div className="flex items-center justify-between text-white">
                    <div className="flex items-center gap-4">
                        <button onClick={togglePlay} className="hover:text-blue-400">
                            {isPlaying ? <Pause size={24} /> : <Play size={24} />}
                        </button>

                        <button onClick={() => skip(-10)} className="hover:text-blue-400 text-sm flex items-center">
                            <RotateCcw size={20} /> 10s
                        </button>
                        <button onClick={() => skip(10)} className="hover:text-blue-400 text-sm flex items-center">
                            <RotateCw size={20} /> 10s
                        </button>

                        <span className="text-sm font-mono">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
                        {subtitleSrc && (
                            <button
                                onClick={toggleSubtitles}
                                className={`hover:text-blue-400 ${subtitlesEnabled ? 'text-blue-400' : 'text-white'}`}
                                title="Toggle Subtitles (c)"
                            >
                                <Captions size={24} />
                            </button>
                        )}

                        <div className="relative group/speed">
                            <button className="hover:text-blue-400 font-bold text-sm py-2">
                                {playbackRate}x
                            </button>
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-0 pb-2 hidden group-hover/speed:block">
                                <div className="bg-gray-800 rounded flex flex-col p-1 shadow-lg">
                                    {[0.5, 1, 1.25, 1.5, 2, 3, 4].map(rate => (
                                        <button
                                            key={rate}
                                            onClick={() => changeSpeed(rate)}
                                            className={`px-2 py-1 text-sm hover:bg-gray-700 whitespace-nowrap ${playbackRate === rate ? 'text-blue-400' : 'text-white'}`}
                                        >
                                            {rate}x
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default React.memo(VideoPlayer);
