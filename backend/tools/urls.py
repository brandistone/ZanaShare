from django.urls import path
from .views import ToolListCreateView, ToolDetailView, ToolInterestView   # the three views we use


urlpatterns = [
    path("", ToolListCreateView.as_view()),             # /api/tools/
    path("<int:pk>/", ToolDetailView.as_view()),        # /api/tools/5/
    path("<int:pk>/interest/", ToolInterestView.as_view()),   # /api/tools/5/interest/ -> the new view

]