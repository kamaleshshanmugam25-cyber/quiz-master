from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import QuizSet, QuizSession, SessionQuizSet, Participant
from .serializers import QuizSetSerializer, QuizSessionSerializer, SessionQuizSetSerializer, ParticipantSerializer
import random, string
from rest_framework.permissions import IsAuthenticated, AllowAny

class QuizSetViewSet(viewsets.ModelViewSet):
    queryset = QuizSet.objects.all()
    serializer_class = QuizSetSerializer
    permission_classes = [IsAuthenticated]  # require login

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def quizsets(request):
    if request.method == 'GET':
        quizzes = QuizSet.objects.all()
        serializer = QuizSetSerializer(quizzes, many=True)
        return Response(serializer.data)

    if request.method == 'POST':
        serializer = QuizSetSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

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
        code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        if not QuizSession.objects.filter(code=code).exists():
            break
    
    # Create session
    session = QuizSession.objects.create(code=code, host=request.user, started=False, finished=False)
    
    # Add quiz sets to session
    for i, quiz_set_id in enumerate(quiz_set_ids):
        try:
            quiz_set = QuizSet.objects.get(id=quiz_set_id)
            SessionQuizSet.objects.create(
                session=session,
                quiz_set=quiz_set,
                order=i
            )
        except QuizSet.DoesNotExist:
            continue
    
    return Response({"code": session.code, "session_id": session.id})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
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
    username = request.data.get('username')
    if not username:
        return Response({"error": "Username is required"}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        participant, created = Participant.objects.get_or_create(
            session=session,
            username=username
        )
        serializer = ParticipantSerializer(participant)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
@permission_classes([AllowAny])
def session_participants(request, code):
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        participants = session.participants.all()
        serializer = ParticipantSerializer(participants, many=True)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)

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
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)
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
    email = request.data.get('email')
    password = request.data.get('password')

    if not email or not password:
        return Response({'error': 'email and password required'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email, is_staff=True)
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
