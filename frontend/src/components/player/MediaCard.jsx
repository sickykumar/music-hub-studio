import { motion } from 'framer-motion';
import { Heart, Play, Trash2, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLibrary } from '../../hooks/useLibrary.jsx';
import { usePlayer } from '../../hooks/usePlayer.jsx';
import { formatDuration } from '../../utils/formatters.js';
import { useToast } from '../ui/Toast.jsx';
import ThreeDArtwork from './ThreeDArtwork.jsx';

export default function MediaCard({ media, queue, index = 0, compact = false }) {
  const { playMedia, currentMedia } = usePlayer();
  const { toggleFavorite, deleteMedia } = useLibrary();
  const toast = useToast();
  const [imgError, setImgError] = useState(false);

  const isActive = currentMedia?.id === media.id;
  const hasThumbnail = media.thumbnail && !imgError;

  useEffect(() => {
    setImgError(false);
  }, [media.id]);

  const handlePlay = () => playMedia(media, queue || [media], index);

  const handleFav = async (e) => {
    e.stopPropagation();
    const updated = await toggleFavorite(media.id);
    toast.success(updated?.favorite ? 'Added to favorites' : 'Removed from favorites');
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    await deleteMedia(media.id);
    toast.info('Removed from library');
  };

  if (compact) {
    return (
      <div
        onClick={handlePlay}
        className={`group relative flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-all border overflow-hidden ${isActive
            ? 'bg-gradient-to-r from-orange-500/[0.18] to-rose-500/[0.06] border-orange-300/30'
            : 'bg-white/[0.025] border-transparent hover:bg-white/[0.07] hover:border-white/10'
          }`}
      >
        {isActive && (
          <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-orange-300 to-fuchsia-500" />
        )}
        <div className="w-11 h-11 rounded-xl overflow-hidden bg-zinc-900 flex items-center justify-center flex-shrink-0 ring-1 ring-white/10">
          {hasThumbnail ? (
            <img src={media.thumbnail} alt="" className="w-full h-full object-cover" onError={() => setImgError(true)} />
          ) : media.type === 'audio' ? (
            <ThreeDArtwork title={media.title} id={media.id} isCompact />
          ) : (
            <Video size={16} className="text-orange-300" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className={`text-[13px] font-bold truncate ${isActive ? 'text-orange-200' : 'text-white'}`}>
            {media.title}
          </p>
          <p className="text-[11px] text-zinc-500 truncate">{media.artist || 'Unknown Artist'}</p>
        </div>

        <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
          {media.duration ? formatDuration(media.duration) : ''}
        </span>
      </div>
    );
  }

  return (
    <motion.div
      whileHover={{ y: -6 }}
      onClick={handlePlay}
      className={`group relative rounded-[22px] border overflow-hidden cursor-pointer transition-all ${isActive
          ? 'bg-gradient-to-b from-orange-500/[0.14] to-rose-500/[0.04] border-orange-300/35 shadow-[0_20px_50px_-16px_rgba(244,63,94,0.5)]'
          : 'bg-white/[0.035] border-white/[0.08] hover:bg-white/[0.07] hover:border-white/20 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]'
        }`}
    >
      <div className="relative aspect-square bg-zinc-900 overflow-hidden m-2 rounded-[16px]">
        {hasThumbnail ? (
          <img
            src={media.thumbnail}
            alt={media.title}
            className="w-full h-full object-cover group-hover:scale-[1.07] transition-transform duration-500"
            onError={() => setImgError(true)}
          />
        ) : media.type === 'audio' ? (
          <ThreeDArtwork title={media.title} id={media.id} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Video size={30} className="text-orange-300" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-3 right-3 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-white flex items-center justify-center shadow-[0_12px_28px_-4px_rgba(244,63,94,0.8)]">
            <Play size={19} fill="currentColor" className="ml-0.5" />
          </div>
        </div>
      </div>

      <div className="px-3.5 pb-3.5 pt-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-white truncate">{media.title}</p>
          <p className="text-[11px] text-zinc-500 truncate mt-0.5">{media.artist || 'Unknown Artist'}</p>
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <button onClick={handleFav} className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-500 hover:text-rose-400 transition-colors">
            <Heart size={14} fill={media.favorite ? 'currentColor' : 'none'} className={media.favorite ? 'text-rose-400' : ''} />
          </button>
          <button onClick={handleDelete} className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-600 hover:text-rose-400 transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
