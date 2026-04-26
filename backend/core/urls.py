from django.contrib import admin
from django.urls import path
from chat.views import chat_response

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/chat/', chat_response),
]