import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Smile } from 'lucide-react';

/**
 * ReactEmojiButton - A violet button that shows animated emoji choices when clicked
 * Features:
 * - Mobile-friendly design with prominent violet styling
 * - Animated emoji selector that appears centered on screen
 * - Auto-closes after 4 seconds or when emoji is selected
 * - Click outside to close functionality
 * - Accessible with proper ARIA labels
 * - Sends emoji reaction via WebSocket when selected
 */
const ReactEmojiButton = ({ onEmojiSelect, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedEmoji, setSelectedEmoji] = useState(null);
  const buttonRef = useRef(null);
  const timeoutRef = useRef(null);

  // Available emoji reactions
  const emojiOptions = [
    { emoji: '👍', label: 'Thumbs up', value: 'thumbs_up' },
    { emoji: '❤️', label: 'Heart', value: 'heart' },
    { emoji: '😂', label: 'Laughing', value: 'laughing' },
    { emoji: '😮', label: 'Surprised', value: 'surprised' },
    { emoji: '😢', label: 'Sad', value: 'sad' },
    { emoji: '😡', label: 'Angry', value: 'angry' }
  ];

  // Handle emoji selection
  const handleEmojiClick = (emoji) => {
    setSelectedEmoji(emoji);
    setIsOpen(false);
    
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Send emoji reaction via callback
    if (onEmojiSelect) {
      onEmojiSelect(emoji);
    }
  };

  // Handle button click to toggle emoji selector
  const handleButtonClick = () => {
    if (disabled) return;
    
    setIsOpen(!isOpen);
    
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // Auto-close after 4 seconds if open
    if (!isOpen) {
      timeoutRef.current = setTimeout(() => {
        setIsOpen(false);
      }, 4000);
    }
  };

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target)) {
        setIsOpen(false);
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <div ref={buttonRef} className="relative inline-block justify-items-center">
      {/* Main Violet Button */}
      <motion.button
        onClick={handleButtonClick}
        disabled={disabled}
        aria-label="Open emoji reactions"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={`w-full sm:w-[200px] px-5 py-3 rounded-2xl border-none bg-[var(--admin-link)] text-white font-bold text-lg shadow-[0_4px_12px_rgba(139,92,246,0.3)] transition-all duration-200 flex items-center gap-2 min-w-[180px] justify-center ${
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        }`}
        whileHover={!disabled ? { 
          scale: 1.05,
          boxShadow: '0 6px 16px rgba(139, 92, 246, 0.4)'
        } : {}}
        whileTap={!disabled ? { scale: 0.95 } : {}}
        animate={{
          background: 'var(--admin-link)'
        }}
      >
        <Smile size={16} className="text-[#0194B4]" />
        <span className="text-sm">Emoji Reactions</span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-sm"
        >
          ▼
        </motion.span>
      </motion.button>

      {/* Animated Emoji Selector - Centered on mobile */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Mobile Overlay - Full screen centered */}
            <div className="fixed inset-0 flex items-center justify-center z-[9999] p-4 sm:hidden">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/50"
                onClick={() => setIsOpen(false)}
              />
              
              {/* Emoji Picker Container - Centered */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 20 }}
                transition={{ 
                  type: "spring", 
                  stiffness: 300, 
                  damping: 30,
                  duration: 0.3 
                }}
                className="relative bg-[var(--admin-bg)] rounded-[20px] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border-2 border-gray-200 z-[10000] w-full max-w-[320px] mx-auto"
                role="menu"
                aria-label="Emoji reactions menu"
              >
                {/* Header */}
                <div className="text-center mb-3 text-gray-700 text-sm font-semibold">
                  Choose your reaction
                </div>
                
                {/* Emoji Grid */}
                <div className="grid grid-cols-3 gap-3">
                  {emojiOptions.map((option, index) => (
                    <motion.button
                      key={option.value}
                      onClick={() => handleEmojiClick(option)}
                      aria-label={`React with ${option.label}`}
                      className="w-[70px] h-[70px] rounded-xl border-2 border-gray-200 bg-[var(--admin-bg)] cursor-pointer flex items-center justify-center text-3xl transition-all duration-200 relative overflow-hidden hover:border-purple-500 hover:shadow-[0_4px_12px_rgba(139,92,246,0.3)]"
                      whileHover={{
                        scale: 1.1
                      }}
                      whileTap={{ scale: 0.95 }}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ 
                        delay: index * 0.05,
                        type: "spring",
                        stiffness: 300,
                        damping: 25
                      }}
                    >
                      {option.emoji}
                      
                      {/* Hover effect overlay */}
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-purple-700/10 rounded-[10px] opacity-0"
                        whileHover={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                      />
                    </motion.button>
                  ))}
                </div>
                
                {/* Footer hint */}
                <div className="text-center mt-3 text-gray-400 text-xs">
                  Tap an emoji to react
                </div>

                {/* Close button for mobile */}
                <button
                  onClick={() => setIsOpen(false)}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition-colors"
                >
                  ×
                </button>
              </motion.div>
            </div>

            {/* Desktop Version - Positioned above button */}
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.8 }}
              transition={{ 
                type: "spring", 
                stiffness: 300, 
                damping: 30,
                duration: 0.3 
              }}
              className="hidden sm:block absolute bottom-full left-1/2 -translate-x-1/2 mb-3 bg-[var(--admin-bg)] rounded-[20px] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.2)] border-2 border-gray-200 z-[1000] min-w-[280px]"
              role="menu"
              aria-label="Emoji reactions menu"
            >
              {/* Header */}
              <div className="text-center mb-3 text-gray-700 text-sm font-semibold">
                Choose your reaction
              </div>
              
              {/* Emoji Grid */}
              <div className="grid grid-cols-3 gap-3">
                {emojiOptions.map((option, index) => (
                  <motion.button
                    key={option.value}
                    onClick={() => handleEmojiClick(option)}
                    aria-label={`React with ${option.label}`}
                    className="w-[60px] h-[60px] rounded-xl border-2 border-gray-200 bg-[var(--admin-bg)] cursor-pointer flex items-center justify-center text-3xl transition-all duration-200 relative overflow-hidden hover:border-purple-500 hover:shadow-[0_4px_12px_rgba(139,92,246,0.3)]"
                    whileHover={{
                      scale: 1.1
                    }}
                    whileTap={{ scale: 0.95 }}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ 
                      delay: index * 0.05,
                      type: "spring",
                      stiffness: 300,
                      damping: 25
                    }}
                  >
                    {option.emoji}
                    
                    {/* Hover effect overlay */}
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-purple-700/10 rounded-[10px] opacity-0"
                      whileHover={{ opacity: 1 }}
                      transition={{ duration: 0.2 }}
                    />
                  </motion.button>
                ))}
              </div>
              
              {/* Footer hint */}
              <div className="text-center mt-3 text-gray-400 text-xs">
                Tap an emoji to react
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ReactEmojiButton;