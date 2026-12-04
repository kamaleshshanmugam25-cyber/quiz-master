import asyncio
from datetime import timedelta
from asgiref.sync import async_to_sync, sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .consumers import runtime_sessions
from .models import BackgroundSetting, Choice, Participant, Question, QuizSession, QuizSet, SessionQuizSet
from .question_image_utils import DEFAULT_QUESTION_IMAGE
from .routing import websocket_urlpatterns

User = get_user_model()


class BackgroundThemeAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='admin_user',
            email='admin@example.com',
            password='password123',
            is_staff=True,
        )
        self.regular_user = User.objects.create_user(
            username='player_user',
            email='player@example.com',
            password='password123',
            is_staff=False,
        )
        self.admin_token = Token.objects.create(user=self.admin_user)
        self.regular_token = Token.objects.create(user=self.regular_user)

    def test_get_default_background_theme_is_public(self):
        res = self.client.get('/api/background-theme/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['theme_id'], BackgroundSetting.THEME_OCEAN_GOLD)

    def test_post_background_theme_requires_authentication(self):
        res = self.client.post('/api/background-theme/', {'theme_id': 'midnight-aurora'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_post_background_theme_forbids_non_staff_users(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.regular_token.key}')
        res = self.client.post('/api/background-theme/', {'theme_id': 'midnight-aurora'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_update_and_persist_background_theme(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post('/api/background-theme/', {'theme_id': 'midnight-aurora'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['theme_id'], 'midnight-aurora')

        self.client.credentials()
        public_res = self.client.get('/api/background-theme/')
        self.assertEqual(public_res.status_code, status.HTTP_200_OK)
        self.assertEqual(public_res.data['theme_id'], 'midnight-aurora')

    def test_admin_can_attach_background_image_to_selected_theme(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post(
            '/api/background-theme/',
            {'theme_id': 'cosmic-neon', 'custom_image_url': '/media/backgrounds/stage.png'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['theme_id'], 'cosmic-neon')
        self.assertEqual(res.data['custom_image_url'], '/media/backgrounds/stage.png')

        self.client.credentials()
        public_res = self.client.get('/api/background-theme/')
        self.assertEqual(public_res.data['theme_id'], 'cosmic-neon')
        self.assertEqual(public_res.data['custom_image_url'], '/media/backgrounds/stage.png')

    def test_rejects_invalid_theme_and_unsafe_gradient(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        bad_theme = self.client.post('/api/background-theme/', {'theme_id': 'unknown-theme'}, format='json')
        self.assertEqual(bad_theme.status_code, status.HTTP_400_BAD_REQUEST)

        bad_grad = self.client.post(
            '/api/background-theme/',
            {'theme_id': 'custom', 'custom_gradient': 'url(javascript:alert(1))'},
            format='json',
        )
        self.assertEqual(bad_grad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_upload_background_image_admin_only_and_validates_extension(self):
        png_bytes = (
            b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
            b'\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00'
            b'\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
        )
        upload = SimpleUploadedFile('bg.png', png_bytes, content_type='image/png')

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.regular_token.key}')
        forbidden = self.client.post('/api/background-theme/upload/', {'image': upload}, format='multipart')
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        bad_file = SimpleUploadedFile('script.txt', b'hello', content_type='text/plain')
        invalid = self.client.post('/api/background-theme/upload/', {'image': bad_file}, format='multipart')
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)

        valid_upload = SimpleUploadedFile('bg.png', png_bytes, content_type='image/png')
        ok = self.client.post('/api/background-theme/upload/', {'image': valid_upload}, format='multipart')
        self.assertEqual(ok.status_code, status.HTTP_201_CREATED)
        self.assertTrue(ok.data['url'].startswith('/media/backgrounds/'))

    def test_admin_can_toggle_pure_image_mode_no_overlay(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post(
            '/api/background-theme/',
            {
                'theme_id': 'cosmic-neon',
                'custom_gradient': 'no-overlay',
                'custom_image_url': '/media/backgrounds/stage.png',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['custom_gradient'], 'no-overlay')
        self.assertEqual(res.data['custom_image_url'], '/media/backgrounds/stage.png')

        # Switching back to empty gradient ("with color") clears no-overlay
        res_color = self.client.post(
            '/api/background-theme/',
            {
                'theme_id': 'cosmic-neon',
                'custom_gradient': '',
                'custom_image_url': '/media/backgrounds/stage.png',
            },
            format='json',
        )
        self.assertEqual(res_color.status_code, status.HTTP_200_OK)
        self.assertEqual(res_color.data['custom_gradient'], '')


class QuestionImageAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.host_user = User.objects.create_user(
            username='host_user',
            email='host@example.com',
            password='password123',
            is_staff=True,
        )
        self.other_user = User.objects.create_user(
            username='other_user',
            email='other@example.com',
            password='password123',
            is_staff=True,
        )
        self.host_token = Token.objects.create(user=self.host_user)
        self.other_token = Token.objects.create(user=self.other_user)

    def test_create_quizset_sets_default_image_when_not_uploaded(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        payload = {
            'title': 'Sky & Nature Quiz',
            'questions': [
                {
                    'text': 'What color is the sky on a sunny day?',
                    'timer_seconds': 20,
                    'image': None,
                    'choices': [
                        {'text': 'Red', 'is_correct': False},
                        {'text': 'Blue', 'is_correct': True},
                    ],
                },
                {
                    'text': 'Custom photo question?',
                    'timer_seconds': 25,
                    'image': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                    'choices': [
                        {'text': 'Yes', 'is_correct': True},
                        {'text': 'No', 'is_correct': False},
                    ],
                },
            ],
        }
        res = self.client.post('/api/quizsets/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['questions'][0]['image'], DEFAULT_QUESTION_IMAGE)
        self.assertTrue(res.data['questions'][1]['image'].startswith('data:image/png;base64,'))

    def test_legacy_question_without_image_serializes_default_image(self):
        quiz = QuizSet.objects.create(title='Legacy Quiz', created_by=self.host_user)
        q = Question.objects.create(quiz=quiz, text='Legacy Q', timer_seconds=20, order=1, image=None)
        Choice.objects.create(question=q, text='A', is_correct=True)
        Choice.objects.create(question=q, text='B', is_correct=False)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        res = self.client.get(f'/api/quizsets/{quiz.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['questions'][0]['image'], DEFAULT_QUESTION_IMAGE)

    def test_add_questions_and_live_image_update_endpoint(self):
        quiz = QuizSet.objects.create(title='Live Quiz', created_by=self.host_user)
        session = QuizSession.objects.create(code='123456', host=self.host_user, current_quiz_set=quiz)
        SessionQuizSet.objects.create(session=session, quiz_set=quiz, order=0)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        add_res = self.client.post(
            f'/api/session/{session.code}/add-questions/',
            {
                'questions': [
                    {
                        'text': 'Added without image',
                        'timer_seconds': 20,
                        'choices': [
                            {'text': 'Opt 1', 'is_correct': True},
                            {'text': 'Opt 2', 'is_correct': False},
                        ],
                    }
                ]
            },
            format='json',
        )
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)
        qid = add_res.data['questions'][0]['id']
        self.assertEqual(add_res.data['questions'][0]['image'], DEFAULT_QUESTION_IMAGE)

        custom_uri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        upd_res = self.client.post(
            f'/api/session/{session.code}/questions/{qid}/image/',
            {'image': custom_uri},
            format='json',
        )
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)
        self.assertEqual(upd_res.data['image'], custom_uri)

        # Reset back to default
        reset_res = self.client.post(
            f'/api/session/{session.code}/questions/{qid}/image/',
            {'image': ''},
            format='json',
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)
        self.assertEqual(reset_res.data['image'], DEFAULT_QUESTION_IMAGE)

        # Reject unsafe URI
        bad_res = self.client.post(
            f'/api/session/{session.code}/questions/{qid}/image/',
            {'image': 'javascript:alert(1)'},
            format='json',
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Reject non-host user
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.other_token.key}')
        other_res = self.client.post(
            f'/api/session/{session.code}/questions/{qid}/image/',
            {'image': custom_uri},
            format='json',
        )
        self.assertEqual(other_res.status_code, status.HTTP_404_NOT_FOUND)


class AIGenerateQuestionsAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='ai_admin',
            email='aiadmin@example.com',
            password='password123',
            is_staff=True,
        )
        self.admin_token = Token.objects.create(user=self.admin_user)

    def test_ai_generate_requires_authentication(self):
        res = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 5}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_generates_exact_count_for_python_topic(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post(
            '/api/quiz/ai-generate/',
            {'topic': 'Python', 'count': 7, 'difficulty': 'mixed', 'timer_seconds': 30},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['title'], 'Python Quiz')
        self.assertEqual(res.data['count'], 7)
        questions = res.data['questions']
        self.assertEqual(len(questions), 7)
        for q in questions:
            self.assertTrue(q['text'])
            self.assertEqual(q['timer_seconds'], 30)
            self.assertEqual(q['image'], DEFAULT_QUESTION_IMAGE)
            self.assertEqual(len(q['choices']), 4)
            correct_count = sum(1 for c in q['choices'] if c['is_correct'])
            self.assertEqual(correct_count, 1)

    def test_generates_exact_count_for_custom_topic(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post(
            '/api/quiz/ai-generate/',
            {'topic': 'Kubernetes Microservices', 'count': 6},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 6)
        texts = [q['text'] for q in res.data['questions']]
        self.assertEqual(len(set(texts)), 6)
        self.assertTrue(all('Kubernetes Microservices' in t for t in texts))

    def test_validates_topic_and_count_bounds(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        empty_topic = self.client.post('/api/quiz/ai-generate/', {'topic': '   ', 'count': 5}, format='json')
        self.assertEqual(empty_topic.status_code, status.HTTP_400_BAD_REQUEST)

        zero_count = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 0}, format='json')
        self.assertEqual(zero_count.status_code, status.HTTP_400_BAD_REQUEST)

        too_many = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 31}, format='json')
        self.assertEqual(too_many.status_code, status.HTTP_400_BAD_REQUEST)


class LiveGameStartAPITests(TestCase):
    def setUp(self):
        runtime_sessions.clear()
        self.client = APIClient()
        self.host_user = User.objects.create_user(
            username='start_host',
            email='starthost@example.com',
            password='password123',
            is_staff=True,
        )
        self.other_user = User.objects.create_user(
            username='other_host',
            email='otherhost@example.com',
            password='password123',
            is_staff=True,
        )
        self.host_token = Token.objects.create(user=self.host_user)
        self.other_token = Token.objects.create(user=self.other_user)

        self.quiz = QuizSet.objects.create(title='Python Mastery', created_by=self.host_user)
        self.q1 = Question.objects.create(quiz=self.quiz, text='What is def?', timer_seconds=25, order=1)
        Choice.objects.create(question=self.q1, text='Function keyword', is_correct=True)
        Choice.objects.create(question=self.q1, text='Loop keyword', is_correct=False)

        self.session = QuizSession.objects.create(code='654321', host=self.host_user)
        SessionQuizSet.objects.create(session=self.session, quiz_set=self.quiz, order=0)

    def tearDown(self):
        runtime_sessions.clear()

    def test_only_host_can_start_and_duplicate_start_is_blocked(self):
        unauth = self.client.post(f'/api/session/{self.session.code}/start/', {}, format='json')
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.other_token.key}')
        forbidden = self.client.post(f'/api/session/{self.session.code}/start/', {}, format='json')
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        first = self.client.post(f'/api/session/{self.session.code}/start/', {}, format='json')
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(first.data['state'], QuizSession.STATE_WAITING)
        self.assertTrue(first.data['started'])
        self.assertIsNone(first.data['game_start'])

        dup_start = self.client.post(f'/api/session/{self.session.code}/start/', {}, format='json')
        self.assertEqual(dup_start.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(dup_start.data['already_started'])

        broadcast_res = self.client.post(f'/api/session/{self.session.code}/broadcast/', {}, format='json')
        self.assertEqual(broadcast_res.status_code, status.HTTP_200_OK)
        self.assertEqual(broadcast_res.data['state'], QuizSession.STATE_STARTING)
        self.assertTrue(broadcast_res.data['started'])
        self.assertIsNotNone(broadcast_res.data['game_start'])
        self.assertEqual(broadcast_res.data['game_start']['topic'], 'Python Mastery')
        self.assertEqual(broadcast_res.data['game_start']['countdown'], 5)
        self.assertEqual(broadcast_res.data['game_start']['countdown_ms'], 5000)
        self.assertEqual(broadcast_res.data['game_start']['question_id'], self.q1.id)
        self.assertEqual(broadcast_res.data['game_start']['status'], 'starting')

        self.session.refresh_from_db()
        original_started_at = self.session.state_started_at

        dup = self.client.post(f'/api/session/{self.session.code}/broadcast/', {}, format='json')
        self.assertEqual(dup.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(dup.data['already_started'])

        self.session.refresh_from_db()
        self.assertEqual(self.session.state_started_at, original_started_at)

    def test_mid_countdown_recovery_and_late_join_blocked(self):
        # Join player before game starts
        join_ok = self.client.post(f'/api/join/{self.session.code}/', {'username': 'Alice', 'avatar_id': 1}, format='json')
        self.assertEqual(join_ok.status_code, status.HTTP_200_OK)

        # Start quiz
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        start_res = self.client.post(f'/api/session/{self.session.code}/start/', {}, format='json')
        self.assertEqual(start_res.status_code, status.HTTP_200_OK)

        # New player trying to join after start is blocked
        self.client.credentials()
        late_join = self.client.post(f'/api/join/{self.session.code}/', {'username': 'LateBob'}, format='json')
        self.assertEqual(late_join.status_code, status.HTTP_403_FORBIDDEN)

        # Broadcast triggers 5s countdown
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.host_token.key}')
        broadcast_res = self.client.post(f'/api/session/{self.session.code}/broadcast/', {}, format='json')
        self.assertEqual(broadcast_res.status_code, status.HTTP_200_OK)
        self.assertEqual(broadcast_res.data['state'], QuizSession.STATE_STARTING)

        # Simulate 1.6s elapsed during 5s countdown -> remaining ~3400ms (not reset to 5000ms)
        self.session.refresh_from_db()
        self.session.state_started_at = timezone.now() - timedelta(milliseconds=1600)
        self.session.save(update_fields=['state_started_at'])

        reconnect_res = self.client.get(f'/api/session/{self.session.code}/')
        self.assertEqual(reconnect_res.status_code, status.HTTP_200_OK)
        self.assertEqual(reconnect_res.data['state'], QuizSession.STATE_STARTING)
        self.assertLess(reconnect_res.data['game_start']['countdown_remaining_ms'], 3800)
        self.assertGreater(reconnect_res.data['game_start']['countdown_remaining_ms'], 2500)

        # Once 5.65s countdown elapses (>5650ms), session promotes cleanly to Question 1
        self.session.state_started_at = timezone.now() - timedelta(milliseconds=6200)
        self.session.save(update_fields=['state_started_at'])
        q1_res = self.client.get(f'/api/session/{self.session.code}/')
        self.assertEqual(q1_res.status_code, status.HTTP_200_OK)
        self.assertEqual(q1_res.data['state'], QuizSession.STATE_QUESTION)
        self.assertEqual(q1_res.data['current_question'], self.q1.id)


class LiveGameStartWebSocketTests(TransactionTestCase):
    def setUp(self):
        runtime_sessions.clear()
        self.host = User.objects.create_user(
            username='ws_host',
            email='wshost@example.com',
            password='password123',
            is_staff=True,
        )
        self.quiz1 = QuizSet.objects.create(title='Python Track', created_by=self.host)
        self.q1_s1 = Question.objects.create(quiz=self.quiz1, text='Q1 Python?', timer_seconds=15, order=1)
        Choice.objects.create(question=self.q1_s1, text='Yes', is_correct=True)
        Choice.objects.create(question=self.q1_s1, text='No', is_correct=False)

        self.quiz2 = QuizSet.objects.create(title='SQL Track', created_by=self.host)
        self.q1_s2 = Question.objects.create(quiz=self.quiz2, text='Q1 SQL?', timer_seconds=15, order=1)
        Choice.objects.create(question=self.q1_s2, text='SELECT', is_correct=True)
        Choice.objects.create(question=self.q1_s2, text='DROP', is_correct=False)

        self.s1 = QuizSession.objects.create(code='111222', host=self.host)
        SessionQuizSet.objects.create(session=self.s1, quiz_set=self.quiz1, order=0)

        self.s2 = QuizSession.objects.create(code='333444', host=self.host)
        SessionQuizSet.objects.create(session=self.s2, quiz_set=self.quiz2, order=0)

        Participant.objects.create(session=self.s1, username='PlayerA', avatar_id=0)
        Participant.objects.create(session=self.s1, username='PlayerB', avatar_id=1)
        Participant.objects.create(session=self.s2, username='OtherRoomPlayer', avatar_id=2)

    def tearDown(self):
        for rs in list(runtime_sessions.values()):
            for k in ('_countdown_task', 'close_task', '_graph_task', '_lobby_task'):
                task = rs.get(k)
                if task and not task.done():
                    task.cancel()
        runtime_sessions.clear()

    def test_multiplayer_synchronized_start_reconnect_and_session_isolation(self):
        app = URLRouter(websocket_urlpatterns)

        async def scenario():
            host1 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            p1 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            p2 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            other = WebsocketCommunicator(app, f'/ws/quiz/{self.s2.code}/')

            for comm in (host1, p1, p2, other):
                ok, _ = await comm.connect()
                self.assertTrue(ok)

            await p1.send_json_to({'action': 'join', 'username': 'PlayerA', 'avatar_id': 0})
            await p2.send_json_to({'action': 'join', 'username': 'PlayerB', 'avatar_id': 1})
            await other.send_json_to({'action': 'join', 'username': 'OtherRoomPlayer', 'avatar_id': 2})

            # Drain initial join/sync messages cleanly without triggering receive timeouts
            # (asgiref receive_output cancels communicator future on TimeoutError).
            async def drain(comm):
                msgs = []
                while not await comm.receive_nothing(timeout=0.15):
                    while not comm.output_queue.empty():
                        msgs.append(await comm.receive_json_from(timeout=1.0))
                return msgs

            await drain(host1)
            await drain(p1)
            await drain(p2)
            await drain(other)

            # Host starts Session 1 via WS start_quiz
            await host1.send_json_to({'action': 'start_quiz'})
            await host1.send_json_to({'action': 'start_countdown'})

            async def wait_for_type(comm, msg_type, timeout=5.0):
                deadline = timezone.now() + timedelta(seconds=timeout)
                while timezone.now() < deadline:
                    msg = await comm.receive_json_from(timeout=timeout)
                    if msg.get('type') == msg_type:
                        return msg
                raise AssertionError(f'Did not receive {msg_type}')

            gs_p1 = await wait_for_type(p1, 'game_start')
            gs_p2 = await wait_for_type(p2, 'game_start')
            self.assertEqual(gs_p1['game_pin'], self.s1.code)
            self.assertEqual(gs_p1['topic'], 'Python Track')
            self.assertEqual(gs_p1['countdown'], 5)
            self.assertEqual(gs_p1['countdown_ms'], 5000)
            self.assertEqual(gs_p1['question_id'], self.q1_s1.id)
            self.assertEqual(gs_p1['started_at_ms'], gs_p2['started_at_ms'])
            self.assertEqual(gs_p2['topic'], 'Python Track')

            # Second session PIN2 must receive zero events from PIN1
            self.assertTrue(await other.receive_nothing(timeout=0.25))

            # Clear any trailing status event (e.g., host_update) from the first valid start
            await drain(p1)

            # Sending duplicate start_quiz does NOT re-broadcast another game_start
            await host1.send_json_to({'action': 'start_quiz'})
            await host1.send_json_to({'action': 'start_countdown'})
            self.assertTrue(await p1.receive_nothing(timeout=0.25))

            # Player reconnects mid-countdown via get_state and gets synced remaining ms
            p1_re = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            ok_re, _ = await p1_re.connect()
            self.assertTrue(ok_re)
            await p1_re.send_json_to({'action': 'get_state', 'username': 'PlayerA'})
            sync_msg = await wait_for_type(p1_re, 'current_state')
            self.assertEqual(sync_msg['status'], 'starting')
            self.assertEqual(sync_msg['topic'], 'Python Track')
            self.assertLessEqual(sync_msg['countdown_remaining_ms'], 5000)

            # Wait for 5.65s countdown task to automatically open Question 1 for all connected players
            q_p1 = await wait_for_type(p1, 'question', timeout=8.0)
            q_p2 = await wait_for_type(p2, 'question', timeout=3.0)
            self.assertEqual(q_p1['question']['id'], self.q1_s1.id)
            self.assertEqual(q_p2['question']['id'], self.q1_s1.id)

            for comm in (host1, p1, p2, other, p1_re):
                await comm.disconnect()

        async_to_sync(scenario)()

    def test_expired_starting_hydration_initializes_counts_and_broadcasts_q1(self):
        app = URLRouter(websocket_urlpatterns)
        c1 = self.q1_s1.choices.first()

        async def scenario():
            host1 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            ok, _ = await host1.connect()
            self.assertTrue(ok)
            await host1.send_json_to({'action': 'start_quiz'})
            await host1.send_json_to({'action': 'start_countdown'})

            async def wait_for_type(comm, msg_type, timeout=5.0):
                deadline = timezone.now() + timedelta(seconds=timeout)
                while timezone.now() < deadline:
                    msg = await comm.receive_json_from(timeout=timeout)
                    if msg.get('type') == msg_type:
                        return msg
                raise AssertionError(f'Did not receive {msg_type}')

            await wait_for_type(host1, 'game_start')

            # Backdate state_started_at in DB so countdown has expired (>5650ms)
            @sync_to_async
            def expire_countdown_in_db():
                s = QuizSession.objects.get(code=self.s1.code)
                s.state_started_at = timezone.now() - timedelta(milliseconds=6200)
                s.save(update_fields=['state_started_at'])

            await expire_countdown_in_db()

            # Simulate player reconnecting and requesting state right as countdown expires
            p1_re = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            ok_re, _ = await p1_re.connect()
            self.assertTrue(ok_re)
            await p1_re.send_json_to({'action': 'join', 'username': 'PlayerA', 'avatar_id': 0})

            q_host = await wait_for_type(host1, 'question', timeout=3.0)
            self.assertEqual(q_host['question']['id'], self.q1_s1.id)

            rs = runtime_sessions.get(self.s1.code)
            self.assertIsNotNone(rs)
            self.assertIn(str(c1.id), rs['counts'])
            self.assertEqual(rs['counts'][str(c1.id)], 0)

            await p1_re.send_json_to({
                'action': 'answer',
                'username': 'PlayerA',
                'selected_choice_id': c1.id,
                'response_time_ms': 450,
            })
            await asyncio.sleep(0.1)
            self.assertEqual(rs['counts'][str(c1.id)], 1)

            await host1.disconnect()
            await p1_re.disconnect()

        async_to_sync(scenario)()
