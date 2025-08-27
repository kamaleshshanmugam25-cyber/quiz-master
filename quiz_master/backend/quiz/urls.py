from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import QuizSetViewSet, create_session, admin_login, admin_register, quizsets, session_quiz, validate_pin

router = DefaultRouter()
router.register(r'quizsets', QuizSetViewSet, basename='quizset')

urlpatterns = [
    path('', include(router.urls)),            # /api/quizsets/
    path('create_session/', create_session),   # /api/create_session/
    path('admin-login/', admin_login),         # /api/admin-login/
    path('admin-register/', admin_register),   # /api/admin-register/ ✅ fix
    path('quizsets/', quizsets),               # redundant if using router, can remove
    path('session/<str:code>/', session_quiz),
    path('validate-pin/<str:code>/', validate_pin),
]
