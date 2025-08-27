from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import QuizSet, QuizSession
from .serializers import QuizSetSerializer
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
    


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_session(request):
    quiz_id = request.data.get('quiz_id')
    quiz = get_object_or_404(QuizSet, pk=quiz_id)
    # Prevent multiple active sessions per host
    existing = QuizSession.objects.filter(host=request.user, finished=False).first()
    if existing:
        return Response({"error": "Active session already exists", "code": existing.code}, status=status.HTTP_409_CONFLICT)
    code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    session = QuizSession.objects.create(quiz=quiz, code=code, host=request.user, started=False, finished=False)
    return Response({"code": session.code})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def session_quiz(request, code):
    session = get_object_or_404(QuizSession, code=code)
    serializer = QuizSetSerializer(session.quiz)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([AllowAny])
def validate_pin(request, code):
    exists = QuizSession.objects.filter(code=code, finished=False).exists()
    if exists:
        return Response({"valid": True})
    return Response({"valid": False}, status=status.HTTP_404_NOT_FOUND)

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
