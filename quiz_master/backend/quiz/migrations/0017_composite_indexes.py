from django.db import migrations, models


class Migration(migrations.Migration):

	dependencies = [
		('quiz', '0016_user_default_timer_seconds'),
	]

	operations = [
		# QuizSession: common queries filter by code+finished, host+finished
		migrations.AddIndex(
			model_name='quizsession',
			index=models.Index(fields=['code', 'finished'], name='quizsession_code_finished'),
		),
		migrations.AddIndex(
			model_name='quizsession',
			index=models.Index(fields=['host', 'finished'], name='quizsession_host_finished'),
		),

		# Participant: frequent lookups by (session, username)
		migrations.AddIndex(
			model_name='participant',
			index=models.Index(fields=['session', 'username'], name='participant_session_username'),
		),

		# SessionQuizSet: filter by (session, completed) and ordered by order
		migrations.AddIndex(
			model_name='sessionquizset',
			index=models.Index(fields=['session', 'completed', 'order'], name='sqs_session_completed_order'),
		),

		# Question: access questions within a quiz ordered by order
		migrations.AddIndex(
			model_name='question',
			index=models.Index(fields=['quiz', 'order'], name='question_quiz_order'),
		),

		# QuizSet: get by id with created_by owner guard
		migrations.AddIndex(
			model_name='quizset',
			index=models.Index(fields=['created_by', 'id'], name='quizset_created_by_id'),
		),
	]


