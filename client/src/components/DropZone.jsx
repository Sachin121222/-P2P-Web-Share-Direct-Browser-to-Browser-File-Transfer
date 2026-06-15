// DropZone — Drag-and-drop file upload component
// Features visual feedback, file validation, and glassmorphism styling

import { useState, useRef, useCallback } from 'react';
import { formatFileSize, getFileTypeIcon } from '../utils/formatters';

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2GB limit (Enabled by OPFS large file support)

export default function DropZone({ onFileSelected, disabled = false }) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const validateFile = (file) => {
    if (file.size > MAX_FILE_SIZE) {
      setError(`File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
      return false;
    }
    setError(null);
    return true;
  };

  const handleFile = useCallback((file) => {
    if (validateFile(file)) {
      onFileSelected(file);
    }
  }, [onFileSelected]);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (disabled) return;

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleClick = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleInputChange = (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
    // Reset input so the same file can be re-selected
    e.target.value = '';
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative overflow-hidden rounded-2xl border-2 border-dashed p-12
          transition-all duration-300 cursor-pointer group
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          ${isDragging
            ? 'border-indigo-400 bg-indigo-500/10 scale-[1.02] shadow-lg shadow-indigo-500/20'
            : 'border-white/20 bg-white/5 hover:border-indigo-400/50 hover:bg-white/10'
          }
        `}
      >
        {/* Animated gradient border glow */}
        <div className={`
          absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300
          ${isDragging ? 'opacity-100' : 'group-hover:opacity-50'}
          bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10
        `} />

        <div className="relative flex flex-col items-center gap-4 text-center">
          {/* Upload icon with animation */}
          <div className={`
            w-20 h-20 rounded-2xl flex items-center justify-center
            bg-gradient-to-br from-indigo-500/20 to-purple-500/20
            transition-transform duration-300
            ${isDragging ? 'scale-110 rotate-3' : 'group-hover:scale-105'}
          `}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`w-10 h-10 text-indigo-400 transition-transform duration-300 ${isDragging ? '-translate-y-1' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
          </div>

          <div>
            <p className="text-lg font-semibold text-white/90">
              {isDragging ? 'Drop your file here' : 'Drag & drop a file here'}
            </p>
            <p className="text-sm text-white/50 mt-1">
              or <span className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">browse files</span>
            </p>
          </div>

          <p className="text-xs text-white/30">
            Maximum file size: {formatFileSize(MAX_FILE_SIZE)}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={handleInputChange}
          disabled={disabled}
        />
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-3 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center animate-fade-in">
          {error}
        </div>
      )}
    </div>
  );
}
