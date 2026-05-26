/**
 * File upload utilities.
 *
 *  - <FileUpload /> drag-and-drop component
 *  - uploadFile()    helper for direct uploads to a URL (via FormData or pre-signed PUT)
 *  - useFileUpload() hook with progress + cancel
 *
 * Usage:
 *   import { FileUpload, uploadFile } from '@yourorg/frontend-core';
 *
 *   <FileUpload
 *     accept="image/*"
 *     maxSizeMB={5}
 *     onUpload={async (file) => {
 *       await uploadFile({
 *         url: '/api/upload',
 *         file,
 *         field: 'avatar',
 *         onProgress: (p) => console.log(`${p}%`),
 *       });
 *     }}
 *   />
 */

import React, { useState, useRef, useCallback } from 'react';
import './file-upload.css';

/**
 * Format a byte count as a human-readable string.
 */
export function formatBytes(bytes, decimals = 1) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Validate a single file against accept/maxSize rules.
 *
 * @param {File} file
 * @param {Object} rules
 * @param {string} [rules.accept]    - e.g. "image/*", "image/png,application/pdf"
 * @param {number} [rules.maxSizeMB]
 * @returns {string|null} error message, or null if valid
 */
export function validateFile(file, { accept, maxSizeMB } = {}) {
  if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
    return `File is too large (max ${maxSizeMB} MB)`;
  }
  if (accept) {
    const patterns = accept.split(',').map((p) => p.trim());
    const ok = patterns.some((p) => {
      if (p.endsWith('/*')) return file.type.startsWith(p.slice(0, -1));
      if (p.startsWith('.')) return file.name.toLowerCase().endsWith(p.toLowerCase());
      return file.type === p;
    });
    if (!ok) return `File type not allowed (accepts: ${accept})`;
  }
  return null;
}

/**
 * Upload a file via XHR (so we can report progress).
 *
 * @param {Object} options
 * @param {string} options.url
 * @param {File}   options.file
 * @param {string} [options.field='file']             - form field name
 * @param {Object} [options.headers]
 * @param {string} [options.method='POST']
 * @param {Object} [options.extraFields]              - additional form fields
 * @param {Function} [options.onProgress]             - (0-100)
 * @param {AbortSignal} [options.signal]              - to cancel
 * @returns {Promise<Object>} parsed response body
 */
export function uploadFile({
  url, file, field = 'file', headers = {}, method = 'POST',
  extraFields = {}, onProgress, signal,
}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText)); }
        catch { resolve(xhr.responseText); }
      } else {
        const err = new Error(`Upload failed with status ${xhr.status}`);
        err.status = xhr.status;
        err.body = xhr.responseText;
        reject(err);
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));

    if (signal) {
      signal.addEventListener('abort', () => xhr.abort());
    }

    const formData = new FormData();
    formData.append(field, file);
    for (const [k, v] of Object.entries(extraFields)) formData.append(k, v);
    xhr.send(formData);
  });
}

/**
 * Drag-and-drop file upload component.
 *
 * @param {Object} props
 * @param {string}  [props.accept]
 * @param {number}  [props.maxSizeMB]
 * @param {boolean} [props.multiple=false]
 * @param {Function} props.onUpload      - (file | file[]) => Promise<void>
 * @param {string}  [props.label='Drop files here or click to browse']
 */
export function FileUpload({
  accept,
  maxSizeMB,
  multiple = false,
  onUpload,
  label = 'Drop files here or click to browse',
}) {
  const [isDragging, setDragging] = useState(false);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(null); // 0-100 or null
  const inputRef = useRef(null);

  const handleFiles = useCallback(async (files) => {
    setError(null);
    if (!files || files.length === 0) return;
    const arr = Array.from(files);

    for (const f of arr) {
      const err = validateFile(f, { accept, maxSizeMB });
      if (err) { setError(err); return; }
    }

    setProgress(0);
    try {
      await onUpload(multiple ? arr : arr[0], setProgress);
      setProgress(100);
      setTimeout(() => setProgress(null), 800);
    } catch (e) {
      setError(e.message || 'Upload failed');
      setProgress(null);
    }
  }, [accept, maxSizeMB, multiple, onUpload]);

  return (
    <div
      className={`fc-file-upload ${isDragging ? 'fc-dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        style={{ display: 'none' }}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="fc-upload-icon">⬆</div>
      <div className="fc-upload-label">{label}</div>
      {accept && <div className="fc-upload-hint">Accepts: {accept}</div>}
      {maxSizeMB && <div className="fc-upload-hint">Max size: {maxSizeMB} MB</div>}
      {error && <div className="fc-upload-error">{error}</div>}
      {progress !== null && (
        <div className="fc-upload-progress">
          <div className="fc-upload-progress-bar" style={{ width: `${progress}%` }} />
          <span>{progress}%</span>
        </div>
      )}
    </div>
  );
}
