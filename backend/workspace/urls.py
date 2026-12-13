from django.urls import path
from . import views

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view(), name="register"),
    path("rooms/", views.room_list_create, name="room_list_create"),
    path("rooms/join-invite/", views.join_by_invite, name="join_by_invite"),
    path("rooms/<slug:slug>/voice-token/", views.livekit_room_token, name="livekit_room_token"),
    path("rooms/<slug:slug>/my-desk/", views.customize_my_desk, name="customize_my_desk"),
]
