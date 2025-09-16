import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * ReactEmojiButton - A violet button that shows animated emoji choices when clicked
 * Features:
 * - Mobile-friendly design with prominent violet styling
 * - Animated emoji selector that appears above the button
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
    <div ref={buttonRef} style={{ position: 'relative', display: 'inline-block' }}>
      {/* Main Violet Button */}
      <motion.button
        onClick={handleButtonClick}
        disabled={disabled}
        aria-label="Open emoji reactions"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        style={{
          padding: '16px 24px',
          borderRadius: '16px',
          border: 'none',
          background: disabled ? '#E5E7EB' : '#8B5CF6',
          color: '#fff',
          fontWeight: '700',
          fontSize: '1.1rem',
          cursor: disabled ? 'not-allowed' : 'pointer',
          boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)',
          transition: 'all 0.2s ease',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          minWidth: '180px',
          justifyContent: 'center',
          opacity: disabled ? 0.6 : 1
        }}
        whileHover={!disabled ? { 
          scale: 1.05,
          boxShadow: '0 6px 16px rgba(139, 92, 246, 0.4)'
        } : {}}
        whileTap={!disabled ? { scale: 0.95 } : {}}
        animate={{
          background: isOpen ? '#7C3AED' : (disabled ? '#E5E7EB' : '#8B5CF6')
        }}
      >
        <span style={{ fontSize: '1.2rem' }}>😊</span>
        <span>Emoji Reactions</span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          style={{ fontSize: '0.8rem' }}
        >
          ▼
        </motion.span>
      </motion.button>

      {/* Animated Emoji Selector */}
      <AnimatePresence>
        {isOpen && (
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
            style={{
              position: 'absolute',
              bottom: '100%',
              left: '50%',
              transform: 'translateX(-50%)',
              marginBottom: '12px',
              background: '#fff',
              borderRadius: '20px',
              padding: '16px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
              border: '2px solid #E5E7EB',
              zIndex: 1000,
              minWidth: '280px'
            }}
            role="menu"
            aria-label="Emoji reactions menu"
          >
            {/* Header */}
            <div style={{
              textAlign: 'center',
              marginBottom: '12px',
              color: '#374151',
              fontSize: '0.9rem',
              fontWeight: '600'
            }}>
              Choose your reaction
            </div>
            
            {/* Emoji Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px'
            }}>
              {emojiOptions.map((option, index) => (
                <motion.button
                  key={option.value}
                  onClick={() => handleEmojiClick(option)}
                  aria-label={`React with ${option.label}`}
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '12px',
                    border: '2px solid #E5E7EB',
                    background: '#fff',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.8rem',
                    transition: 'all 0.2s ease',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  whileHover={{
                    scale: 1.1,
                    borderColor: '#8B5CF6',
                    boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)'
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
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(124, 58, 237, 0.1))',
                      borderRadius: '10px',
                      opacity: 0
                    }}
                    whileHover={{ opacity: 1 }}
                    transition={{ duration: 0.2 }}
                  />
                </motion.button>
              ))}
            </div>
            
            {/* Footer hint */}
            <div style={{
              textAlign: 'center',
              marginTop: '12px',
              color: '#9CA3AF',
              fontSize: '0.8rem'
            }}>
              Tap an emoji to react
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ReactEmojiButton;
