from django.urls import path
from . import views

urlpatterns = [
    # Ana sayfayı (domain.com/) 'index' view'ına bağla
    path('', views.index, name='index'),
]