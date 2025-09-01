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
        # Don't create QuizSet here - let the ViewSet handle it
        # The created_by field will be set by perform_create
        quizset = super().create(validated_data)
        
        # Now create the questions and choices
        for q_data in questions_data:
            choices_data = q_data.pop('choices')
            question = Question.objects.create(quiz=quizset, **q_data)
            for c_data in choices_data:
                Choice.objects.create(question=question, **c_data)
        return quizset

    def update(self, instance, validated_data):
        # Update quiz set title
        instance.title = validated_data.get('title', instance.title)
        instance.save()
        
        # Handle questions update if provided
        if 'questions' in validated_data:
            questions_data = validated_data['questions']
            
            # Clear existing questions and choices
            instance.questions.all().delete()
            
            # Create new questions and choices
            for q_data in questions_data:
                choices_data = q_data.pop('choices')
                question = Question.objects.create(quiz=instance, **q_data)
                for c_data in choices_data:
                    Choice.objects.create(question=question, **c_data)
        
        return instance

class SessionQuizSetSerializer(serializers.ModelSerializer):
    quiz_set = QuizSetSerializer(read_only=True)
    quiz_set_id = serializers.IntegerField(write_only=True)
    
    class Meta:
        model = SessionQuizSet
        fields = ['id', 'quiz_set', 'quiz_set_id', 'order', 'completed', 'added_at']

class ParticipantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Participant
        fields = ['id', 'username', 'joined_at', 'score', 'total_response_time']

class QuizSessionSerializer(serializers.ModelSerializer):
    quiz_sets = SessionQuizSetSerializer(many=True, read_only=True)
    participants = ParticipantSerializer(many=True, read_only=True)
    current_quiz_set = QuizSetSerializer(read_only=True)
    
    class Meta:
        model = QuizSession
        fields = ['id', 'code', 'host', 'created_at', 'started', 'finished', 'current_quiz_set', 'quiz_sets', 'participants']
