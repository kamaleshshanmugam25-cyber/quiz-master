import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * FlyingEmoji - Animated emoji that flies upward from the bottom of the screen
 * Features:
 * - Smooth upward animation with random x-offset and rotation
 * - Natural overlap support for multiple simultaneous reactions
 * - Performant animations using Framer Motion
 * - Responsive design that works on all screen sizes
 * - Auto-removal after animation completes
 */
const FlyingEmoji = React.memo(({ 
  emoji, 
  id, 
  onComplete, 
  delay = 0,
  duration = 3000,
  // side: 'left' | 'right' - constrains animation to edge bands
  side = 'left'
}) => {
  const [isVisible, setIsVisible] = useState(false);

  // Emoji mapping for consistent display
  const emojiMap = {
    'thumbs_up': '👍',
    'heart': '❤️',
    'laughing': '😂',
    'surprised': '😮',
    'sad': '😢',
    'angry': '😡'
  };

  const displayEmoji = emojiMap[emoji] || emoji;

  // Generate random starting position and animation parameters
  const getRandomParams = () => {
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    
    // Edge-only start positions: hug left or right bands; keep center clear
    let startX = 0;
    let driftAmount = 0;
    const emojiWidth = 48; // approx size of your emoji
if (side === 'right') {
  // Start fully inside right edge
  startX = screenWidth - emojiWidth - Math.random() * 50; // [w-emojiWidth-50, w-emojiWidth]
  driftAmount = -(20 + Math.random() * 40);               // move left slightly
} else {
  // Start fully inside left edge
  startX = Math.random() * 50;                             // [0,50]
  driftAmount = 20 + Math.random() * 40;                  // move right slightly
}

    
    // Random rotation direction and amount
    const rotationDirection = Math.random() > 0.5 ? 1 : -1;
    const rotationAmount = (Math.random() * 360 + 180) * rotationDirection;
    
    // Random scale variation
    const scaleVariation = 0.8 + Math.random() * 0.4; // 0.8 to 1.2
    
    return {
      startX,
      rotationAmount,
      scaleVariation,
      driftAmount,
      endY: -screenHeight * 0.1 // End above the screen
    };
  };

  const [animationParams] = useState(getRandomParams);

  useEffect(() => {
    // Show emoji after delay
    const showTimer = setTimeout(() => {
      setIsVisible(true);
    }, delay);

    return () => clearTimeout(showTimer);
  }, [delay]);

  const handleAnimationComplete = useCallback(() => {
    if (onComplete) onComplete(id);
  }, [id, onComplete]);

  if (!isVisible) {
    return null;
  }

  return (
    <motion.div
      style={{
        position: 'fixed',
        left: `${animationParams.startX}px`,
        bottom: '20px',
        zIndex: 1000,
        pointerEvents: 'none',
        fontSize: '2.5rem',
        userSelect: 'none'
      }}
      initial={{
        opacity: 0,
        scale: 0.5,
        y: 0,
        x: 0,
        rotate: 0
      }}
      animate={{
        opacity: [0, 1, 1, 0],
        scale: [0.5, animationParams.scaleVariation, animationParams.scaleVariation, 0.3],
        y: [0, -window.innerHeight * 0.8],
        x: [0, animationParams.driftAmount],
        rotate: [0, animationParams.rotationAmount]
      }}
      exit={{ opacity: 0, y: -40, scale: 0.8, transition: { duration: 0.25 } }}
      transition={{
        duration: duration / 1000,
        ease: [0.25, 0.46, 0.45, 0.94], // Custom easing for natural movement
        times: [0, 0.1, 0.7, 1] // Opacity timing for fade in/out
      }}
      onAnimationComplete={handleAnimationComplete}
    >
      {/* Emoji with subtle shadow for depth */}
      <div
        style={{
          textShadow: '0 2px 8px rgba(0,0,0,0.3)',
          filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.2))',
          display: 'inline-block'
        }}
      >
        {displayEmoji}
      </div>
      
      {/* Optional particle trail effect */}
      <motion.div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '4px',
          height: '4px',
          background: 'rgba(139, 92, 246, 0.6)',
          borderRadius: '50%',
          pointerEvents: 'none'
        }}
        animate={{
          scale: [0, 1, 0],
          opacity: [0, 0.8, 0]
        }}
        transition={{
          duration: 0.5,
          delay: 0.2,
          ease: 'easeOut'
        }}
      />
    </motion.div>
  );
}, (prev, next) => prev.id === next.id && prev.emoji === next.emoji && prev.delay === next.delay && prev.duration === next.duration);

/**
 * FlyingEmojiContainer - Manages multiple flying emojis
 * Features:
 * - Handles multiple simultaneous emoji reactions
 * - Prevents memory leaks by cleaning up completed animations
 * - Provides easy API for adding new emoji reactions
 */
export const FlyingEmojiContainer = ({ emojis = [], onEmojiComplete }) => {
  const [activeEmojis, setActiveEmojis] = useState([]);

  // Add new emoji to the active list
  // Add new emoji with a rolling window limit (latest 20)
  const addEmoji = useCallback((emoji, id) => {
    const newEmoji = {
      id: id || Date.now() + Math.random(),
      emoji,
      delay: Math.random() * 200, // Slight random delay for natural feel
      duration: 2500 + Math.random() * 1000 // 2.5-3.5 seconds
    };
    setActiveEmojis(prev => {
      const next = [...prev, newEmoji];
      // Keep only the latest 20 and let AnimatePresence handle smooth exits
      if (next.length > 20) return next.slice(next.length - 20);
      return next;
    });
  }, []);

  // Remove completed emoji
  const handleEmojiComplete = useCallback((id) => {
    setActiveEmojis(prev => prev.filter(emoji => emoji.id !== id));
    if (onEmojiComplete) onEmojiComplete(id);
  }, [onEmojiComplete]);

  // Watch for new emojis from props
  // Only add the latest item from the incoming prop list to avoid re-adding all
  useEffect(() => {
    if (emojis.length === 0) return;
    const latestEmoji = emojis[emojis.length - 1];
    if (latestEmoji && latestEmoji.emoji) {
      addEmoji(latestEmoji.emoji, latestEmoji.id);
    }
  }, [emojis, addEmoji]);

  return (
    // AnimatePresence enables smooth exit animations when oldest emojis are removed
    <AnimatePresence>
      {activeEmojis.map((emojiData) => (
        <FlyingEmoji
          key={emojiData.id}
          emoji={emojiData.emoji}
          id={emojiData.id}
          delay={emojiData.delay}
          duration={emojiData.duration}
          // Randomly assign side per emoji to keep center clear
          side={Math.random() < 0.5 ? 'left' : 'right'}
          onComplete={handleEmojiComplete}
        />
      ))}
    </AnimatePresence>
  );
};

export default FlyingEmoji;
