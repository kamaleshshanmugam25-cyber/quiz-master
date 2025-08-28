# Quiz Master - Enhanced Quiz System

A comprehensive real-time quiz application with admin management and participant interaction.

## Features

### Admin Side
- **Admin Panel**: Create and manage quiz sets with questions and multiple choice answers
- **Quiz Management**: 
  - View all saved quiz sets
  - Add quiz sets to session with "Add to Start" button (changes to "Added" when selected)
  - Session Creation button (enabled only when at least one quiz set is added)
- **Start Quiz Section**:
  - View all added quiz sets
  - Start Quiz and End Quiz buttons at the top
  - Only one quiz set active at a time
  - End Quiz immediately ends the session

### Participant Side
- **Join Page**: Enter username and session ID to join
- **Lobby**: Shows all participants who have joined
- **Quiz Interface**: 
  - Questions displayed one by one with time limits
  - Correct answers shown for 5 seconds after time expires
  - Scoreboard displayed for 10 seconds between questions
  - Cumulative scores across all questions
  - Final results page with rankings

## System Flow

1. **Admin creates quiz sets** in the Admin Panel
2. **Admin navigates to Quiz Management** and selects quiz sets to include
3. **Admin creates session** with selected quiz sets
4. **Participants join** using session ID and username
5. **Admin starts quiz** when ready
6. **Questions are broadcast** to all participants with timers
7. **Scores are tracked** cumulatively across all questions
8. **Final results** are displayed when quiz ends

## Technical Implementation

### Backend (Django)
- **Models**: QuizSet, Question, Choice, QuizSession, SessionQuizSet, Participant, AnswerRecord
- **WebSocket**: Real-time communication for quiz broadcasting
- **REST API**: Session management, participant joining, quiz control

### Frontend (React)
- **Real-time updates**: WebSocket connections for live quiz interaction
- **Responsive design**: Modern UI with gradient backgrounds
- **State management**: Local state for quiz phases and participant data

## API Endpoints

- `POST /api/create_session/` - Create new quiz session
- `POST /api/join/{code}/` - Join session as participant
- `GET /api/session/{code}/` - Get session details
- `GET /api/session/{code}/participants/` - Get session participants
- `POST /api/session/{code}/start/` - Start quiz session
- `POST /api/session/{code}/end/` - End quiz session
- `POST /api/session/{code}/next/` - Move to next quiz set

## WebSocket Events

- `join` - Participant joins session
- `broadcast_question` - Admin broadcasts question to participants
- `answer` - Participant submits answer
- `start_quiz` - Admin starts quiz
- `end_quiz` - Admin ends quiz
- `next_quiz_set` - Admin moves to next quiz set

## Getting Started

1. **Backend Setup**:
   ```bash
   cd backend
   python manage.py migrate
   python manage.py runserver
   ```

2. **Frontend Setup**:
   ```bash
   cd frontend
   npm install
   npm start
   ```

3. **Access the Application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000

## Usage

1. **Admin Login**: Navigate to admin login and create an account
2. **Create Quiz Sets**: Use the Admin Panel to create quiz sets with questions
3. **Manage Session**: Go to Quiz Management to select quiz sets and create session
4. **Start Quiz**: Use the Start Quiz section to control the quiz flow
5. **Participant Join**: Participants can join using the session ID
6. **Quiz Interaction**: Real-time question broadcasting and answer collection
7. **Results**: Final scores and rankings displayed to all participants

## Key Features

- **Multiple Quiz Sets**: Support for multiple quiz sets per session
- **Real-time Interaction**: WebSocket-based live updates
- **Timer System**: Configurable question timers with countdown display
- **Score Tracking**: Cumulative scoring with response time consideration
- **Session Management**: Complete session lifecycle management
- **Responsive Design**: Modern, mobile-friendly interface
