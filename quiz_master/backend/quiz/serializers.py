from rest_framework import serializers
from .models import QuizSet, Question, Choice, QuizSession, SessionQuizSet, Participant
from .game_start_utils import build_game_start_payload
from .question_image_utils import is_safe_question_image, resolve_question_image


class ChoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Choice
        fields = ['id', 'text', 'is_correct', 'image']


class QuestionSerializer(serializers.ModelSerializer):
    choices = ChoiceSerializer(many=True)

    class Meta:
        model = Question
        fields = ['id', 'text', 'timer_seconds', 'order', 'choices', 'image']

    def validate_image(self, value):
        if not is_safe_question_image(value):
            raise serializers.ValidationError("Invalid question image.")
        return resolve_question_image(value)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['image'] = resolve_question_image(data.get('image'))
        return data

    def update(self, instance, validated_data):
        choices_data = validated_data.pop('choices', None)
        if 'text' in validated_data:
            instance.text = validated_data['text']
        if 'timer_seconds' in validated_data:
            instance.timer_seconds = validated_data['timer_seconds']
        if 'order' in validated_data:
            instance.order = validated_data['order']
        if 'image' in validated_data:
            instance.image = resolve_question_image(validated_data['image'])
        elif not instance.image:
            instance.image = resolve_question_image(instance.image)
        instance.save()

        if choices_data is not None:
            instance.choices.all().delete()
            for c_data in choices_data:
                Choice.objects.create(question=instance, **c_data)

        return instance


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
            q_data['image'] = resolve_question_image(q_data.get('image'))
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
                q_data['image'] = resolve_question_image(q_data.get('image'))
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
        annotated = getattr(obj, 'correct_answers_count', None)
        if annotated is not None:
            return annotated
        return obj.answers.filter(correct=True).count()

    def get_answered_count(self, obj):
        annotated = getattr(obj, 'answered_count_val', None)
        if annotated is not None:
            return annotated
        return obj.answers.count()

    def get_total_questions(self, obj):
        if 'total_questions' in self.context:
            return self.context['total_questions']
        return _session_total_questions(obj.session)


class QuizSessionSerializer(serializers.ModelSerializer):
    quiz_sets = SessionQuizSetSerializer(many=True, read_only=True)
    participants = ParticipantSerializer(many=True, read_only=True)
    current_quiz_set = QuizSetSerializer(read_only=True)
    game_start = serializers.SerializerMethodField()

    class Meta:
        model = QuizSession
        fields = [
            'id', 'code', 'host', 'created_at', 'started', 'finished',
            'current_quiz_set', 'current_question_index', 'state',
            'current_question', 'timer_duration_seconds', 'session_active',
            'game_start', 'quiz_sets', 'participants',
        ]

    def get_game_start(self, obj):
        if getattr(obj, 'state', None) != QuizSession.STATE_STARTING:
            return None
        return build_game_start_payload(obj, first_question=obj.current_question)
