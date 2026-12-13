from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import OfficeRoom, Desk

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=4)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class DeskSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source="owner.username", read_only=True)

    class Meta:
        model = Desk
        fields = (
            "id",
            "room",
            "owner",
            "owner_username",
            "pos_x",
            "pos_y",
            "theme",
            "desk_color",
            "status_note",
        )
        read_only_fields = ("id", "room", "owner", "owner_username")


class OfficeRoomSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source="owner.username", read_only=True)
    desks = DeskSerializer(many=True, read_only=True)

    class Meta:
        model = OfficeRoom
        fields = ("id", "name", "slug", "owner_username", "invite_code", "desks")
        read_only_fields = ("id", "slug", "owner_username", "invite_code", "desks")
