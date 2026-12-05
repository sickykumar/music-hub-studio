import { motion } from 'framer-motion';
import { Upload } from 'lucide-react';
import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useLibrary } from '../../hooks/useLibrary.jsx';
import { ipc } from '../../utils/ipc.js';
import { useToast } from './Toast.jsx';

const SUPPORTED_EXTENSIONS = new Set([
  // Audio
  '.mp3', '.flac', '.wav', '.aac', '.m4a', '.ogg', '.opus', '.wma', '.aiff', '.ape', '.alac',
  // Video
  '.mp4', '.mkv', '.avi', '.mov', '.webm', '.flv', '.wmv', '.m4v', '.ts', '.3gp', '.mpeg', '.mpg'
]);

export default function DropZone({ className = '', children }) {
  const { importDropped } = useLibrary();
  const toast = useToast();

  const onDrop = useCallback(async (allFiles) => {
    if (!allFiles?.length) return;

    const validFiles = allFiles.filter(f => {
      const ext = f.name ? f.name.substring(f.name.lastIndexOf('.')).toLowerCase() : '';
      return SUPPORTED_EXTENSIONS.has(ext);
    });

    if (!validFiles.length) {
      toast.warning('No supported media files found');
      return;
    }

    const filePaths = validFiles.map(f => f.path || f.name);
    toast.info(`Scanning ${validFiles.length} file(s)…`);

    const items = [];
    for (const fp of filePaths) {
      const meta = await ipc.media.getMetadata(fp);
      if (meta) items.push(meta);
    }

    if (items.length) {
      await importDropped(items);
      toast.success(`Added ${items.length} file(s) to library`);
    } else {
      toast.warning('Failed to extract metadata for dropped files');
    }
  }, [importDropped, toast]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
  });

  return (
    <div {...getRootProps()} className={`relative ${className}`}>
      <input {...getInputProps()} />
      {children}

      {/* Drop overlay */}
      {isDragActive && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-3 z-[200] flex flex-col items-center justify-center rounded-[32px] border-2 border-dashed backdrop-blur-2xl transition-all"
          style={{
            background:
              'radial-gradient(circle at 50% 40%, rgba(244,63,94,0.22), rgba(8,6,13,0.92) 65%)',
            borderColor: 'var(--accent)',
            boxShadow: '0 0 80px rgba(251,122,60,0.28), inset 0 0 60px rgba(244,63,94,0.12)'
          }}
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
            className="w-20 h-20 rounded-3xl bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 flex items-center justify-center shadow-[0_20px_50px_-10px_rgba(244,63,94,0.75)]"
          >
            <Upload size={34} className="text-white" />
          </motion.div>
          <p className="mt-6 text-2xl font-black tracking-tight font-brand text-white">Drop media here</p>
          <p className="text-sm text-zinc-300 mt-2 font-medium">Audio and video files are added to your library</p>
        </motion.div>
      )}
    </div>
  );
}
