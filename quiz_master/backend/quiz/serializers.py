from rest_framework import serializers
from .models import QuizSet, Question, Choice, QuizSession, SessionQuizSet, Participant


class ChoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Choice
        fields = ['id', 'text', 'is_correct', 'image']


class QuestionSerializer(serializers.ModelSerializer):
    choices = ChoiceSerializer(many=True)

    class Meta:
        model = Question
        fields = ['id', 'text', 'timer_seconds', 'order', 'choices', 'image']


class QuizSetSerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True)

    class Meta:
        model = QuizSet
        fields = ['id', 'title', 'questions']

    def create(self, validated_data):
        questions_data = validated_data.pop('questions')
        quizset = super().create(validated_data)
        for q_data in questions_data:
            choices_data = q_data.pop('choices')
            question = Question.objects.create(quiz=quizset, **q_data)
            for c_data in choices_data:
                Choice.objects.create(question=question, **c_data)
        return quizset

    def update(self, instance, validated_data):
        instance.title = validated_data.get('title', instance.title)
        instance.save()

        if 'questions' in validated_data:
            instance.questions.all().delete()
            for q_data in validated_data['questions']:
                choices_data = q_data.pop('choices')
                question = Question.objects.create(quiz=instance, **q_data)
                for c_data in choices_data:
                    Choice.objects.create(question=question, **c_data)

        return instance


class SessionQuizSetSerializer(serializers.ModelSerializer):
    quiz_set = QuizSetSerializer(read_only=True)
    # Use PrimaryKeyRelatedField for write operations (correct FK handling)
    quiz_set_id = serializers.PrimaryKeyRelatedField(
        queryset=QuizSet.objects.all(),
        source='quiz_set',
        write_only=True,
        required=False,
    )

    class Meta:
        model = SessionQuizSet
        fields = ['id', 'quiz_set', 'quiz_set_id', 'order', 'completed', 'added_at']


def _session_total_questions(session):
    if not session:
        return 0
    if session.current_quiz_set_id:
        return session.current_quiz_set.questions.count()
    total = 0
    for sqs in session.quiz_sets.select_related('quiz_set').all():
        total += sqs.quiz_set.questions.count()
    return total


class ParticipantSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()
    avatar_svg = serializers.SerializerMethodField()
    correct_answers = serializers.SerializerMethodField()
    answered_count = serializers.SerializerMethodField()
    total_questions = serializers.SerializerMethodField()

    class Meta:
        model = Participant
        fields = [
            'id', 'username', 'joined_at', 'score', 'total_response_time',
            'avatar_id', 'avatar_url', 'avatar_svg',
            'correct_answers', 'answered_count', 'total_questions',
        ]

    def get_avatar_url(self, obj):
        return obj.avatar_url or None

    def get_avatar_svg(self, obj):
        return None

    def get_correct_answers(self, obj):
        return obj.answers.filter(correct=True).count()

    def get_answered_count(self, obj):
        return obj.answers.count()

    def get_total_questions(self, obj):
        return _session_total_questions(obj.session)


class QuizSessionSerializer(serializers.ModelSerializer):
    quiz_sets = SessionQuizSetSerializer(many=True, read_only=True)
    participants = ParticipantSerializer(many=True, read_only=True)
    current_quiz_set = QuizSetSerializer(read_only=True)

    class Meta:
        model = QuizSession
        fields = [
            'id', 'code', 'host', 'created_at', 'started', 'finished',
            'current_quiz_set', 'current_question_index', 'state',
            'current_question', 'timer_duration_seconds', 'session_active',
            'quiz_sets', 'participants',
        ]
