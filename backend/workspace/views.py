import uuid
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from livekit import api
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import OfficeRoom, Desk
from .serializers import RegisterSerializer, OfficeRoomSerializer, DeskSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def room_list_create(request):
    if request.method == "GET":
        rooms = OfficeRoom.objects.all().order_by("-created_at")
        return Response(OfficeRoomSerializer(rooms, many=True).data)

    name = request.data.get("name", "Escritório Principal")
    base_slug = slugify(name) or "sala"
    slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
    room = OfficeRoom.objects.create(name=name, slug=slug, owner=request.user)
    Desk.objects.create(room=room, owner=request.user, pos_x=200, pos_y=200)
    return Response(OfficeRoomSerializer(room).data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def join_by_invite(request):
    invite_code = request.data.get("invite_code", "").strip()
    room = get_object_or_404(OfficeRoom, invite_code=invite_code)
    Desk.objects.get_or_create(
        room=room,
        owner=request.user,
        defaults={"pos_x": 250, "pos_y": 250},
    )
    return Response(OfficeRoomSerializer(room).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def livekit_room_token(request, slug):
    room = get_object_or_404(OfficeRoom, slug=slug)
    Desk.objects.get_or_create(
        room=room,
        owner=request.user,
        defaults={"pos_x": 220, "pos_y": 220},
    )

    token = (
        api.AccessToken(settings.LIVEKIT_API_KEY, settings.LIVEKIT_API_SECRET)
        .with_identity(str(request.user.id))
        .with_name(request.user.username)
        .with_grants(api.VideoGrants(room_join=True, room=room.slug))
        .to_jwt()
    )

    return Response({
        "livekit_token": token,
        "livekit_url": settings.LIVEKIT_URL,
        "room": OfficeRoomSerializer(room).data,
    })


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def customize_my_desk(request, slug):
    room = get_object_or_404(OfficeRoom, slug=slug)
    desk, _ = Desk.objects.get_or_create(room=room, owner=request.user)
    serializer = DeskSerializer(desk, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
