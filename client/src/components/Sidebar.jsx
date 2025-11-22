import React, { useState, useMemo } from 'react';
import { Folder, FileVideo, FileText, ChevronRight, ChevronDown, CheckCircle, Circle, Sun, Moon } from 'lucide-react';

const FileIcon = ({ type, ext }) => {
    if (type === 'folder') return <Folder size={16} className="text-blue-400" />;
    if (ext === '.pdf') return <FileText size={16} className="text-red-400" />;
    return <FileVideo size={16} className="text-purple-400" />;
};

const calculateFolderProgress = (item, progressMap) => {
    if (item.type !== 'folder') {
        return progressMap[item.path]?.completed ? 1 : 0;
    }
    if (!item.children) return 0;

    return item.children.reduce((acc, child) => {
        return acc + calculateFolderProgress(child, progressMap);
    }, 0);
};

const countTotalVideos = (item) => {
    if (item.type !== 'folder') {
        return (item.ext === '.mp4' || item.ext === '.pdf') ? 1 : 0;
    }
    if (!item.children) return 0;
    return item.children.reduce((acc, child) => acc + countTotalVideos(child), 0);
};

const TreeNode = ({ item, onSelect, selectedPath, progress, onToggleProgress, darkMode }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isFolder = item.type === 'folder';
    const isSelected = selectedPath === item.path;
    const isCompleted = !isFolder && progress[item.path]?.completed;

    // Calculate folder stats
    const folderStats = useMemo(() => {
        if (!isFolder) return null;
        const completedCount = calculateFolderProgress(item, progress);
        const totalCount = countTotalVideos(item);
        return { completed: completedCount, total: totalCount };
    }, [item, progress]);

    const handleClick = (e) => {
        e.stopPropagation();
        if (isFolder) {
            setIsOpen(!isOpen);
        } else {
            onSelect(item);
        }
    };

    const handleToggle = (e) => {
        e.stopPropagation();
        if (onToggleProgress) {
            onToggleProgress(item);
        }
    };

    const hoverClass = darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-200';
    const selectedClass = isSelected
        ? (darkMode ? 'bg-gray-700 text-blue-300' : 'bg-blue-100 text-blue-700')
        : (darkMode ? 'text-gray-300' : 'text-gray-700');
    const completedTextClass = isCompleted ? 'text-gray-400' : '';

    return (
        <div className="pl-4">
            <div
                className={`flex items-center gap-2 py-1 px-2 cursor-pointer rounded ${hoverClass} ${selectedClass}`}
                onClick={handleClick}
            >
                {isFolder && (
                    <span className="text-gray-500">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                )}

                {!isFolder && (
                    <div onClick={handleToggle} className="cursor-pointer hover:text-green-400 mr-1" title="Toggle Completed">
                        {isCompleted ?
                            <CheckCircle size={16} className="text-green-500" /> :
                            <Circle size={16} className="text-gray-400" />
                        }
                    </div>
                )}

                <FileIcon type={item.type} ext={item.ext} />
                <span className={`truncate text-sm select-none flex-1 ${completedTextClass}`} title={item.name}>
                    {item.name}
                </span>

                {isFolder && folderStats.total > 0 && (
                    <span className="text-xs text-gray-500">
                        {folderStats.completed}/{folderStats.total}
                    </span>
                )}
            </div>

            {isFolder && isOpen && item.children && (
                <div className={`border-l ${darkMode ? 'border-gray-700' : 'border-gray-300'} ml-2`}>
                    {item.children.map((child) => (
                        <TreeNode
                            key={child.path}
                            item={child}
                            onSelect={onSelect}
                            selectedPath={selectedPath}
                            progress={progress}
                            onToggleProgress={onToggleProgress}
                            darkMode={darkMode}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

const Sidebar = ({ courseStructure, onSelect, selectedPath, progress, onFolderChange, onToggleProgress, darkMode, toggleTheme }) => {
    return (
        <div className={`w-80 h-full border-r overflow-y-auto p-4 ${darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'}`}>
            <div className="flex items-center justify-between mb-6 px-2">
                <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Course Content</h2>
                <div className="flex items-center gap-2">
                    <button
                        onClick={toggleTheme}
                        className={`p-1.5 rounded transition-colors ${darkMode ? 'hover:bg-gray-700 text-yellow-400' : 'hover:bg-gray-100 text-gray-600'}`}
                        title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    >
                        {darkMode ? <Sun size={18} /> : <Moon size={18} />}
                    </button>
                    <button
                        onClick={onFolderChange}
                        className="text-xs bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded transition-colors font-medium"
                        title="Change Course Folder"
                    >
                        Open Folder
                    </button>
                </div>
            </div>
            <div className="space-y-1">
                {courseStructure.map((item) => (
                    <TreeNode
                        key={item.path}
                        item={item}
                        onSelect={onSelect}
                        selectedPath={selectedPath}
                        progress={progress || {}}
                        onToggleProgress={onToggleProgress}
                        darkMode={darkMode}
                    />
                ))}
            </div>
        </div>
    );
};

export default Sidebar;
