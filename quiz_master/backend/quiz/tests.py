import asyncio
import json
import urllib.error
from datetime import timedelta
from io import BytesIO
from unittest.mock import MagicMock, patch
from asgiref.sync import async_to_sync, sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .consumers import runtime_sessions
from .models import AnswerRecord, BackgroundSetting, Choice, Participant, Question, QuizSession, QuizSet, SessionQuizSet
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
        cache.clear()
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='ai_admin',
            email='aiadmin@example.com',
            password='password123',
            is_staff=True,
        )
        self.admin_token = Token.objects.create(user=self.admin_user)

    def tearDown(self):
        cache.clear()

    def _gemini_response(self, questions_payload):
        body = {
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": json.dumps({"questions": questions_payload})
                    }]
                }
            }]
        }
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(body).encode('utf-8')
        mock_resp.__enter__.return_value = mock_resp
        return mock_resp

    def test_ai_generate_requires_authentication(self):
        res = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 5}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_validates_inputs_and_missing_key(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')

        empty_topic = self.client.post('/api/quiz/ai-generate/', {'topic': '   ', 'count': 5}, format='json')
        self.assertEqual(empty_topic.status_code, status.HTTP_400_BAD_REQUEST)

        zero_count = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 0}, format='json')
        self.assertEqual(zero_count.status_code, status.HTTP_400_BAD_REQUEST)

        too_many = self.client.post('/api/quiz/ai-generate/', {'topic': 'Python', 'count': 31}, format='json')
        self.assertEqual(too_many.status_code, status.HTTP_400_BAD_REQUEST)

        bad_type = self.client.post(
            '/api/quiz/ai-generate/',
            {'topic': 'Python', 'count': 5, 'question_type': 'ESSAY'},
            format='json',
        )
        self.assertEqual(bad_type.status_code, status.HTTP_400_BAD_REQUEST)

        with patch.dict('os.environ', {'GEMINI_API_KEY': '', 'GOOGLE_API_KEY': ''}):
            no_key = self.client.post(
                '/api/quiz/ai-generate/',
                {'topic': 'Python', 'subject': 'Computer Science', 'difficulty': 'easy', 'count': 2, 'question_type': 'MCQ'},
                format='json',
            )
            self.assertEqual(no_key.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertEqual(no_key.data['code'], 'GEMINI_NOT_CONFIGURED')

    @patch.dict('os.environ', {'GEMINI_API_KEY': 'server-secret-key'})
    @patch('quiz.ai_question_generator.urllib.request.urlopen')
    def test_generates_validated_gemini_mcq_and_deduplicates_with_topup(self, mock_urlopen):
        first_batch = [
            {
                "question": "What is Python?",
                "options": {"A": "Programming language", "B": "Database", "C": "Operating system", "D": "Browser"},
                "correct_answer": "A",
                "explanation": "Python is a programming language.",
            },
            {
                "question": "What is Python?",
                "options": {"A": "Programming language", "B": "Database", "C": "Operating system", "D": "Browser"},
                "correct_answer": "A",
                "explanation": "Duplicate question must be filtered out.",
            },
            {
                "question": "Broken missing option?",
                "options": {"A": "Only one", "B": "Two"},
                "correct_answer": "A",
            },
        ]
        top_up_batch = [
            {
                "question": "Which keyword defines a function in Python?",
                "options": {"A": "func", "B": "def", "C": "define", "D": "lambda"},
                "correct_answer": "B",
                "explanation": "Python functions are defined using def.",
            }
        ]
        mock_urlopen.side_effect = [
            self._gemini_response(first_batch),
            self._gemini_response(top_up_batch),
        ]

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')
        res = self.client.post(
            '/api/quiz/ai-generate/',
            {
                'topic': 'Python',
                'subject': 'Computer Science',
                'difficulty': 'easy',
                'count': 2,
                'question_type': 'MCQ',
                'timer_seconds': 25,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['source'], 'gemini')
        self.assertEqual(res.data['subject'], 'Computer Science')
        self.assertEqual(res.data['count'], 2)
        self.assertEqual(len(res.data['questions']), 2)
        # Ensure generation does NOT auto-save to QuizSet table before user confirms
        self.assertEqual(QuizSet.objects.count(), 0)

        q1 = res.data['questions'][0]
        self.assertEqual(q1['question'], 'What is Python?')
        self.assertEqual(q1['options'], {"A": "Programming language", "B": "Database", "C": "Operating system", "D": "Browser"})
        self.assertEqual(q1['correct_answer'], 'A')
        self.assertEqual(q1['explanation'], 'Python is a programming language.')
        self.assertEqual(q1['timer_seconds'], 25)
        self.assertEqual(len(q1['choices']), 4)
        self.assertEqual(sum(1 for c in q1['choices'] if c['is_correct']), 1)

        # Ensure key is passed via header and never leaked into URL or response body
        req_obj = mock_urlopen.call_args_list[0][0][0]
        self.assertNotIn('server-secret-key', req_obj.full_url)
        self.assertEqual(req_obj.headers.get('X-goog-api-key'), 'server-secret-key')
        self.assertNotIn('server-secret-key', json.dumps(res.data))

    @patch.dict('os.environ', {'GEMINI_API_KEY': 'bad-key'})
    @patch('quiz.ai_question_generator.urllib.request.urlopen')
    def test_handles_gemini_errors_safely(self, mock_urlopen):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')

        # 1. Invalid API key (HTTP 403)
        mock_urlopen.side_effect = urllib.error.HTTPError(
            url='https://generativelanguage.googleapis.com/',
            code=403,
            msg='Forbidden',
            hdrs=None,
            fp=BytesIO(b'{"error":{"message":"API_KEY_INVALID"}}'),
        )
        r_key = self.client.post('/api/quiz/ai-generate/', {'topic': 'Maths', 'count': 2}, format='json')
        self.assertEqual(r_key.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(r_key.data['code'], 'GEMINI_INVALID_KEY')
        self.assertNotIn('bad-key', json.dumps(r_key.data))

        # 2. Quota exceeded (HTTP 429)
        mock_urlopen.side_effect = urllib.error.HTTPError(
            url='https://generativelanguage.googleapis.com/',
            code=429,
            msg='Too Many Requests',
            hdrs=None,
            fp=BytesIO(b'{"error":{"status":"RESOURCE_EXHAUSTED"}}'),
        )
        r_quota = self.client.post('/api/quiz/ai-generate/', {'topic': 'Maths', 'count': 2}, format='json')
        self.assertEqual(r_quota.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(r_quota.data['code'], 'GEMINI_QUOTA_EXCEEDED')

        # 3. API timeout
        mock_urlopen.side_effect = TimeoutError('timed out')
        r_timeout = self.client.post('/api/quiz/ai-generate/', {'topic': 'Science', 'count': 2}, format='json')
        self.assertEqual(r_timeout.status_code, status.HTTP_504_GATEWAY_TIMEOUT)
        self.assertEqual(r_timeout.data['code'], 'GEMINI_TIMEOUT')

        # 4. Network error
        mock_urlopen.side_effect = urllib.error.URLError('network unreachable')
        r_net = self.client.post('/api/quiz/ai-generate/', {'topic': 'Science', 'count': 2}, format='json')
        self.assertEqual(r_net.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(r_net.data['code'], 'GEMINI_NETWORK_ERROR')

        # 5. Empty response
        empty_resp = MagicMock()
        empty_resp.read.return_value = json.dumps({"candidates": []}).encode('utf-8')
        empty_resp.__enter__.return_value = empty_resp
        mock_urlopen.side_effect = [empty_resp]
        r_empty = self.client.post('/api/quiz/ai-generate/', {'topic': 'Science', 'count': 2}, format='json')
        self.assertEqual(r_empty.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(r_empty.data['code'], 'GEMINI_EMPTY_RESPONSE')

        # 6. Invalid JSON response
        bad_json_resp = MagicMock()
        bad_json_resp.read.return_value = json.dumps({
            "candidates": [{"content": {"parts": [{"text": "not valid json {{"}]}}]
        }).encode('utf-8')
        bad_json_resp.__enter__.return_value = bad_json_resp
        mock_urlopen.side_effect = [bad_json_resp]
        r_json = self.client.post('/api/quiz/ai-generate/', {'topic': 'Science', 'count': 2}, format='json')
        self.assertEqual(r_json.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(r_json.data['code'], 'GEMINI_INVALID_JSON')


def _make_minimal_pdf_bytes(lines):
    escaped = []
    y = 740
    for line in lines:
        safe = line.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
        escaped.append(f'1 0 0 1 72 {y} Tm ({safe}) Tj')
        y -= 18
    stream_data = ('BT\n/F1 12 Tf\n' + '\n'.join(escaped) + '\nET\n').encode('latin-1')
    objs = [
        b'1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
        b'2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
        b'3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n',
        b'4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
        f'5 0 obj\n<< /Length {len(stream_data)} >>\nstream\n'.encode('latin-1') + stream_data + b'endstream\nendobj\n',
    ]
    out = bytearray(b'%PDF-1.4\n')
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f'xref\n0 {len(objs) + 1}\n0000000000 65535 f \n'.encode('latin-1'))
    for off in offsets[1:]:
        out.extend(f'{off:010d} 00000 n \n'.encode('latin-1'))
    out.extend(f'trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF'.encode('latin-1'))
    return bytes(out)


class PDFUploadAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='pdf_admin',
            email='pdf@example.com',
            password='password123',
            is_staff=True,
        )
        self.token = Token.objects.create(user=self.user)

    def test_upload_pdf_and_parse_alias_extract_questions(self):
        pdf_bytes = _make_minimal_pdf_bytes([
            'Science Sample Quiz',
            'Q1. What planet is closest to the Sun?',
            'A) Venus',
            'B) Mercury',
            'C) Earth',
            'D) Mars',
            'Answer: B',
        ])
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')

        for endpoint in ('/api/quiz/upload-pdf/', '/api/quizsets/parse-pdf/'):
            uploaded = SimpleUploadedFile('science.pdf', pdf_bytes, content_type='application/pdf')
            res = self.client.post(endpoint, {'file': uploaded}, format='multipart')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res.data['count'], 1)
            self.assertEqual(res.data['title'], 'Science Sample Quiz')
            q = res.data['questions'][0]
            self.assertEqual(q['text'], 'What planet is closest to the Sun?')
            self.assertFalse(q['choices'][0]['is_correct'])
            self.assertTrue(q['choices'][1]['is_correct'])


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
        self.host_token = Token.objects.create(user=self.host)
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
            host1 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/?token={self.host_token.key}')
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
            host1 = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/?token={self.host_token.key}')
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
            # Duplicate rapid answer submission by same player must be ignored
            await p1_re.send_json_to({
                'action': 'answer',
                'username': 'PlayerA',
                'selected_choice_id': c1.id,
                'response_time_ms': 460,
            })
            await asyncio.sleep(0.15)
            self.assertEqual(rs['counts'][str(c1.id)], 1)

            @sync_to_async
            def count_answers():
                return AnswerRecord.objects.filter(participant__session=self.s1, question=self.q1_s1).count()

            self.assertEqual(await count_answers(), 1)

            await host1.disconnect()
            await p1_re.disconnect()

        async_to_sync(scenario)()

    def test_unauthenticated_ws_client_cannot_execute_host_actions(self):
        app = URLRouter(websocket_urlpatterns)

        async def scenario():
            player = WebsocketCommunicator(app, f'/ws/quiz/{self.s1.code}/')
            ok, _ = await player.connect()
            self.assertTrue(ok)
            await player.send_json_to({'action': 'join', 'username': 'PlayerA', 'avatar_id': 0})
            await player.send_json_to({'action': 'start_quiz'})

            got_error = False
            for _ in range(5):
                if await player.receive_nothing(timeout=0.15):
                    break
                msg = await player.receive_json_from(timeout=1.0)
                if msg.get('type') == 'error' and 'Host authentication' in msg.get('message', ''):
                    got_error = True
                    break
            self.assertTrue(got_error)

            @sync_to_async
            def session_still_unstarted():
                return not QuizSession.objects.get(code=self.s1.code).started

            self.assertTrue(await session_still_unstarted())
            await player.disconnect()

        async_to_sync(scenario)()

    def test_session_participants_avoids_n_plus_one_queries(self):
        for idx in range(15):
            Participant.objects.create(session=self.s1, username=f'LoadTester{idx}', avatar_id=idx % 5)
        client = APIClient()
        with self.assertNumQueries(4):
            res = client.get(f'/api/session/{self.s1.code}/participants/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 17)
