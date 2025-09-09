from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import QuizSet, QuizSession, SessionQuizSet, Participant, Question, Choice
from .serializers import QuizSetSerializer, QuizSessionSerializer, SessionQuizSetSerializer, ParticipantSerializer, QuestionSerializer
import random, string
from rest_framework.permissions import IsAuthenticated, AllowAny

class QuizSetViewSet(viewsets.ModelViewSet):
    queryset = QuizSet.objects.all()
    serializer_class = QuizSetSerializer
    permission_classes = [IsAuthenticated]  # require login

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def get_queryset(self):
        # Only return quiz sets created by the authenticated user
        return QuizSet.objects.filter(created_by=self.request.user)

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def quizsets(request):
    if request.method == 'GET':
        # Only return quiz sets created by the authenticated user
        quizzes = QuizSet.objects.filter(created_by=request.user)
        serializer = QuizSetSerializer(quizzes, many=True)
        return Response(serializer.data)

    if request.method == 'POST':
        serializer = QuizSetSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def quizset_detail(request, quizset_id):
    try:
        # Ensure only owner can access
        quizset = QuizSet.objects.get(id=quizset_id, created_by=request.user)
    except QuizSet.DoesNotExist:
        return Response({"error": "Quiz set not found"}, status=status.HTTP_404_NOT_FOUND)
    
    if request.method == 'GET':
        serializer = QuizSetSerializer(quizset)
        return Response(serializer.data)
    
    elif request.method == 'PUT':
        serializer = QuizSetSerializer(quizset, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    elif request.method == 'DELETE':
        quizset.delete()
        return Response({"message": "Quiz set deleted successfully"}, status=status.HTTP_204_NO_CONTENT)

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def question_detail(request, quizset_id, question_id):
    try:
        # Ensure only owner can access questions under their quiz set
        quizset = QuizSet.objects.get(id=quizset_id, created_by=request.user)
        question = quizset.questions.get(id=question_id)
    except (QuizSet.DoesNotExist, Question.DoesNotExist):
        return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)
    
    if request.method == 'GET':
        serializer = QuestionSerializer(question)
        return Response(serializer.data)
    
    elif request.method == 'PUT':
        serializer = QuestionSerializer(question, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    elif request.method == 'DELETE':
        question.delete()
        return Response({"message": "Question deleted successfully"}, status=status.HTTP_204_NO_CONTENT)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def active_session(request):
    """Check if user has an active session"""
    active_session = QuizSession.objects.filter(host=request.user, finished=False).first()
    if active_session:
        serializer = QuizSessionSerializer(active_session)
        return Response(serializer.data)
    return Response({"active": False})

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_session(request):
    quiz_set_ids = request.data.get('quiz_set_ids', [])
    
    if not quiz_set_ids:
        return Response({"error": "At least one quiz set is required"}, status=status.HTTP_400_BAD_REQUEST)
    
    # Prevent multiple active sessions per host
    existing = QuizSession.objects.filter(host=request.user, finished=False).first()
    if existing:
        return Response({"error": "Active session already exists", "code": existing.code}, status=status.HTTP_409_CONFLICT)
    
    # Generate unique session code
    while True:
        code = ''.join(random.choices(string.digits, k=6))
        if not QuizSession.objects.filter(code=code).exists():
            break
    
    # Create session
    session = QuizSession.objects.create(code=code, host=request.user, started=False, finished=False)
    
    # Validate ownership of all quiz sets
    owned_quizsets = list(QuizSet.objects.filter(id__in=quiz_set_ids, created_by=request.user))
    if len(owned_quizsets) != len(quiz_set_ids):
        return Response({"error": "You can only start sessions with your own quiz sets."}, status=status.HTTP_403_FORBIDDEN)

    # Add quiz sets to session (preserve order from input)
    quizset_map = {q.id: q for q in owned_quizsets}
    for i, quiz_set_id in enumerate(quiz_set_ids):
        quiz_set = quizset_map.get(quiz_set_id)
        if quiz_set is None:
            continue
        SessionQuizSet.objects.create(
            session=session,
            quiz_set=quiz_set,
            order=i
        )
    
    return Response({"code": session.code, "session_id": session.id})

@api_view(['GET'])
@permission_classes([AllowAny])
def session_quiz(request, code):
    session = get_object_or_404(QuizSession, code=code)
    serializer = QuizSessionSerializer(session)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([AllowAny])
def validate_pin(request, code):
    exists = QuizSession.objects.filter(code=code, finished=False).exists()
    if exists:
        return Response({"valid": True})
    return Response({"valid": False}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([AllowAny])
def join_session(request, code):
    print(f"Join session called with code: {code}")
    print(f"Request data: {request.data}")
    print(f"Request headers: {request.headers}")
    
    username = request.data.get('username')
    avatar_id = request.data.get('avatar_id', 0)
    if not username:
        return Response({"error": "Username is required"}, status=status.HTTP_400_BAD_REQUEST)
    
    # Clean the code parameter
    code = code.strip().upper()
    print(f"Cleaned code: {code}")
    
    try:
        # First check if session exists
        session = QuizSession.objects.get(code=code, finished=False)
        print(f"Found session: {session}")
        
        # Check if username is already taken in this session
        existing_participant = Participant.objects.filter(session=session, username=username).first()
        if existing_participant:
            print(f"Found existing participant: {existing_participant}")
            return Response({
                "error": "Username is already taken, please choose another."
            }, status=status.HTTP_409_CONFLICT)
        
        # Create new participant
        participant = Participant.objects.create(
            session=session,
            username=username,
            avatar_id=avatar_id
        )
        print(f"Created new participant: {participant}")
        serializer = ParticipantSerializer(participant)
        return Response(serializer.data)
        
    except QuizSession.DoesNotExist:
        print(f"Session not found: {code}")
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        print(f"Exception occurred: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({"error": f"Server error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
def check_username_availability(request, code, username):
    """Check if a username is available in a specific session"""
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        existing_participant = Participant.objects.filter(session=session, username=username).first()
        
        return Response({
            "available": existing_participant is None,
            "message": "Username is available" if existing_participant is None else "Username is already taken"
        })
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
@permission_classes([AllowAny])
def session_participants(request, code):
    try:
        session = QuizSession.objects.get(code=code)
        participants = session.participants.all()
        serializer = ParticipantSerializer(participants, many=True)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([AllowAny])
def leave_session(request, code):
    """Remove a participant from the session"""
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        username = request.data.get('username')
        
        if not username:
            return Response({"error": "Username is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Remove participant from database
        participant = Participant.objects.filter(session=session, username=username).first()
        if participant:
            participant.delete()
            return Response({"message": "Successfully left session"})
        else:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)
            
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": f"Server error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def start_quiz(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)
        if not session.quiz_sets.exists():
            return Response({"error": "No quiz sets added to session"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Set the first quiz set as current
        first_quiz_set = session.quiz_sets.first()
        session.current_quiz_set = first_quiz_set.quiz_set
        session.current_question_index = 0  # Reset to first question
        session.started = True
        session.save()
        
        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def end_quiz(request, code):
    try:
        # Try to find the session regardless of finished status
        session = QuizSession.objects.get(code=code, host=request.user)
        
        # If session is not finished, stop the quiz
        if not session.finished:
            session.started = False  # Stop the quiz but don't mark session as finished
            session.save()
        
        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def end_session(request, code):
    try:
        # Try to find the session regardless of finished status
        session = QuizSession.objects.get(code=code, host=request.user)
        
        # If session is not finished, mark it as finished
        if not session.finished:
            session.finished = True
            session.save()
        
        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def next_quiz_set(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)
        
        # Mark current quiz set as completed
        if session.current_quiz_set:
            current_session_quiz = session.quiz_sets.filter(quiz_set=session.current_quiz_set).first()
            if current_session_quiz:
                current_session_quiz.completed = True
                current_session_quiz.save()
        
        # Find next uncompleted quiz set
        next_session_quiz = session.quiz_sets.filter(completed=False).first()
        
        if next_session_quiz:
            session.current_quiz_set = next_session_quiz.quiz_set
            session.current_question_index = 0  # Reset question index for new quiz set
            session.save()
            serializer = QuizSessionSerializer(session)
            return Response(serializer.data)
        else:
            # All quiz sets completed, end session
            session.finished = True
            session.save()
            serializer = QuizSessionSerializer(session)
            return Response({"message": "All quiz sets completed", "session": serializer.data})
            
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def next_question(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)
        
        if not session.current_quiz_set:
            return Response({"error": "No active quiz set"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Get questions for current quiz set
        questions = session.current_quiz_set.questions.all().order_by('order')
        total_questions = questions.count()
        
        if total_questions == 0:
            return Response({"error": "No questions in current quiz set"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if we're at the last question
        if session.current_question_index >= total_questions - 1:
            return Response({"error": "Already at the last question of this quiz set"}, status=status.HTTP_400_BAD_REQUEST)
        
        # Move to next question
        session.current_question_index += 1
        session.save()
        
        # Get the next question
        next_question = questions[session.current_question_index]
        
        serializer = QuizSessionSerializer(session)
        return Response({
            "session": serializer.data,
            "next_question": {
                "id": next_question.id,
                "text": next_question.text,
                "timer_seconds": next_question.timer_seconds,
                "order": next_question.order,
                "choices": [
                    {
                        "id": choice.id,
                        "text": choice.text,
                        "is_correct": choice.is_correct
                    } for choice in next_question.choices.all()
                ]
            },
            "question_index": session.current_question_index,
            "total_questions": total_questions
        })
            
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token

User = get_user_model()

# ----------------- Register Staff Admin -----------------
@api_view(['POST'])
@permission_classes([AllowAny])
def admin_register(request):
    email = request.data.get('email')
    password = request.data.get('password')
    username = request.data.get('username') or email.split('@')[0]

    if not email or not password:
        return Response({'error': 'email and password required'}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email=email).exists():
        return Response({'error': 'User already exists'}, status=status.HTTP_400_BAD_REQUEST)

    # Create staff admin (not superuser)
    user = User.objects.create_user(username=username, email=email, password=password, is_staff=True)
    token, _ = Token.objects.get_or_create(user=user)

    return Response({
        'token': token.key,
        'email': user.email,
        'username': user.username,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser
    })

# ----------------- Login Staff Admin -----------------
@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    username = request.data.get('username')
    password = request.data.get('password')

    if not username or not password:
        return Response({'error': 'username and password required'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(username=username, is_staff=True)
    except User.DoesNotExist:
        return Response({'error': 'invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.check_password(password):
        return Response({'error': 'invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

    token, _ = Token.objects.get_or_create(user=user)
    return Response({
        'token': token.key,
        'email': user.email,
        'username': user.username,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def reports_quiz(request, quiz_id: int):
    try:
        # Only owner can view reports for their quiz set
        quizset = QuizSet.objects.get(id=quiz_id, created_by=request.user)
    except QuizSet.DoesNotExist:
        return Response({"detail": "Quiz set not found"}, status=status.HTTP_404_NOT_FOUND)

    sessions_qs = SessionQuizSet.objects.filter(quiz_set=quizset).values_list('session_id', flat=True)
    participants_qs = Participant.objects.filter(session_id__in=sessions_qs)

    # Get all participants who joined (regardless of whether they submitted)
    all_participants = [
        {
            "username": p.username,
            "score": int(p.score or 0),
            "time_seconds": int((p.total_response_time or 0) / 1000),
            "submitted": p.score > 0 or p.total_response_time > 0,  # Track if they actually submitted
        }
        for p in participants_qs
    ]

    # Calculate present (submitted) vs absent (joined but didn't submit)
    total_joined = len(all_participants)
    present_count = len([p for p in all_participants if p["submitted"]])
    absent_count = total_joined - present_count

    data = {
        "total_joined": total_joined,
        "present_count": present_count,
        "absent_count": absent_count,
        "participants": all_participants,
    }
    return Response(data)