# 🎉 Emoji Reactions Feature

This document describes the emoji reactions feature implemented for the Quiz Master project.

## Overview

The emoji reactions feature allows participants in quiz sessions to react with emojis in real-time. When a participant selects an emoji, it appears as a flying animation on the audience display screen.

## Components

### 1. ReactEmojiButton (`src/components/ReactEmojiButton.js`)

A violet button component that shows an animated emoji selector when clicked.

**Features:**
- Mobile-friendly design with prominent violet styling
- Animated emoji selector that appears above the button
- Auto-closes after 4 seconds or when emoji is selected
- Click outside to close functionality
- Accessible with proper ARIA labels
- Sends emoji reaction via WebSocket when selected

**Props:**
- `onEmojiSelect`: Callback function called when an emoji is selected
- `disabled`: Boolean to disable the button

### 2. FlyingEmoji (`src/components/FlyingEmoji.js`)

Animated emoji component that flies upward from the bottom of the screen.

**Features:**
- Smooth upward animation with random x-offset and rotation
- Natural overlap support for multiple simultaneous reactions
- Performant animations using Framer Motion
- Responsive design that works on all screen sizes
- Auto-removal after animation completes

**Components:**
- `FlyingEmoji`: Individual flying emoji animation
- `FlyingEmojiContainer`: Manages multiple flying emojis

## Integration

### Lobby Page (`src/pages/Lobby.js`)

- Added emoji reactions button below the status message
- Integrated WebSocket handler for sending emoji reactions
- Button is disabled when WebSocket is not connected

### Audience Display (`src/pages/AudienceDisplay.js`)

- Added emoji reaction state management
- Integrated WebSocket message handling for emoji reactions
- Added FlyingEmojiContainer to render flying animations

### Backend (`backend/quiz/consumers.py`)

- Added `emoji_reaction` action handler in WebSocket consumer
- Broadcasts emoji reactions to all connected clients in the session

## WebSocket Protocol

### Sending Emoji Reaction

```javascript
{
  "action": "emoji_reaction",
  "emoji": "thumbs_up",           // Emoji identifier
  "emoji_display": "👍",          // Display emoji
  "username": "PlayerName",       // Sender username
  "session_code": "ABC123"        // Session code
}
```

### Receiving Emoji Reaction

```javascript
{
  "type": "emoji_reaction",
  "emoji": "thumbs_up",
  "username": "PlayerName",
  "timestamp": 1640995200000
}
```

## Available Emojis

The system supports 6 emoji reactions:

| Emoji | Identifier | Display |
|-------|------------|---------|
| 👍 | `thumbs_up` | 👍 |
| ❤️ | `heart` | ❤️ |
| 😂 | `laughing` | 😂 |
| 😮 | `surprised` | 😮 |
| 😢 | `sad` | 😢 |
| 😡 | `angry` | 😡 |

## Usage

1. **In Lobby:** Participants see a violet "Emoji Reactions" button
2. **Click Button:** Animated emoji selector appears above the button
3. **Select Emoji:** Click any emoji to send the reaction
4. **Real-time Display:** Audience display shows flying emoji animations
5. **Auto-close:** Selector closes automatically after 4 seconds or when emoji is selected

## Technical Details

### Dependencies

- **Framer Motion**: For smooth animations
- **React**: Component framework
- **WebSocket**: Real-time communication

### Performance

- Animations are optimized for performance
- Multiple simultaneous reactions are supported
- Memory leaks prevented with proper cleanup
- Responsive design works on all screen sizes

### Accessibility

- Proper ARIA labels for screen readers
- Keyboard navigation support
- High contrast colors for visibility
- Mobile-friendly touch targets

## Testing

To test the emoji reactions feature:

1. Start the development server: `npm start`
2. Create or join a quiz session
3. Click the "Emoji Reactions" button in the lobby
4. Select an emoji to see the flying animation on the audience display
5. Test with multiple participants for simultaneous reactions

## Future Enhancements

Potential improvements for the emoji reactions feature:

- Custom emoji support
- Emoji reaction history/analytics
- Sound effects for reactions
- Different animation styles
- Emoji reaction leaderboards
- Admin controls for enabling/disabling reactions
